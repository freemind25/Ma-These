// ═══════════════════════════════════════════════════════════════
// ThesisFrame — Harnais d'éval DÉTERMINISTE (P2-7)
// (inspiration : agent Feynman, MIT — evals/README)
// ═══════════════════════════════════════════════════════════════
// Chez Feynman, l'éval des runs est DÉTERMINISTE : on re-scoring chaque
// rapport contre les registres officiels (arXiv, Crossref, doi.org) —
// JAMAIS un « LLM judge » (juge non reproductible, biaisé, coûteux).
// Ici on applique le même principe aux rapports deep-research :
//   • chaque entrée de la section Sources/Références est re-résolue en
//     ligne avec la MÊME machinerie que l'audit de production
//     (api.crossref.org / export.arxiv.org / GET vivant) ;
//   • chaque métrique est une fraction calculée sur des comptages
//     bruts — deux exécutions sur le même rapport donnent le même
//     score (reproductibilité) ;
//   • le score global agrège quatre dimensions :
//       – ANCRAGE    : citations inline ↔ liste (pas d'orphelins)
//       – VÉRIFIAB.  : part des entrées porteuses d'un identifiant de
//                      registre (DOI / arXiv) plutôt qu'une URL nue ;
//       – RÉSOLUTION : part des identifiants réellement résolus ;
//       – CONCORDANCE: part des résolutions dont le titre recouvre
//                      ≥ 60 % des jetons du titre revendiqué ;
//   • une note A/B/C/D rend le score lisible dans l'UI ;
//   • tableau `checks` : QUOI a été mesuré et COMMENT (règle
//     d'honnêteté de AGENTS.md — un « verified » sans méthode ne vaut
//     rien) ;
//   • distinction d'honnêteté : un run dont TOUTES les résolutions
//     réseau échouent est marqué BLOCKED (défaillance d'infrastructure,
//     pas défaut du rapport) — il n'obtient pas de note punitive.
// Serveur uniquement (résolutions réseau). Helpers purs exportés.
// ═══════════════════════════════════════════════════════════════

import {
  splitReportAtSources,
  parseSourceEntries,
  extractInlineCitations,
  resolveAll,
  type SourceEntry,
  type ReferenceResolution,
} from "@/lib/research/citation-audit";

// ── Types ────────────────────────────────────────────────────────

export type EvalGrade = "A" | "B" | "C" | "D";
export type EvalStatus = "SCORED" | "BLOCKED";
export type EntryVerdict =
  | "identifiant_résolu"
  | "titre_en_désaccord"
  | "identifiant_non_résolu"
  | "url_vivante"
  | "url_morte"
  | "non_vérifiable";

export interface EvalEntry {
  index: number;
  label: string;
  kind: "doi" | "arxiv" | "url" | "none";
  target: string;
  verdict: EntryVerdict;
  resolvedTitle?: string;
  latencyMs?: number;
}

export interface EvalMetrics {
  /** entrées listées dans la section Sources/Références */
  totalEntries: number;
  /** citations [n] inline dans le corps */
  inlineCitations: number;
  /** citées inline mais absentes de la liste */
  orphanCitations: number;
  /** listées mais jamais citées inline */
  orphanSources: number;
  /** entrées avec DOI ou arXiv (identifiant de registre) */
  registryIdentifiers: number;
  /** entrées avec URL seule (vérifiable mais moins fiable) */
  urlOnly: number;
  /** entrées sans cible exploitable */
  noTarget: number;
  /** identifiants résolus (titre récupéré) */
  resolved: number;
  /** titres résolus en désaccord (≥ 60 % de jetons requis) */
  titleMismatches: number;
  /** identifiants/URLs non résolus (réseau ou cible inexistante) */
  unresolvable: number;
  /** URLs ordinaires testées et vivantes */
  urlsAlive: number;
  latenciesMs: number;
}

export interface EvalScorecard {
  status: EvalStatus;
  /** score global 0-1 (arrondi 3 décimales) — null si BLOCKED */
  score: number | null;
  grade: EvalGrade | null;
  metrics: EvalMetrics;
  /** les quatre dimensions, 0-1 chacune (null si non mesurable) */
  dimensions: {
    anchor: number | null;
    verifiability: number | null;
    resolution: number | null;
    agreement: number | null;
  };
  entries: EvalEntry[];
  /** QUOI a été mesuré et COMMENT — règle d'honnêteté */
  checks: string[];
  summary: string;
  latencyMs: number;
}

// ── Helpers purs (testables sans réseau) ─────────────────────────

/**
 * Note A-D : A ≥ 0.85 (rigoureux), B ≥ 0.70 (solide), C ≥ 0.50
 * (discutable), D sinon. Pur — aucune dépendance.
 */
export function gradeFor(score: number): EvalGrade {
  if (score >= 0.85) return "A";
  if (score >= 0.7) return "B";
  if (score >= 0.5) return "C";
  return "D";
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/** Fraction sûre : null si le dénominateur est nul (non mesurable). */
function safeRatio(num: number, den: number): number | null {
  if (den <= 0) return null;
  return round3(num / den);
}

/**
 * Calcule les métriques et le score à partir de comptages bruts.
 * PUREMENT DÉTERMINISTE : mêmes entrées → même sortie, à la milliseconde
 * de latence près (qui n'entre PAS dans le score).
 */
export function computeEvalMetrics(
  inlineCitations: number[],
  entries: SourceEntry[],
  resolutions: ReferenceResolution[]
): { metrics: EvalMetrics; dimensions: EvalScorecard["dimensions"]; score: number | null; grade: EvalGrade | null } {
  const listed = entries.map((e) => e.index);
  const orphanCitations = inlineCitations.filter((n) => !listed.includes(n)).length;
  const orphanSources = listed.filter((n) => !inlineCitations.includes(n)).length;

  const registryIdentifiers = entries.filter((e) => e.doi || e.arxivId).length;
  const urlOnly = entries.filter((e) => !e.doi && !e.arxivId && e.url).length;
  const noTarget = entries.filter((e) => !e.doi && !e.arxivId && !e.url).length;

  const resolved = resolutions.filter((r) => r.status === "resolvable").length;
  const titleMismatches = resolutions.filter((r) => r.status === "title_mismatch").length;
  const unresolvable = resolutions.filter((r) => r.status === "unresolvable").length;
  // URLs vivantes = résolutions « url » qui aboutissent (status resolvable, sans titre attendu)
  const urlsAlive = resolutions.filter((r) => r.kind === "url" && r.status === "resolvable").length;

  const attempts = resolutions.filter((r) => r.status !== "not_checked").length;
  const latenciesMs = resolutions.reduce((acc, r) => acc + (r.latencyMs ?? 0), 0);

  const metrics: EvalMetrics = {
    totalEntries: entries.length,
    inlineCitations: inlineCitations.length,
    orphanCitations,
    orphanSources,
    registryIdentifiers,
    urlOnly,
    noTarget,
    resolved,
    titleMismatches,
    unresolvable,
    urlsAlive,
    latenciesMs,
  };

  // ── Les quatre dimensions ──
  // ANCRAGE : 1 si aucun orphelin ; pénalise proportionnellement.
  const anchor =
    entries.length + inlineCitations.length === 0
      ? null
      : round3(
          1 - (orphanCitations + orphanSources) / (entries.length + inlineCitations.length)
        );
  // VÉRIFIABILITÉ : part des entrées porteuses d'un identifiant de registre.
  const verifiability = safeRatio(registryIdentifiers, entries.length);
  // RÉSOLUTION : identifiants+URLs résolus / tentatives réelles.
  const resolution = safeRatio(resolved, attempts);
  // CONCORDANCE : parmi les résolutions d'IDENTIFIANTS de registre
  // (DOI/arXiv), part dont le titre résolu recouvre ≥ 60 % du titre
  // revendiqué. URLs exclues — on n'y compare pas de titre. Si le
  // rapport ne porte que des URLs, dimension non mesurable (null).
  const identifierResolutions = resolutions.filter((r) => r.kind === "doi" || r.kind === "arxiv");
  const identifierAttempts = identifierResolutions.filter((r) => r.status !== "not_checked").length;
  const identifierMatched = identifierResolutions.filter((r) => r.status === "resolvable").length;
  const agreement = safeRatio(identifierMatched, identifierAttempts);

  const dims = { anchor, verifiability, resolution, agreement };

  // ── Score global — pondération fixe, publiée dans les checks ──
  const parts: Array<{ w: number; v: number | null }> = [
    { w: 0.25, v: anchor },
    { w: 0.2, v: verifiability },
    { w: 0.25, v: resolution },
    { w: 0.3, v: agreement },
  ];
  const usable = parts.filter((p) => p.v !== null);
  const weightSum = usable.reduce((acc, p) => acc + p.w, 0);
  const score =
    weightSum > 0
      ? round3(usable.reduce((acc, p) => acc + p.w * (p.v as number), 0) / weightSum)
      : null;
  const grade = score === null ? null : gradeFor(score);

  return { metrics, dimensions: dims, score, grade };
}

/** Verdict par entrée, à partir de sa résolution. */
function verdictFor(entry: SourceEntry, resolution: ReferenceResolution | undefined): EntryVerdict {
  if (!resolution || resolution.status === "not_checked") return "non_vérifiable";
  if (resolution.status === "title_mismatch") return "titre_en_désaccord";
  if (resolution.status === "resolvable") {
    return resolution.kind === "url" ? "url_vivante" : "identifiant_résolu";
  }
  return resolution.kind === "url" ? "url_morte" : "identifiant_non_résolu";
}

// ── Orchestration ────────────────────────────────────────────────

/**
 * Évalue un rapport deep-research de façon DÉTERMINISTE :
 * re-résolution en ligne de chaque source + scoring à fractions fixes.
 * Aucun LLM — deux exécutions sur le même rapport donnent le même score.
 */
export async function evaluateReportDeterministic(
  report: string
): Promise<EvalScorecard> {
  const started = Date.now();

  const { body, section, found } = splitReportAtSources(report);
  const entries = found ? parseSourceEntries(section) : [];
  const inline = extractInlineCitations(body);

  const resolutions =
    entries.length > 0 ? await resolveAll(entries) : [];

  const { metrics, dimensions, score, grade } = computeEvalMetrics(
    inline,
    entries,
    resolutions
  );

  // ── Honnêteté : BLOCKED si rien de contrôlable ──
  const attempts = resolutions.filter((r) => r.status !== "not_checked").length;
  const allFailed =
    resolutions.length > 0 && attempts > 0 && metrics.unresolvable === attempts;
  const status: EvalStatus =
    !found || entries.length === 0 || allFailed ? "BLOCKED" : "SCORED";

  // ── Tableau checks : QUOI et COMMENT ──
  const checks: string[] = [];
  checks.push(
    `ancrage : ${metrics.inlineCitations} citation(s) inline comparée(s) à ${metrics.totalEntries} entrée(s) — orphelines ${metrics.orphanCitations}, jamais citées ${metrics.orphanSources} (poids 25 %)`
  );
  if (metrics.registryIdentifiers > 0) {
    checks.push(
      `vérifiabilité : ${metrics.registryIdentifiers}/${metrics.totalEntries} entrée(s) avec DOI/arXiv (identifiants de registre), ${metrics.urlOnly} avec URL seule (poids 20 %)`
    );
  }
  if (attempts > 0) {
    checks.push(
      `résolution : ${metrics.resolved}/${attempts} cible(s) résolue(s) via api.crossref.org, export.arxiv.org et GET HTTP (poids 25 %)`
    );
  }
  if (metrics.titleMismatches > 0 || (metrics.registryIdentifiers > 0 && metrics.resolved > 0)) {
    checks.push(
      `concordance : titres résolus vs revendiqués — recouvrement de jetons ≥ 60 % requis ; ${metrics.titleMismatches} désaccord(s) (poids 30 %)`
    );
  }
  if (metrics.noTarget > 0) {
    checks.push(
      `${metrics.noTarget} entrée(s) sans DOI/arXiv/URL exploitable — comptées « non vérifiables » dans la vérifiabilité, jamais comme défaillantes`
    );
  }
  if (status === "BLOCKED") {
    checks.push(
      found && entries.length > 0
        ? "toutes les résolutions réseau ont échoué — score non calculé (défaillance d'infrastructure, pas défaut du rapport)"
        : "section Sources/Références introuvable ou vide — aucun contrôle possible"
    );
  }
  checks.push(
    "aucun juge LLM : métriques = fractions de comptages bruts, déterministes et reproductibles (principe d'éval Feynman)"
  );

  // ── Détail par entrée ──
  const detailEntries: EvalEntry[] = entries.map((e) => {
    const r = resolutions.find((x) => x.index === e.index);
    const kind: EvalEntry["kind"] = e.doi ? "doi" : e.arxivId ? "arxiv" : e.url ? "url" : "none";
    return {
      index: e.index,
      label: e.label,
      kind,
      target: r?.target ?? "",
      verdict: verdictFor(e, r),
      resolvedTitle: r?.resolvedTitle,
      latencyMs: r?.latencyMs,
    };
  });

  // ── Résumé court ──
  const summary =
    status === "BLOCKED"
      ? found && entries.length > 0
        ? "Évaluation impossible — registres injoignables"
        : "Section Sources absente — rien à évaluer"
      : `Score ${score}/1 (note ${grade}) — ${metrics.registryIdentifiers}/${metrics.totalEntries} identifiant(s) de registre, ${metrics.resolved} résolu(s), ${metrics.titleMismatches} désaccord(s), ${metrics.orphanCitations + metrics.orphanSources} orphelin(s)`;

  return {
    status,
    score: status === "SCORED" ? score : null,
    grade: status === "SCORED" ? grade : null,
    metrics,
    dimensions,
    entries: detailEntries,
    checks,
    summary,
    latencyMs: Date.now() - started,
  };
}
