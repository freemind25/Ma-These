// ═══════════════════════════════════════════════════════════════
// Ma Thèse — Stage « vérificateur » du pipeline deep-research
// (inspiration : agent Feynman, MIT — .feynman/agents/verifier.md)
// ═══════════════════════════════════════════════════════════════
// Feynman sépare la rédaction de la vérification : le rédacteur ne
// s'auto-vérifie jamais. Ce module applique les mêmes règles au rapport
// produit par deep-research :
//   1. Chaque citation inline [n] doit correspondre à une entrée de la
//      section Sources/Références (pas de citation orpheline) ;
//   2. Chaque entrée listée doit être citée au moins une fois (pas de
//      source orpheline — règle « no orphan sources » de Feynman) ;
//   3. Chaque DOI / identifiant arXiv doit être résoluble et le titre
//      résolu doit correspondre à la source revendiquée (recouvrement
//      de jetons ≥ 60 %, cf. l'éval Feynman : un DOI attaché au mauvais
//      papier est le signal d'une hallucination de référence) ;
//   4. Chaque URL ordinaire doit être vivante (HTTP < 400).
// Règle d'honnêteté (AGENTS.md de Feynman) : si un artefact dit
// « verified », il enregistre QUOI a été vérifié et COMMENT — d'où le
// tableau `checks` produit avec le statut.
// Serveur uniquement.
// ═══════════════════════════════════════════════════════════════

import { scholarlyJsonFetch, scholarlyTextFetch, SCHOLARLY_UA } from "@/lib/scholarly/http";
import { withHostRateLimitUrl } from "@/lib/scholarly/pacer";

// ── Types ────────────────────────────────────────────────────────

export type VerificationStatus = "PASS" | "PASS_WITH_NOTES" | "BLOCKED";

export interface SourceEntry {
  index: number;
  label: string;
  url?: string;
  doi?: string;
  arxivId?: string;
}

export interface ReferenceResolution {
  index: number;
  kind: "doi" | "arxiv" | "url";
  target: string;
  status: "resolvable" | "unresolvable" | "title_mismatch" | "not_checked";
  resolvedTitle?: string;
  error?: string;
  latencyMs?: number;
}

export interface CitationAudit {
  /** Statut global, vocabulaire honnête (Feynman) */
  status: VerificationStatus;
  /** Citations [n] présentes dans le corps du rapport */
  inlineCitations: number[];
  /** Entrées [n] listées dans la section Sources/Références */
  sourceEntries: number[];
  /** Citées dans le corps mais absentes de la liste */
  orphanCitations: number[];
  /** Listées mais jamais citées */
  orphanSources: number[];
  /** Résolutions détaillées (DOI / arXiv / URL) */
  resolutions: ReferenceResolution[];
  /** DOI/arXiv résolus vers un AUTRE papier que celui revendiqué */
  titleMismatches: { index: number; claimed?: string; resolved?: string }[];
  /** Nombre de cibles réellement vérifiées en ligne */
  checked: number;
  /** Cibles présentes mais non vérifiables (pas de DOI/arXiv/URL exploitable) */
  notChecked: number;
  /** QUOI a été vérifié et COMMENT — règle d'honnêteté (persisté avec la provenance) */
  checks: string[];
  /** Résumé court, affichable dans l'UI */
  summary: string;
  latencyMs: number;
}

// ── Extraction de la section Sources / Références ────────────────

/**
 * Trouve la DERNIÈRE section Sources/Références du rapport.
 * Retourne { body, section, start } — body = texte avant la section
 * (c'est là qu'on compte les citations inline), section = texte après
 * le titre (entrées [n]).
 * Exporté pour le harnais d'éval déterministe (P2-7) — même découpage
 * que l'audit de production.
 */
export function splitReportAtSources(
  report: string
): { body: string; section: string; found: boolean } {
  const rx = /^#{2,3}\s*(sources|références|references)\s*:?\s*$/gim;
  let last: RegExpExecArray | null = null;
  for (let m = rx.exec(report); m !== null; m = rx.exec(report)) {
    last = m;
  }
  if (!last) {
    // Tolérance : titre en gras « **Sources** » (rapports web)
    const rx2 = /^\*{0,2}(Sources|Références|References)\*{0,2}\s*$/gim;
    for (let m = rx2.exec(report); m !== null; m = rx2.exec(report)) last = m as RegExpExecArray;
  }
  if (!last) return { body: report, section: "", found: false };
  return {
    body: report.slice(0, last.index),
    section: report.slice(last.index + last[0].length),
    found: true,
  };
}

/** DOI dans une chaîne (formats : "DOI: 10.x/y", "https://doi.org/10.x/y", "10.x/y") */
function extractDoiFrom(text: string): string | undefined {
  const patterns = [
    /(?:doi[:\s]*|https?:\/\/doi\.org\/)(10\.\d{4,}\/[^\s,;)\]]+)/i,
    /(?:^|[\s(])(10\.\d{4,5}\/[^\s,;)\]]+)/i,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) return m[1].replace(/[.,;]$/, "");
  }
  return undefined;
}

/** Identifiant arXiv dans une chaîne (arXiv:2106.09685, arxiv.org/abs/...) */
function extractArxivId(text: string): string | undefined {
  const m =
    text.match(/arxiv\.org\/(?:abs|pdf)\/(\d{4}\.\d{4,5})(?:v\d+)?/i) ||
    text.match(/\barxiv[:\s]*(\d{4}\.\d{4,5})(?:v\d+)?/i);
  return m ? m[1] : undefined;
}

/** Parse les entrées [n] de la section Sources/Références. */
export function parseSourceEntries(sectionText: string): SourceEntry[] {
  const entries: SourceEntry[] = [];
  for (const raw of sectionText.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const m =
      line.match(/^\*{0,2}\[(\d{1,3})\]\*{0,2}\s+(.*)$/) ||
      line.match(/^(\d{1,3})[.)]\s+(.*)$/);
    if (!m) continue;
    const index = parseInt(m[1], 10);
    const rest = m[2].trim();
    // URL : lien Markdown en priorité, sinon URL nue
    const mdLink = rest.match(/\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/);
    const bareUrl = rest.match(/(https?:\/\/[^\s,;)\]]+)/);
    const url = mdLink?.[2] ?? bareUrl?.[1];
    const label = (mdLink?.[1] ?? rest.replace(/(https?:\/\/[^\s,;)\]]+)/g, "").trim()) || rest;
    entries.push({
      index,
      label: label.slice(0, 300),
      url,
      doi: extractDoiFrom(rest) ?? (url?.startsWith("https://doi.org/") ? url.slice(18) : undefined),
      arxivId: extractArxivId(rest),
    });
  }
  return entries;
}

/** Citations inline [n] du corps — hors liens Markdown [texte](url). */
export function extractInlineCitations(body: string): number[] {
  const found = new Set<number>();
  const rx = /\[(\d{1,3})\](?!\()/g;
  for (let m = rx.exec(body); m !== null; m = rx.exec(body)) {
    found.add(parseInt(m[1], 10));
  }
  return [...found].sort((a, b) => a - b);
}

// ── Comparaison de titres (recouvrement de jetons) ───────────────

/** Normalise : minuscule, sans accents, sans ponctuation, jetons > 2 caractères */
function titleTokens(title: string): string[] {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2);
}

/**
 * Recouvrement : part des jetons du titre résolu présents dans le titre
 * revendiqué. Seuil 60 % — inspiré du scoreur d'éval Feynman (evals/README :
 * « the resolved title is at least 60% present by word tokens »).
 */
export function titlesMatch(claimed: string, resolved: string): boolean {
  const claimedSet = new Set(titleTokens(claimed));
  const resolvedTokens = titleTokens(resolved);
  if (resolvedTokens.length === 0) return false;
  let hits = 0;
  for (const t of resolvedTokens) if (claimedSet.has(t)) hits++;
  return hits / resolvedTokens.length >= 0.6;
}

// ── Résolutions en ligne (cadencées par le pacer) ────────────────

const RESOLVE_TIMEOUT_MS = 10_000;
const URL_CHECK_TIMEOUT_MS = 8_000;

// ── Résolutions brutes + cache par run ───────────────────────────
// Un même DOI/arXiv/URL peut apparaître dans plusieurs entrées (ex. un
// DOI cité deux fois). La résolution réseau est partagée par cible via
// un cache local à l'audit ; le STATUT (resolvable / title_mismatch)
// reste calculé PAR ENTRÉE, contre le label de cette entrée.

interface RawResolution {
  ok: boolean;
  resolvedTitle?: string;
  error?: string;
  latencyMs?: number;
}

async function fetchDoiRaw(doi: string): Promise<RawResolution> {
  const start = Date.now();
  // 1 relance : les 429 Crossref arrivent en rafale sur IP partagée — le
  // pacer espace les départs, la relance rattrape les 429 isolés.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const data = await scholarlyJsonFetch<{ message?: { title?: string[] } }>(
        `https://api.crossref.org/works/${encodeURIComponent(doi)}`,
        { timeoutMs: RESOLVE_TIMEOUT_MS }
      );
      const resolvedTitle = data?.message?.title?.[0];
      if (resolvedTitle) {
        return { ok: true, resolvedTitle, latencyMs: Date.now() - start };
      }
      if (attempt === 0) await new Promise((r) => setTimeout(r, 1_500));
    } catch (err) {
      if (attempt === 1) {
        return { ok: false, error: err instanceof Error ? err.message : "erreur réseau", latencyMs: Date.now() - start };
      }
    }
  }
  return { ok: false, error: "Crossref : aucune métadonnée (2 tentatives)", latencyMs: Date.now() - start };
}

async function fetchArxivRaw(arxivId: string): Promise<RawResolution> {
  const start = Date.now();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const xml = await scholarlyTextFetch(
        `https://export.arxiv.org/api/query?id_list=${encodeURIComponent(arxivId)}`,
        { timeoutMs: RESOLVE_TIMEOUT_MS, accept: "application/atom+xml" }
      );
      if (xml) {
        // Atom : le 1er <title> est celui du feed, le 2e celui de l'article
        const titles = [...xml.matchAll(/<title>([^<]+)<\/title>/gi)].map((m) => m[1].trim());
        const resolvedTitle = titles[1] ?? titles[0];
        if (resolvedTitle) {
          return { ok: true, resolvedTitle, latencyMs: Date.now() - start };
        }
        return { ok: false, error: "réponse sans titre", latencyMs: Date.now() - start };
      }
      if (attempt === 0) await new Promise((r) => setTimeout(r, 1_500));
    } catch (err) {
      if (attempt === 1) {
        return { ok: false, error: err instanceof Error ? err.message : "erreur réseau", latencyMs: Date.now() - start };
      }
    }
  }
  return { ok: false, error: "export.arxiv.org indisponible (2 tentatives)", latencyMs: Date.now() - start };
}

async function fetchUrlRaw(url: string): Promise<RawResolution> {
  const start = Date.now();
  try {
    const res = await withHostRateLimitUrl(url, () =>
      fetch(url, {
        method: "GET",
        redirect: "follow",
        headers: { "User-Agent": SCHOLARLY_UA },
        signal: AbortSignal.timeout(URL_CHECK_TIMEOUT_MS),
      })
    );
    // On ne lit pas le corps : annulation immédiate (économie de bande passante)
    res.body?.cancel().catch(() => {});
    const alive = res.status < 400;
    return { ok: alive, error: alive ? undefined : `HTTP ${res.status}`, latencyMs: Date.now() - start };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "erreur réseau", latencyMs: Date.now() - start };
  }
}

/** Exécute les vérifications par lots de 3 (évite de marteler les registres).
 *  Exporté pour le harnais d'éval déterministe (P2-7), qui réutilise la
 *  MÊME résolution en ligne (CrossRef / arXiv / GET URL) afin que le score
 *  d'éval mesure exactement ce que l'audit en production mesure. */
export async function resolveAll(entries: SourceEntry[]): Promise<ReferenceResolution[]> {
  const results: ReferenceResolution[] = [];
  const cache = new Map<string, Promise<RawResolution>>();

  /** Une cible identique = une seule requête réseau par run d'audit. */
  function shared(kind: string, target: string, fetcher: () => Promise<RawResolution>): Promise<RawResolution> {
    const key = `${kind}:${target.toLowerCase()}`;
    const existing = cache.get(key);
    if (existing) return existing;
    const promise = fetcher().catch(
      (err): RawResolution => ({ ok: false, error: err instanceof Error ? err.message : "erreur réseau" })
    );
    cache.set(key, promise);
    return promise;
  }

  const batch = 3;
  for (let i = 0; i < entries.length; i += batch) {
    const slice = entries.slice(i, i + batch);
    results.push(
      ...await Promise.all(
        slice.map(async (entry): Promise<ReferenceResolution> => {
          const start = Date.now();
          const doi = entry.doi;
          if (doi) {
            const raw = await shared("doi", doi, () => fetchDoiRaw(doi));
            if (!raw.ok || !raw.resolvedTitle) {
              return { index: entry.index, kind: "doi", target: doi, status: "unresolvable", error: raw.error ?? "Crossref : aucune métadonnée", latencyMs: Date.now() - start };
            }
            return {
              index: entry.index,
              kind: "doi",
              target: doi,
              status: titlesMatch(entry.label, raw.resolvedTitle) ? "resolvable" : "title_mismatch",
              resolvedTitle: raw.resolvedTitle,
              latencyMs: Date.now() - start,
            };
          }
          const arxivId = entry.arxivId;
          if (arxivId) {
            const raw = await shared("arxiv", arxivId, () => fetchArxivRaw(arxivId));
            if (!raw.ok || !raw.resolvedTitle) {
              return { index: entry.index, kind: "arxiv", target: arxivId, status: "unresolvable", error: raw.error ?? "réponse sans titre", latencyMs: Date.now() - start };
            }
            return {
              index: entry.index,
              kind: "arxiv",
              target: arxivId,
              status: titlesMatch(entry.label, raw.resolvedTitle) ? "resolvable" : "title_mismatch",
              resolvedTitle: raw.resolvedTitle,
              latencyMs: Date.now() - start,
            };
          }
          if (entry.url) {
            const target = entry.url;
            const raw = await shared("url", target, () => fetchUrlRaw(target));
            return {
              index: entry.index,
              kind: "url",
              target: entry.url,
              status: raw.ok ? "resolvable" : "unresolvable",
              error: raw.error,
              latencyMs: Date.now() - start,
            };
          }
          return { index: entry.index, kind: "url", target: "", status: "not_checked" };
        })
      )
    );
  }
  return results;
}

// ── Audit complet du rapport ─────────────────────────────────────

/**
 * Stage vérificateur : audite le rapport final (citations inline ↔ liste
 * des sources, résolution des DOI/arXiv/URL).
 * Le rapport est laissé intact — l'audit accompagne la réponse
 * (steps.verification) et la provenance persistée ; une passe de
 * correction serait une décision produit séparée.
 */
export async function auditReportCitations(report: string): Promise<CitationAudit> {
  const started = Date.now();
  const { body, section, found } = splitReportAtSources(report);
  const entries = found ? parseSourceEntries(section) : [];
  const inline = extractInlineCitations(body);
  const listed = entries.map((e) => e.index);

  const orphanCitations = inline.filter((n) => !listed.includes(n));
  const orphanSources = listed.filter((n) => !inline.includes(n));

  const resolutions = entries.length > 0 ? await resolveAll(entries) : [];
  const titleMismatches = resolutions
    .filter((r) => r.status === "title_mismatch")
    .map((r) => {
      const entry = entries.find((e) => e.index === r.index);
      return { index: r.index, claimed: entry?.label, resolved: r.resolvedTitle };
    });

  const checked = resolutions.filter((r) => r.status !== "not_checked").length;
  const notChecked = resolutions.filter((r) => r.status === "not_checked").length;
  const unresolvable = resolutions.filter((r) => r.status === "unresolvable").length;

  // ── Statut honnête ──
  let status: VerificationStatus;
  if (!found || entries.length === 0) {
    status = "BLOCKED";
  } else if (
    checked === 0 &&
    resolutions.length > 0 &&
    unresolvable === resolutions.length
  ) {
    // Tous les contrôles réseau ont échoué — vérification impossible, pas un
    // défaut du rapport (distinction Feynman : blocked ≠ faiblesse)
    status = "BLOCKED";
  } else if (orphanCitations.length === 0 && orphanSources.length === 0 && titleMismatches.length === 0 && unresolvable === 0) {
    status = "PASS";
  } else {
    status = "PASS_WITH_NOTES";
  }

  // ── checks : QUOI a été vérifié et COMMENT (règle d'honnêteté) ──
  const dois = resolutions.filter((r) => r.kind === "doi");
  const arxivs = resolutions.filter((r) => r.kind === "arxiv");
  const urls = resolutions.filter((r) => r.kind === "url");
  const checks: string[] = [];
  checks.push(
    `ancrage inline↔liste : ${inline.length} citations inline comparées à ${entries.length} entrées listées (${orphanCitations.length} citation(s) orpheline(s), ${orphanSources.length} source(s) jamais citée(s))`
  );
  if (dois.length > 0) {
    const ok = dois.filter((r) => r.status === "resolvable").length;
    checks.push(`DOI : ${ok}/${dois.length} résolus via api.crossref.org (recouvrement de titre ≥ 60 %, style éval Feynman)`);
  }
  if (arxivs.length > 0) {
    const ok = arxivs.filter((r) => r.status === "resolvable").length;
    checks.push(`arXiv : ${ok}/${arxivs.length} résolus via export.arxiv.org (même critère de titre)`);
  }
  if (urls.length > 0) {
    const ok = urls.filter((r) => r.status === "resolvable").length;
    checks.push(`URLs : ${ok}/${urls.length} vivantes (GET, HTTP < 400, timeout 8 s)`);
  }
  if (notChecked > 0) checks.push(`${notChecked} entrée(s) sans identifiant exploitable — non vérifiée(s), à considérer « unverified »`);
  if (status === "BLOCKED" && (!found || entries.length === 0)) {
    checks.push("section Sources/Références introuvable ou vide — aucun contrôle possible");
  }

  const summary =
    status === "BLOCKED"
      ? found
        ? "Vérification impossible (registres injoignables ou entrées non exploitables)"
        : "Section Sources absente — vérification bloquée"
      : `Vérification : ${checked}/${entries.length} entrées contrôlées` +
        (orphanCitations.length ? `, ${orphanCitations.length} citation(s) orpheline(s)` : "") +
        (orphanSources.length ? `, ${orphanSources.length} source(s) jamais citée(s)` : "") +
        (titleMismatches.length ? `, ${titleMismatches.length} titre(s) en désaccord` : "") +
        (unresolvable ? `, ${unresolvable} cible(s) non résoluble(s)` : "") +
        (status === "PASS" ? " — tout est conforme" : "");

  return {
    status,
    inlineCitations: inline,
    sourceEntries: listed,
    orphanCitations,
    orphanSources,
    resolutions,
    titleMismatches,
    checked,
    notChecked,
    checks,
    summary,
    latencyMs: Date.now() - started,
  };
}
