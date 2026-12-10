// ═══════════════════════════════════════════════════════════════
// Ma Thèse — Registre d'outils de l'agent APInex (candidat P2-P3,
// trace AO DEERFLOW-ANALYSIS-20261210).
//
// Outillage académique DÉTERMINISTE appelé par la boucle agent bornée de
// /api/apinex/agent : chaque outil est une fonction pure s'appuyant sur nos
// libs existantes (OpenAlex, arXiv, HAL, Scholar Sidekick, field-analysis,
// RAG de thèse). Aucun outil n'appelle /api/apinex/agent et aucun outil ne
// contient de boucle agent : la NON-RÉCURSIVITÉ STRUCTURALE (P3) est
// garantie par construction. Nuance documentée : l'outil field_analysis
// délègue à runFieldAnalysis qui comprend UNE passe LLM bornée en interne
// (choix imposé par la spec, pas une récursion agent — aucun appel d'agent,
// aucune boucle d'outils) ; les cinq autres outils sont 100 % déterministes.
//
// Contrat d'exécution défensif : timeout 20 s, try/catch total, résultat
// tronqué à 20 000 caractères, JAMAIS de throw (un échec = { ok:false }).
// Serveur uniquement — les libs académiques n'ont jamais vocation à être
// importées côté client.
// ═══════════════════════════════════════════════════════════════

import { searchAcademicWorks, openAlexWorkToFormatted } from "@/lib/research/openalex";
import {
  verifyCitation,
  lookupIdentifier,
  type SsVerifyRequest,
} from "@/lib/scholarly/scholar-sidekick";
import { runFieldAnalysis } from "@/lib/research/field-analysis";
import { retrieveChunks } from "@/lib/rag/rag-service";
import { scholarlyJsonFetch } from "@/lib/scholarly/http";
import type { AiProviderConfig } from "@/lib/ai/ai-types";

// ── Bornes ──

/** Timeout d'exécution d'un outil (imposé par la spec). */
const TOOL_TIMEOUT_MS = 20_000;
/** Troncature du résultat d'outil injecté au modèle (imposée par la spec). */
const MAX_RESULT_CHARS = 20_000;
/** Nombre max de résultats par outil de recherche. */
const MAX_SEARCH_RESULTS = 10;
/** Nombre max de chunks RAG. */
const MAX_RAG_CHUNKS = 6;
/** Résumés (abstracts) compactés pour garder un data léger. */
const MAX_ABSTRACT_CHARS = 600;

const HAL_BASE = "https://api.archives-ouvertes.fr/search/";
const ARXIV_API = "https://export.arxiv.org/api/query";

// ── Types ──

/** Résultat brut d'un outil (tel que produit par execute). */
export interface AgentToolResult {
  ok: boolean;
  data: unknown;
  /** Résumé FR d'une ligne (verdict, comptage, ou message d'erreur). */
  summary: string;
}

/** Résultat sûr après exécution bornée (déjà tronqué, jamais de throw). */
export interface SafeToolOutcome {
  ok: boolean;
  /** Représentation JSON (ou texte) du résultat, ≤ 20 000 caractères. */
  dataJson: string;
  /** Résumé FR d'une ligne. */
  summary: string;
}

export interface AgentTool {
  id: string;
  /** Libellé FR court (affiché dans les cartes UI). */
  label: string;
  /** Description FR pour le prompt système du modèle. */
  description: string;
  /** Indication FR des arguments JSON attendus. */
  argsHint: string;
  /** Plafond de caractères du JSON d'arguments (≤ 2 000, borne globale). */
  maxArgsChars: number;
  execute(args: Record<string, unknown>): Promise<AgentToolResult>;
}

// ── Helpers défensifs ──

function truncateChars(text: string, max: number): string {
  const clean = typeof text === "string" ? text : String(text ?? "");
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1)}…`;
}

/** Course bornée : rejet après `ms` si la promesse n'est pas résolue. */
async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`délai de l'outil dépassé (${Math.round(ms / 1000)} s)`)),
          ms
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Entier borné défensif (args non fiables venant du modèle). */
function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "number" ? Math.floor(value) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(n, min), max);
}

/** Chaîne défensive tronquée (args non fiables venant du modèle). */
function cleanString(value: unknown, maxChars: number): string {
  if (typeof value !== "string") return "";
  return truncateChars(value.trim(), maxChars);
}

/**
 * Exécution bornée d'un outil : timeout 20 s, try/catch total, résultat
 * tronqué à 20 000 caractères, JAMAIS de throw. Un échec (exception,
 * timeout) devient un { ok:false } avec un résumé exploitable.
 */
export async function executeToolSafely(
  tool: AgentTool,
  args: Record<string, unknown>
): Promise<SafeToolOutcome> {
  try {
    const result = await withTimeout(
      Promise.resolve(tool.execute(args ?? {})),
      TOOL_TIMEOUT_MS
    );
    const ok = result && typeof result === "object" && result.ok === true;
    let dataJson: string;
    try {
      dataJson = JSON.stringify(result?.data ?? null);
    } catch {
      dataJson = `"${truncateChars(String(result?.data ?? ""), 500)}"`;
    }
    return {
      ok: ok === true,
      dataJson: truncateChars(dataJson, MAX_RESULT_CHARS),
      summary: truncateChars(result?.summary ?? "", 2_000),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      dataJson: "",
      summary: truncateChars(`Échec de l'outil ${tool.label} : ${message}`, 2_000),
    };
  }
}

// ── Outil 1 : search_openalex ─────────────────────────────────────

async function executeSearchOpenAlex(args: Record<string, unknown>): Promise<AgentToolResult> {
  const query = cleanString(args.query, 400);
  if (!query) {
    return { ok: false, data: null, summary: "Argument invalide : « query » (chaîne non vide) est requis." };
  }
  const max = clampInt(args.max, 1, MAX_SEARCH_RESULTS, 5);

  // searchAcademicWorks : filtres préconfigurés (type article, pas de
  // paratexte), tri par citations décroissantes.
  const works = await searchAcademicWorks(query, { limit: max });
  const compact = works.map((w) => {
    const f = openAlexWorkToFormatted(w);
    return {
      titre: f.title,
      auteurs: f.authors,
      annee: f.year,
      doi: f.doi,
      revue: f.venue,
      citations: f.citedByCount,
      oaUrl: f.openAccessUrl || undefined,
      resume: f.abstract ? truncateChars(f.abstract, MAX_ABSTRACT_CHARS) : undefined,
    };
  });

  return {
    ok: true,
    data: { source: "openalex", count: compact.length, travaux: compact },
    summary: `OpenAlex : ${compact.length} travaux académiques trouvés pour « ${truncateChars(query, 80)} ».`,
  };
}

// ── Outil 2 : search_arxiv ────────────────────────────────────────

interface ArxivLiteEntry {
  arxivId: string;
  title: string;
  authors: string[];
  year: string;
  url: string;
  doi?: string;
  abstract: string;
}

/**
 * Parsing Atom minimaliste (pattern de src/app/api/arxiv/search/route.ts,
 * réduit aux champs utiles à l'agent) — volontairement local à ce registre.
 */
function parseArxivFeed(xml: string): { total: number; entries: ArxivLiteEntry[] } {
  const totalMatch = xml.match(/<opensearch:totalResults[^>]*>(\d+)<\/opensearch:totalResults>/);
  const total = totalMatch ? parseInt(totalMatch[1], 10) : 0;
  const entries: ArxivLiteEntry[] = [];

  const collapse = (s: string): string =>
    s
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&amp;/g, "&")
      .replace(/\s+/g, " ")
      .trim();

  for (const block of xml.split(/<entry>/).slice(1)) {
    const end = block.indexOf("</entry>");
    if (end === -1) continue;
    const b = block.slice(0, end);
    const get = (tag: string): string => {
      const m = b.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
      return m ? collapse(m[1]) : "";
    };
    const idUrl = get("id");
    const idMatch = idUrl.match(/arxiv\.org\/abs\/([^\s]+)/);
    if (!idMatch) continue;
    const withVersion = idMatch[1];
    const doiMatch = b.match(/<arxiv:doi[^>]*>([\s\S]*?)<\/arxiv:doi>/);
    entries.push({
      arxivId: withVersion.replace(/v\d+$/, ""),
      title: get("title"),
      authors: [...b.matchAll(/<name>([\s\S]*?)<\/name>/g)].map((m) => collapse(m[1])),
      year: get("published").slice(0, 4),
      url: `https://arxiv.org/abs/${withVersion}`,
      doi: doiMatch ? collapse(doiMatch[1]) : undefined,
      abstract: truncateChars(get("summary"), MAX_ABSTRACT_CHARS),
    });
  }
  return { total, entries };
}

async function executeSearchArxiv(args: Record<string, unknown>): Promise<AgentToolResult> {
  const query = cleanString(args.query, 400);
  if (!query) {
    return { ok: false, data: null, summary: "Argument invalide : « query » (chaîne non vide) est requis." };
  }
  const max = clampInt(args.max, 1, MAX_SEARCH_RESULTS, 5);

  // Requête arXiv : guillemets → phrase exacte, sinon termes joints par AND
  // (même convention que la route /api/arxiv/search).
  const phrase = query.match(/"([^"]+)"/);
  const searchQuery = phrase
    ? `all:"${phrase[1].replace(/"/g, "")}"`
    : query
        .split(/\s+/)
        .slice(0, 8)
        .map((t) => `all:${t.replace(/[^\w\-.]/g, "")}`)
        .filter(Boolean)
        .join("+AND+");

  const url = `${ARXIV_API}?search_query=${encodeURIComponent(searchQuery).replace(/%2B/g, "+")}&start=0&max_results=${max}&sortBy=relevance&sortOrder=descending`;
  const res = await fetch(url, {
    headers: { "User-Agent": "MaThese/1.10 (agent-tools)" },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new Error(`API arXiv indisponible (HTTP ${res.status})`);
  }
  const xml = await res.text();
  const { total, entries } = parseArxivFeed(xml);

  return {
    ok: true,
    data: { source: "arxiv", total, count: entries.length, preprints: entries },
    summary: `arXiv : ${entries.length} préprint(s) trouvé(s) pour « ${truncateChars(query, 80)} ».`,
  };
}

// ── Outil 3 : search_hal ──────────────────────────────────────────

interface HalLiteDoc {
  title: string;
  authors: string[];
  year?: number;
  doi?: string;
  url?: string;
  type?: string;
}

/**
 * Recherche HAL autonome — pattern repris de src/lib/research/academic-fallback.ts
 * (URLSearchParams + fq répétés via append(), espaces encodés %20) et du route
 * veille thèses (/api/theses-en-ligne). Passe par scholarlyJsonFetch (pacing
 * par hôte + timeout), null en cas d'échec → throw converti en échec sûr.
 */
async function executeSearchHal(args: Record<string, unknown>): Promise<AgentToolResult> {
  const query = cleanString(args.query, 400);
  if (!query) {
    return { ok: false, data: null, summary: "Argument invalide : « query » (chaîne non vide) est requis." };
  }
  const max = clampInt(args.max, 1, MAX_SEARCH_RESULTS, 5);

  const params = new URLSearchParams({
    q: query,
    rows: String(max),
    fl: ["docid", "title_s", "authFullName_s", "publicationDateY_i", "doiId_s", "uri_s", "docType_s"].join(","),
    wt: "json",
  });
  params.append("fq", "docType_s:THESE OR docType_s:ART OR docType_s:COMM OR docType_s:COUV");
  params.set("sort", "score desc");

  const url = `${HAL_BASE}?${params.toString().replace(/\+/g, "%20")}`;
  const data = await scholarlyJsonFetch<{ response?: { docs?: Record<string, unknown>[] } }>(url, {
    timeoutMs: 15_000,
  });
  if (!data) {
    throw new Error("HAL injoignable ou réponse invalide");
  }
  const docs = data.response?.docs ?? [];
  const typeMap: Record<string, string> = {
    THESE: "thèse",
    ART: "article",
    COMM: "communication",
    COUV: "chapitre",
  };
  const works: HalLiteDoc[] = docs
    .map((doc) => {
      const titles = Array.isArray(doc.title_s) ? (doc.title_s as string[]) : [];
      const authors = Array.isArray(doc.authFullName_s) ? (doc.authFullName_s as string[]) : [];
      const types = Array.isArray(doc.docType_s) ? (doc.docType_s as string[]) : [];
      return {
        title: typeof titles[0] === "string" ? titles[0] : "",
        authors,
        year: typeof doc.publicationDateY_i === "number" ? doc.publicationDateY_i : undefined,
        doi: typeof doc.doiId_s === "string" ? doc.doiId_s : undefined,
        url: typeof doc.uri_s === "string" ? doc.uri_s : undefined,
        type: typeMap[types[0]] || undefined,
      };
    })
    .filter((w) => w.title.length > 0);

  return {
    ok: true,
    data: { source: "hal", count: works.length, travaux: works },
    summary: `HAL archives-ouvertes : ${works.length} document(s) français trouvé(s) pour « ${truncateChars(query, 80)} ».`,
  };
}

// ── Outil 4 : citation_check ──────────────────────────────────────

const VERDICT_LABELS: Record<string, string> = {
  matched: "référence confirmée dans les registres",
  mismatch: "divergence détectée avec les registres",
  ambiguous: "résolution ambiguë (plusieurs candidats)",
  not_found: "introuvable dans les registres",
};

async function executeCitationCheck(args: Record<string, unknown>): Promise<AgentToolResult> {
  const doi = cleanString(args.doi, 300).replace(/^https?:\/\/(dx\.)?doi\.org\//i, "");
  const claimedTitle = cleanString(args.title, 600);
  if (!doi && !claimedTitle) {
    return {
      ok: false,
      data: null,
      summary: "Arguments invalides : fournir au moins « doi » ou « title ».",
    };
  }

  // verifyCitation exige un titre : si le modèle n'en fournit pas, on tente de
  // le résoudre depuis le DOI via lookupIdentifier (lib existante, déterministe).
  let title = claimedTitle;
  let titleResolved = false;
  if (!title && doi) {
    const lookup = await lookupIdentifier(doi, 15_000).catch(() => null);
    const resolved = typeof lookup?.result?.title === "string" ? lookup.result.title.trim() : "";
    if (resolved) {
      title = truncateChars(resolved, 600);
      titleResolved = true;
    }
  }

  const claimed: SsVerifyRequest = { title, ...(doi ? { doi } : {}) };
  const response = await verifyCitation(claimed, 18_000);

  const verdict = typeof response?.verdict === "string" ? response.verdict : "not_found";
  const mismatches = Array.isArray(response?.mismatches) ? response.mismatches : [];
  const matched = response?.matched ?? null;
  const candidatesCount = Array.isArray(response?.candidates) ? response.candidates.length : 0;

  const data = {
    verdict,
    confidence: typeof response?.confidence === "string" ? response.confidence : undefined,
    titreVérifié: title || undefined,
    titreRésoluDepuisDoi: titleResolved || undefined,
    correspondance: matched
      ? {
          titre: typeof matched.title === "string" ? matched.title : undefined,
          annee: matched.issued?.year,
          conteneur: matched.container?.title,
          type: matched.type,
        }
      : null,
    écarts: mismatches.slice(0, 5).map((m) => ({
      champ: typeof m.field === "string" ? m.field : undefined,
      revendiqué: typeof m.claimed === "string" ? truncateChars(m.claimed, 200) : undefined,
      résolu: typeof m.resolved === "string" ? truncateChars(m.resolved, 200) : undefined,
    })),
    candidats: candidatesCount,
  };

  const parts = [`Verdict : ${VERDICT_LABELS[verdict] ?? verdict}`];
  if (mismatches.length > 0) parts.push(`${mismatches.length} champ(s) en écart`);
  if (verdict === "ambiguous" && candidatesCount > 0) parts.push(`${candidatesCount} candidat(s)`);
  const summary = `${parts.join(" — ")}${titleResolved ? " (titre résolu depuis le DOI)" : ""}.`;

  return { ok: true, data, summary };
}

// ── Outil 5 : field_analysis ──────────────────────────────────────

async function executeFieldAnalysis(
  args: Record<string, unknown>,
  providerConfig?: AiProviderConfig
): Promise<AgentToolResult> {
  const query = cleanString(args.query, 600);
  if (!query) {
    return { ok: false, data: null, summary: "Argument invalide : « query » (chaîne non vide) est requis." };
  }

  // runFieldAnalysis({ question, providerConfig }) : corpus réel (OpenAlex →
  // repli CrossRef+HAL), curation déterministe, UNE passe LLM bornée,
  // validation des ancres en dur.
  const result = await runFieldAnalysis({ question: query, providerConfig });
  const compactCorpus = result.corpus.map((w) => ({
    titre: w.title,
    auteurs: w.authors,
    annee: w.year,
    doi: w.doi,
  }));
  const data = {
    status: result.meta.status,
    registre: result.meta.registry,
    sourcesCurées: result.meta.curated,
    corpus: compactCorpus,
    consensus: result.blocks.consensus.map((c) => ({ énoncé: c.claim, refs: c.refs })),
    désaccords: result.blocks.disagreements.map((d) => ({
      sujet: d.topic,
      positions: d.positions.map((p) => ({ énoncé: p.claim, refs: p.refs })),
    })),
    questionsOuvertes: result.blocks.openQuestions.map((q) => ({
      question: q.question,
      refs: q.refs,
      pourquoi: q.why,
    })),
  };

  if (result.meta.status === "BLOCKED") {
    const reason = (result.meta.notes[0] || "corpus insuffisant").slice(0, 200);
    return { ok: false, data, summary: `Analyse de champ bloquée : ${reason}.` };
  }

  const axes = result.blocks.consensus.slice(0, 3).map((c) => truncateChars(c.claim, 110));
  const summary = [
    `Analyse de champ (${result.meta.registry}, ${result.meta.curated} sources curées, statut ${result.meta.status}).`,
    axes.length > 0 ? `Axes : ${axes.join(" | ")}` : "Aucun axe de consensus ancré.",
  ].join(" ");

  return { ok: true, data, summary };
}

// ── Outil 6 : thesis_rag ──────────────────────────────────────────

async function executeThesisRag(
  args: Record<string, unknown>,
  providerConfig?: AiProviderConfig
): Promise<AgentToolResult> {
  const query = cleanString(args.query, 600);
  if (!query) {
    return { ok: false, data: null, summary: "Argument invalide : « query » (chaîne non vide) est requis." };
  }
  const max = clampInt(args.max, 1, MAX_RAG_CHUNKS, 4);

  // retrieveChunks : fonction de RÉCUPÉRATION SEULE du RAG (recherche de
  // chunks hybride sémantique + mots-clés, sans génération LLM). Avec
  // providerConfig le score est hybride, sinon mots-clés seuls.
  const results = await retrieveChunks(query, max, providerConfig);
  const chunks = results.map((r) => ({
    source: r.chunk.sourceTitle,
    type: r.chunk.sourceType,
    chunkIndex: r.chunk.chunkIndex,
    score: Math.round(r.score * 1000) / 1000,
    scoreType: r.scoreType,
    contenu: truncateChars(r.chunk.content, 1_200),
  }));

  const mode = results[0]?.scoreType ?? "keyword";
  const summary =
    chunks.length > 0
      ? `RAG de la thèse : ${chunks.length} extrait(s) retrouvé(s) pour « ${truncateChars(query, 80)} » (score ${mode}).`
      : `RAG de la thèse : aucun extrait indexé pour « ${truncateChars(query, 80)} » — la base de chunks est vide.`;

  return { ok: true, data: { source: "thesis-rag", count: chunks.length, extraits: chunks }, summary };
}

// ── Fabrique du registre ──────────────────────────────────────────

/**
 * Construit le registre complet. providerConfig (résolu côté route via
 * resolveAiConfig(request, undefined)) est transmis aux deux outils qui en
 * ont besoin (field_analysis pour sa passe LLM bornée, thesis_rag pour le
 * score hybride) — les autres sont purement déterministes sans clé.
 */
function buildRegistry(providerConfig?: AiProviderConfig): AgentTool[] {
  return [
    {
      id: "search_openalex",
      label: "Recherche OpenAlex",
      description:
        "Recherche de travaux académiques réels dans OpenAlex (articles et actes, triés par citations). Retourne titres, auteurs, années, DOI, revues et résumés.",
      argsHint: '{"query": "requête (anglais recommandé)", "max": 5}',
      maxArgsChars: 1_500,
      execute: executeSearchOpenAlex,
    },
    {
      id: "search_arxiv",
      label: "Recherche arXiv",
      description:
        "Recherche de préprints réels sur arXiv (sciences, informatique, physique…). Retourne titres, auteurs, années, identifiants arXiv et résumés.",
      argsHint: '{"query": "requête", "max": 5}',
      maxArgsChars: 1_500,
      execute: executeSearchArxiv,
    },
    {
      id: "search_hal",
      label: "Recherche HAL",
      description:
        "Recherche dans HAL archives-ouvertes (archives françaises ouvertes : thèses, articles, communications). Utile pour la littérature francophone et grise.",
      argsHint: '{"query": "requête", "max": 5}',
      maxArgsChars: 1_500,
      execute: executeSearchHal,
    },
    {
      id: "citation_check",
      label: "Vérification de référence",
      description:
        "Anti-hallucination bibliographique : vérifie qu'une référence (DOI et/ou titre) existe réellement dans les registres et détecte les champs divergents (titre, année, auteurs). À utiliser avant de citer un DOI incertain.",
      argsHint: '{"doi": "10.xxxx/xxxxx", "title": "titre revendiqué (optionnel si DOI présent)"}',
      maxArgsChars: 1_500,
      execute: executeCitationCheck,
    },
    {
      id: "field_analysis",
      label: "Analyse de champ",
      description:
        "Analyse de champ académique sur sources réelles : constitue un corpus curé sur la question, puis produit consensus, désaccords et questions ouvertes ancrés sur les numéros [n] du corpus. Plus coûteuse : réserver aux questions de positionnement.",
      argsHint: '{"query": "question de champ"}',
      maxArgsChars: 900,
      execute: (args) => executeFieldAnalysis(args, providerConfig),
    },
    {
      id: "thesis_rag",
      label: "Recherche dans la thèse",
      description:
        "Recherche hybride (sémantique + mots-clés) dans les chunks indexés de la thèse du doctorant : chapitres, cadrages, références, carnets. Utile pour s'appuyer sur le travail déjà rédigé.",
      argsHint: '{"query": "requête dans la thèse", "max": 4}',
      maxArgsChars: 900,
      execute: (args) => executeThesisRag(args, providerConfig),
    },
  ];
}

/** Registre par défaut (sans config fournisseur — chemin mots-clés du RAG). */
const DEFAULT_AGENT_TOOLS = buildRegistry();

/**
 * Whitelist d'outils : ids inconnus ignorés ; absent/vide = tous.
 * Paramètre `registry` optionnel (défaut : registre par défaut) pour
 * filtrer un registre construit avec une config fournisseur.
 */
export function filterTools(requested?: string[], registry: AgentTool[] = DEFAULT_AGENT_TOOLS): AgentTool[] {
  if (!Array.isArray(requested) || requested.length === 0) return [...registry];
  const wanted = new Set(requested.filter((t): t is string => typeof t === "string"));
  return registry.filter((t) => wanted.has(t.id));
}

/**
 * Outils pour une requête agent : registre construit avec la config
 * fournisseur résolue, puis filtré par la whitelist `requested`.
 */
export function createAgentTools(
  providerConfig?: AiProviderConfig,
  requested?: unknown
): AgentTool[] {
  const all = buildRegistry(providerConfig);
  const ids = Array.isArray(requested)
    ? requested.filter((t): t is string => typeof t === "string")
    : [];
  return filterTools(ids, all);
}
