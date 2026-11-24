// ═══════════════════════════════════════════════════════════════
// ThesisFrame — Analyse de champ sur SOURCES RÉELLES (P2-8)
// (inspiration : agent Feynman, MIT — commande /lit)
// ═══════════════════════════════════════════════════════════════
// L'analyse de champ existante n'utilisait QUE le LLM (risque :
// consensus inventés, désaccords fantômes). Ici le champ est D'ABORD
// constitué en dur, comme chez Feynman :
//   1. OpenAlex (recherche + filtres années) → repli automatique
//      CrossRef + HAL (A.2) si vide/injoignable ;
//   2. curation DÉTERMINISTE (curateWorks — scores, pas de LLM) ;
//   3. une SEULE passe LLM, bornée, qui doit ancrer chaque énoncé
//      sur les numéros [n] du corpus réel ;
//   4. validation DÉTERMINISTE des ancres : tout [n] hors corpus est
//      retiré, tout énoncé sans ancre valide est supprimé (règle
//      d'honnêteté AGENTS.md : ne jamais présenter comme sourcé ce
//      qui ne l'est pas) ;
//   5. trois blocs : consensus / désaccords / questions ouvertes —
//      structure imposée au LLM et vérifiée en dur ;
//   6. provenance persistée (statut honnête PASS / PASS_WITH_NOTES /
//      BLOCKED + méta curation).
// Le résultat reste une synthèse sur RÉSUMÉS (abstracts) — signalée
// comme telle : à revérifier sur les textes intégraux.
// Serveur uniquement.
// ═══════════════════════════════════════════════════════════════

import { generateCompletion } from "@/lib/ai/zai-client";
import type { AiProviderConfig } from "@/lib/ai/ai-types";
import {
  searchAcademicWorks,
  formatWorksForPrompt,
  type CuratedWork,
} from "@/lib/research/openalex";
import { curateWorks } from "@/lib/research/curation";
import {
  fallbackAcademicSearch,
  fallbackSummary,
} from "@/lib/research/academic-fallback";
import { writeResearchProvenance, deriveSlug } from "@/lib/research/provenance";

// ── Types ────────────────────────────────────────────────────────

/** Un énoncé sourcé : contenu + ancres [n] dans le corpus curé. */
export interface FieldClaim {
  claim: string;
  /** numéros de corpus (1-based) qui soutiennent l'énoncé */
  refs: number[];
}

export interface FieldDisagreement {
  /** objet du désaccord (ex. « effet de X sur Y ») */
  topic: string;
  /** positions en présence, chacune avec ses propres ancres */
  positions: FieldClaim[];
}

export interface FieldOpenQuestion {
  question: string;
  refs: number[];
  /** pourquoi c'est ouvert (gap méthodo, données, divergence) */
  why?: string;
}

export interface FieldAnalysisBlocks {
  consensus: FieldClaim[];
  disagreements: FieldDisagreement[];
  openQuestions: FieldOpenQuestion[];
}

export type FieldAnalysisStatus = "PASS" | "PASS_WITH_NOTES" | "BLOCKED";

export interface FieldAnalysisResult {
  blocks: FieldAnalysisBlocks;
  /** corpus réel (sources curées, 1-based : l'énoncé [n] pointe ici) */
  corpus: CuratedWork[];
  meta: {
    registry: "openalex" | "crossref-hal";
    searchedAt: string;
    rawHits: number;
    curated: number;
    avgCurationScore: number;
    corroboratedDois?: number;
    llmRepaired: boolean;
    droppedAnchors: number;
    droppedItems: number;
    status: FieldAnalysisStatus;
    notes: string[];
    durationMs: number;
  };
}

export interface FieldAnalysisInput {
  question: string;
  fromYear?: number;
  toYear?: number;
  /** taille du corpus curé (6-15) */
  maxSources?: number;
  providerConfig?: AiProviderConfig;
}

// ── Constantes ───────────────────────────────────────────────────

const MIN_CORPUS = 3;
const MAX_CONSENSUS = 8;
const MAX_DISAGREEMENTS = 6;
/** Un désaccord à deux positions minimum — sinon c'est un consensus. */
const MAX_POSITIONS_PER_DISAGREEMENT = 3;
const MAX_OPEN_QUESTIONS = 6;

// ── Étape 1-2 : corpus réel ──────────────────────────────────────

interface CorpusOutcome {
  works: CuratedWork[];
  registry: "openalex" | "crossref-hal";
  rawHits: number;
  crossRefHits: number;
  halHits: number;
  corroboratedDois?: number;
  errors: string[];
}

async function buildCorpus(
  question: string,
  fromYear: number | undefined,
  toYear: number | undefined,
  maxSources: number
): Promise<CorpusOutcome> {
  const errors: string[] = [];
  const searchLimit = Math.min(maxSources * 3, 40);

  // 1) OpenAlex — registre principal
  try {
    const raw = await searchAcademicWorks(question, {
      limit: searchLimit,
      fromYear,
      toYear,
      sort: "cited_by_count:desc",
    });
    if (raw.length > 0) {
      const curated = curateWorks(raw, { maxResults: maxSources });
      return {
        works: curated,
        registry: "openalex",
        rawHits: raw.length,
        crossRefHits: 0,
        halHits: 0,
        errors,
      };
    }
    errors.push("OpenAlex : 0 résultat");
  } catch (err) {
    errors.push(
      `OpenAlex : ${err instanceof Error ? err.message : "indisponible"}`
    );
  }

  // 2) Repli CrossRef + HAL (même curation déterministe)
  const fallback = await fallbackAcademicSearch(
    [{ query: question }],
    { limitPerQuery: searchLimit }
  );
  return {
    works: fallback.works.slice(0, maxSources),
    registry: "crossref-hal",
    rawHits: fallback.crossRefHits + fallback.halHits,
    crossRefHits: fallback.crossRefHits,
    halHits: fallback.halHits,
    corroboratedDois: fallback.corroboratedDois,
    errors: [...errors, ...fallback.errors],
  };
}

// ── Étape 3 : passe LLM bornée ───────────────────────────────────

const FIELD_SYSTEM = `Tu produis une ANALYSE DE CHAMP académique à partir d'un corpus NUMÉROTÉ de travaux réels (résumés fournis). Tu ne vois RIEN d'autre — n'invente jamais de travail, d'auteur ou de résultat hors corpus.

RÈGLES :
- Trois blocs obligatoires : "consensus" (ce que plusieurs travaux établissent dans le même sens), "disagreements" (travaux qui se contredisent ou divergent d'approche), "openQuestions" (ce que le corpus ne permet PAS de conclure, lacunes, zones sous-explorées).
- CHAQUE énoncé doit porter ses ancres : "refs" = liste des numéros [n] du corpus qui le soutiennent. Un énoncé sans ancre est INTERDIT.
- Un "disagreement" exige au moins DEUX positions opposées, chacune avec ses ancres.
- Les "openQuestions" identifient ce qui manque dans le corpus lui-même (angle mort, méthodes absentes, population non couverte) — pas des questions rhétoriques.
- S'il n'y a pas de vrai désaccord dans le corpus, laisse "disagreements" vide — n'en fabrique pas.
- Français académique, concis (1-2 phrases par énoncé).

RÉPONDS UNIQUEMENT au format JSON, sans texte avant ni après :
{"consensus":[{"claim":"...","refs":[1,3]}],"disagreements":[{"topic":"...","positions":[{"claim":"...","refs":[2]},{"claim":"...","refs":[4,5]}]}],"openQuestions":[{"question":"...","refs":[1],"why":"..."}]}`;

function corpusForPrompt(corpus: CuratedWork[]): string {
  return formatWorksForPrompt(corpus);
}

// ── Étape 4 : validation déterministe des ancres ─────────────────

/**
 * Pur — retire les ancres hors corpus et les énoncés sans ancre
 * valide, borne les listes, déduplique les énoncés identiques.
 * Retourne les blocs validés + compteages d'honnêteté.
 */
export function validateFieldBlocks(
  raw: unknown,
  corpusSize: number
): { blocks: FieldAnalysisBlocks; droppedAnchors: number; droppedItems: number } {
  let droppedAnchors = 0;
  let droppedItems = 0;

  const validRef = (n: unknown): n is number =>
    typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= corpusSize;

  const sanitizeRefs = (refs: unknown): number[] => {
    if (!Array.isArray(refs)) return [];
    const out: number[] = [];
    for (const r of refs) {
      if (validRef(r) && !out.includes(r)) out.push(r);
      else droppedAnchors++;
    }
    return out.slice(0, 5);
  };

  const sanitizeClaim = (c: unknown): FieldClaim | null => {
    if (!c || typeof c !== "object") return null;
    const obj = c as Record<string, unknown>;
    const claim = typeof obj.claim === "string" ? obj.claim.trim() : "";
    if (claim.length < 8) return null;
    const refs = sanitizeRefs(obj.refs);
    if (refs.length === 0) {
      droppedItems++;
      return null;
    }
    return { claim: claim.slice(0, 600), refs };
  };

  const dedupe = (claims: FieldClaim[]): FieldClaim[] => {
    const seen = new Set<string>();
    return claims.filter((c) => {
      const key = c.claim.toLowerCase().slice(0, 120);
      if (seen.has(key)) {
        droppedItems++;
        return false;
      }
      seen.add(key);
      return true;
    });
  };

  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  // ── Consensus ──
  const consensusRaw = Array.isArray(src.consensus) ? src.consensus : [];
  const consensus = dedupe(
    consensusRaw
      .map(sanitizeClaim)
      .filter((c): c is FieldClaim => c !== null)
  ).slice(0, MAX_CONSENSUS);

  // ── Désaccords : au moins deux positions ancrées ──
  const disagreementsRaw = Array.isArray(src.disagreements) ? src.disagreements : [];
  const disagreements: FieldDisagreement[] = [];
  for (const d of disagreementsRaw.slice(0, MAX_DISAGREEMENTS * 2)) {
    if (!d || typeof d !== "object") continue;
    const obj = d as Record<string, unknown>;
    const topic = typeof obj.topic === "string" ? obj.topic.trim().slice(0, 300) : "";
    const positionsRaw = Array.isArray(obj.positions) ? obj.positions : [];
    const positions = positionsRaw
      .slice(0, MAX_POSITIONS_PER_DISAGREEMENT * 2)
      .map(sanitizeClaim)
      .filter((p): p is FieldClaim => p !== null);
    if (!topic || positions.length < 2) {
      droppedItems++;
      continue;
    }
    disagreements.push({ topic, positions });
  }
  disagreements.splice(MAX_DISAGREEMENTS);

  // ── Questions ouvertes ──
  const oqRaw = Array.isArray(src.openQuestions) ? src.openQuestions : [];
  const openQuestions: FieldOpenQuestion[] = [];
  for (const q of oqRaw.slice(0, MAX_OPEN_QUESTIONS * 2)) {
    if (!q || typeof q !== "object") continue;
    const obj = q as Record<string, unknown>;
    const question = typeof obj.question === "string" ? obj.question.trim().slice(0, 600) : "";
    if (question.length < 8) continue;
    const refs = sanitizeRefs(obj.refs);
    openQuestions.push({
      question,
      refs,
      why: typeof obj.why === "string" ? obj.why.trim().slice(0, 400) : undefined,
    });
  }
  openQuestions.splice(MAX_OPEN_QUESTIONS);

  return { blocks: { consensus, disagreements, openQuestions }, droppedAnchors, droppedItems };
}

// ── Orchestration ────────────────────────────────────────────────

/**
 * Analyse de champ complète : corpus réel → curation déterministe →
 * une passe LLM → validation des ancres → provenance persistée.
 */
export async function runFieldAnalysis(
  input: FieldAnalysisInput
): Promise<FieldAnalysisResult> {
  const started = Date.now();
  const question = input.question.trim();
  const maxSources = Math.min(Math.max(input.maxSources ?? 10, 6), 15);
  const notes: string[] = [];

  // ── Corpus ──
  const corpusOutcome = await buildCorpus(
    question,
    input.fromYear,
    input.toYear,
    maxSources
  );
  for (const e of corpusOutcome.errors.slice(0, 3)) notes.push(e);
  if (corpusOutcome.registry === "crossref-hal") {
    notes.push(fallbackSummary({
      works: corpusOutcome.works,
      corroboratedDois: corpusOutcome.corroboratedDois ?? 0,
      crossRefHits: corpusOutcome.crossRefHits,
      halHits: corpusOutcome.halHits,
      errors: [],
    }));
  }

  // ── Corpus trop maigre : BLOCKED honnête ──
  if (corpusOutcome.works.length < MIN_CORPUS) {
    const result: FieldAnalysisResult = {
      blocks: { consensus: [], disagreements: [], openQuestions: [] },
      corpus: corpusOutcome.works,
      meta: {
        registry: corpusOutcome.registry,
        searchedAt: new Date().toISOString(),
        rawHits: corpusOutcome.rawHits,
        curated: corpusOutcome.works.length,
        avgCurationScore: 0,
        corroboratedDois: corpusOutcome.corroboratedDois,
        llmRepaired: false,
        droppedAnchors: 0,
        droppedItems: 0,
        status: "BLOCKED",
        notes: [
          ...notes,
          `corpus insuffisant : ${corpusOutcome.works.length} source(s) curée(s) après curation (minimum ${MIN_CORPUS})`,
        ],
        durationMs: Date.now() - started,
      },
    };
    await writeResearchProvenance({
      topic: `Analyse de champ : ${question}`,
      slug: deriveSlug(question),
      sourceMode: "academic",
      status: "BLOCKED",
      sourcesConsulted: corpusOutcome.works.map(toProvenanceSource),
      meta: { kind: "field-analysis", ...result.meta },
    });
    return result;
  }

  // ── Une passe LLM bornée ──
  let llmRepaired = false;
  let validated: ReturnType<typeof validateFieldBlocks>;
  try {
    const result = await generateCompletion({
      messages: [
        { role: "system", content: FIELD_SYSTEM },
        {
          role: "user",
          content: [
            `QUESTION DE CHAMP : ${question.slice(0, 1_000)}`,
            input.fromYear || input.toYear
              ? `(fenêtre temporelle : ${input.fromYear ?? "début"} – ${input.toYear ?? "aujourd'hui"})`
              : "",
            "",
            `CORPUS NUMÉROTÉ (${corpusOutcome.works.length} travaux curés) :`,
            corpusForPrompt(corpusOutcome.works),
          ]
            .filter(Boolean)
            .join("\n"),
        },
      ],
      temperature: 0.3,
      maxTokens: 2_500,
      providerConfig: input.providerConfig,
    });

    const jsonStr = result.content.replace(/```json\n?|```\n?/g, "").trim();
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonStr);
    } catch {
      // Récupération bornée : 1ère à dernière accolade
      const first = jsonStr.indexOf("{");
      const last = jsonStr.lastIndexOf("}");
      if (first === -1 || last <= first) throw new Error("réponse LLM sans JSON");
      parsed = JSON.parse(jsonStr.slice(first, last + 1));
      llmRepaired = true;
    }
    validated = validateFieldBlocks(parsed, corpusOutcome.works.length);
  } catch (err) {
    const message = err instanceof Error ? err.message : "échec LLM inconnu";
    const result: FieldAnalysisResult = {
      blocks: { consensus: [], disagreements: [], openQuestions: [] },
      corpus: corpusOutcome.works,
      meta: {
        registry: corpusOutcome.registry,
        searchedAt: new Date().toISOString(),
        rawHits: corpusOutcome.rawHits,
        curated: corpusOutcome.works.length,
        avgCurationScore: avgScore(corpusOutcome.works),
        corroboratedDois: corpusOutcome.corroboratedDois,
        llmRepaired: false,
        droppedAnchors: 0,
        droppedItems: 0,
        status: "BLOCKED",
        notes: [...notes, `passe d'analyse LLM échouée : ${message.slice(0, 200)}`],
        durationMs: Date.now() - started,
      },
    };
    await writeResearchProvenance({
      topic: `Analyse de champ : ${question}`,
      slug: deriveSlug(question),
      sourceMode: "academic",
      status: "BLOCKED",
      sourcesConsulted: corpusOutcome.works.map(toProvenanceSource),
      meta: { kind: "field-analysis", ...result.meta },
    });
    return result;
  }

  // ── Statut honnête ──
  const { blocks, droppedAnchors, droppedItems } = validated;
  const totalItems =
    blocks.consensus.length +
    blocks.disagreements.length +
    blocks.openQuestions.length;
  if (droppedAnchors > 0) {
    notes.push(`${droppedAnchors} ancre(s) [n] hors corpus retirée(s) par la validation déterministe`);
  }
  if (droppedItems > 0) {
    notes.push(`${droppedItems} énoncé(s) sans ancre valide ou dupliqué(s) retiré(s)`);
  }
  if (llmRepaired) notes.push("JSON du LLM réparé (texte parasite autour de l'objet)");
  const status: FieldAnalysisStatus = totalItems === 0
    ? "BLOCKED"
    : droppedAnchors + droppedItems > 0 || llmRepaired
      ? "PASS_WITH_NOTES"
      : "PASS";
  if (totalItems === 0) {
    notes.push("aucun énoncé ancré après validation — rien à afficher");
  }
  notes.push(
    "synthèse produite sur les RÉSUMÉS du corpus — à revérifier sur les textes intégraux avant citation"
  );

  const result: FieldAnalysisResult = {
    blocks,
    corpus: corpusOutcome.works,
    meta: {
      registry: corpusOutcome.registry,
      searchedAt: new Date().toISOString(),
      rawHits: corpusOutcome.rawHits,
      curated: corpusOutcome.works.length,
      avgCurationScore: avgScore(corpusOutcome.works),
      corroboratedDois: corpusOutcome.corroboratedDois,
      llmRepaired,
      droppedAnchors,
      droppedItems,
      status,
      notes,
      durationMs: Date.now() - started,
    },
  };

  await writeResearchProvenance({
    topic: `Analyse de champ : ${question}`,
    slug: deriveSlug(question),
    sourceMode: "academic",
    status,
    sourcesConsulted: corpusOutcome.works.map(toProvenanceSource),
    sourcesAccepted: blocksToAcceptedSources(blocks),
    meta: { kind: "field-analysis", ...result.meta },
  });

  return result;
}

// ── Helpers ──────────────────────────────────────────────────────

function avgScore(works: CuratedWork[]): number {
  if (works.length === 0) return 0;
  return (
    Math.round((works.reduce((a, w) => a + w.curationScore, 0) / works.length) * 100) / 100
  );
}

function toProvenanceSource(w: CuratedWork) {
  return {
    id: w.openalexId || w.doi || w.id,
    label: `${w.authors || "auteur inconnu"} (${w.year || "s.d."}). ${w.title}`,
    doi: w.doi || undefined,
    url: w.openAccessUrl || undefined,
    score: w.curationScore,
  };
}

/** Les sources réellement utilisées par les énoncés ancrés. */
function blocksToAcceptedSources(blocks: FieldAnalysisBlocks) {
  const used = new Set<number>();
  for (const c of blocks.consensus) c.refs.forEach((r) => used.add(r));
  for (const d of blocks.disagreements)
    for (const p of d.positions) p.refs.forEach((r) => used.add(r));
  for (const q of blocks.openQuestions) q.refs.forEach((r) => used.add(r));
  return [...used].sort((a, b) => a - b).map((n) => ({ id: `corpus-${n}`, label: `[${n}] corpus` }));
}
