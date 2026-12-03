/**
 * Gate de complétion du Paper Orchestra (cycle completion-gate).
 *
 * Portage du pattern « Stop hook + checklist finale » du dépôt
 * claude-scientific-writer : avant de considérer un manuscrit terminé,
 * une grille déterministe vérifie les livrables (citations résolues,
 * figures minimum, audit de formatage, traçabilité des claims, revue
 * finale). Le gate ne bloque pas l'affichage — il liste honnêtement
 * les bloqueurs et avertissements restants.
 *
 * 100 % déterministe : évaluation locale du résultat du pipeline
 * (OrchestraRunResult), aucun appel IA, aucun réseau. Le gate est
 * calculé côté client (le résultat complet y est déjà chargé).
 */

import type { OrchestraRunResult } from "./types";

// ── Types ────────────────────────────────────────────────────────────────────

export type GateCheckStatus = "pass" | "warn" | "fail";

export interface GateCheck {
  id: string;
  label: string;
  status: GateCheckStatus;
  detail: string;
}

export interface CompletionGateReport {
  ready: boolean;
  blockers: string[];
  warnings: string[];
  checks: GateCheck[];
  evaluatedAt: string;
}

export interface CompletionGateOptions {
  /** Nombre minimal de figures attendues (défaut : 3). */
  minFigures?: number;
  /** F1 de citations minimal (défaut : 0.8). */
  minCitationF1?: number;
  /** Score de revue finale minimal sur 10 (défaut : 6). */
  minReviewScore?: number;
}

const DEFAULTS: Required<CompletionGateOptions> = {
  minFigures: 3,
  minCitationF1: 0.8,
  minReviewScore: 6,
};

// ── Évaluation ───────────────────────────────────────────────────────────────

/**
 * Évalue la checklist finale de complétion d'un run orchestra.
 * Chaque contrôle produit pass / warn / fail avec une preuve chiffrée.
 */
export function evaluateCompletionGate(
  result: OrchestraRunResult,
  options?: CompletionGateOptions
): CompletionGateReport {
  const opts = { ...DEFAULTS, ...options };
  const checks: GateCheck[] = [];

  // 1. Citations résolues (Citation F1 + orphelins + entrées non citées).
  const f1 = result.citationF1;
  const orphanCount = f1.orphanCitationKeys?.length ?? 0;
  const uncitedCount = f1.uncitedBibKeys?.length ?? 0;
  if (orphanCount === 0 && f1.f1 >= opts.minCitationF1) {
    checks.push({
      id: "citations",
      label: "Citations résolues",
      status: "pass",
      detail: `F1 ${f1.f1.toFixed(2)} (≥ ${opts.minCitationF1.toFixed(2)}) · 0 citation orpheline · ${f1.totalReferencesInBib} entrées BibTeX`,
    });
  } else if (orphanCount === 0 && f1.f1 >= opts.minCitationF1 - 0.15) {
    checks.push({
      id: "citations",
      label: "Citations résolues",
      status: "warn",
      detail: `F1 ${f1.f1.toFixed(2)} juste sous le seuil ${opts.minCitationF1.toFixed(2)} · ${uncitedCount} entrée(s) BibTeX non citée(s)`,
    });
  } else {
    checks.push({
      id: "citations",
      label: "Citations résolues",
      status: "fail",
      detail: `F1 ${f1.f1.toFixed(2)} < ${opts.minCitationF1.toFixed(2)} · ${orphanCount} citation(s) orpheline(s) · ${uncitedCount} entrée(s) non citée(s)`,
    });
  }

  // 2. Figures minimales + contenu SVG non vide.
  const figures = result.figures ?? [];
  const emptyFigures = figures.filter((f) => !f.svgContent || f.svgContent.length < 100);
  if (figures.length >= opts.minFigures && emptyFigures.length === 0) {
    checks.push({
      id: "figures",
      label: "Figures complètes",
      status: "pass",
      detail: `${figures.length} figure(s) (≥ ${opts.minFigures}) · SVG toutes valides`,
    });
  } else if (figures.length >= opts.minFigures && emptyFigures.length > 0) {
    checks.push({
      id: "figures",
      label: "Figures complètes",
      status: "warn",
      detail: `${figures.length} figure(s) mais ${emptyFigures.length} SVG vide(s) ou tronqué(s) : ${emptyFigures.map((f) => f.figureId).join(", ")}`,
    });
  } else {
    checks.push({
      id: "figures",
      label: "Figures complètes",
      status: "fail",
      detail: `${figures.length} figure(s) < minimum ${opts.minFigures}`,
    });
  }

  // 3. Audit de formatage (passScore + anonymat si template double-blind).
  const fa = result.formattingAudit;
  const anonymityRequired = result.template?.doubleBlind ?? false;
  if (fa.passScore >= 0.9 && (!anonymityRequired || fa.anonymityPass)) {
    checks.push({
      id: "formatage",
      label: "Audit de formatage",
      status: "pass",
      detail: `passScore ${(fa.passScore * 100).toFixed(0)}% · ${fa.estimatedPages}/${fa.maxAllowedPages} pages estimées${anonymityRequired ? (fa.anonymityPass ? " · anonymat OK" : "") : ""}`,
    });
  } else if (fa.passScore >= 0.7) {
    checks.push({
      id: "formatage",
      label: "Audit de formatage",
      status: "warn",
      detail: `passScore ${(fa.passScore * 100).toFixed(0)}% sous le seuil 90%${anonymityRequired && !fa.anonymityPass ? " · anonymat MANQUANT (template double-blind)" : ""} · ${fa.otherIssues.length} point(s) relevé(s)`,
    });
  } else {
    checks.push({
      id: "formatage",
      label: "Audit de formatage",
      status: "fail",
      detail: `passScore ${(fa.passScore * 100).toFixed(0)}% < 70% — corrections nécessaires`,
    });
  }

  // 4. Traçabilité des claims (chiffres du log expérimental présents dans le draft).
  const claims = result.claimTraceability ?? [];
  const missingClaims = claims.filter((c) => !c.presentInDraft);
  if (claims.length === 0) {
    checks.push({
      id: "claims",
      label: "Traçabilité des claims",
      status: "warn",
      detail: "Aucun claim tracé — vérifiez que le log expérimental a été fourni",
    });
  } else if (missingClaims.length === 0) {
    checks.push({
      id: "claims",
      label: "Traçabilité des claims",
      status: "pass",
      detail: `${claims.length}/${claims.length} valeur(s) expérimentale(s) retrouvée(s) dans le manuscrit`,
    });
  } else {
    checks.push({
      id: "claims",
      label: "Traçabilité des claims",
      status: "fail",
      detail: `${missingClaims.length}/${claims.length} valeur(s) absente(s) du draft : ${missingClaims.map((c) => c.label).slice(0, 4).join(", ")}`,
    });
  }

  // 5. Revue finale (decision + score global).
  const review = result.finalReview;
  if (review.decision === "Accept" && review.scores.overall >= opts.minReviewScore) {
    checks.push({
      id: "revue",
      label: "Revue finale",
      status: "pass",
      detail: `Decision Accept · overall ${review.scores.overall}/10 (≥ ${opts.minReviewScore})`,
    });
  } else if (review.scores.overall >= opts.minReviewScore - 2) {
    checks.push({
      id: "revue",
      label: "Revue finale",
      status: "warn",
      detail: `Decision ${review.decision} · overall ${review.scores.overall}/10 — ${review.weaknesses.length} faiblesse(s) signalée(s)`,
    });
  } else {
    checks.push({
      id: "revue",
      label: "Revue finale",
      status: "fail",
      detail: `Decision ${review.decision} · overall ${review.scores.overall}/10 < ${opts.minReviewScore}`,
    });
  }

  // 6. Sections complètes (code LaTeX substantiel pour chaque section).
  const sections = result.sections ?? [];
  const thinSections = sections.filter((s) => (s.latexCode?.length ?? 0) < 200);
  if (sections.length > 0 && thinSections.length === 0) {
    checks.push({
      id: "sections",
      label: "Sections complètes",
      status: "pass",
      detail: `${sections.length} section(s), toutes substantielles (≥ 200 caractères LaTeX)`,
    });
  } else if (sections.length > 0) {
    checks.push({
      id: "sections",
      label: "Sections complètes",
      status: "warn",
      detail: `${thinSections.length}/${sections.length} section(s) trop courte(s) : ${thinSections.map((s) => s.heading).slice(0, 4).join(", ")}`,
    });
  } else {
    checks.push({
      id: "sections",
      label: "Sections complètes",
      status: "fail",
      detail: "Aucune section générée",
    });
  }

  const blockers = checks.filter((c) => c.status === "fail").map((c) => `${c.label} — ${c.detail}`);
  const warnings = checks.filter((c) => c.status === "warn").map((c) => `${c.label} — ${c.detail}`);

  return {
    ready: blockers.length === 0,
    blockers,
    warnings,
    checks,
    evaluatedAt: new Date().toISOString(),
  };
}

// ── Notes de révision (historique v0 → vN) ──────────────────────────────────

/**
 * Génère les `revision_notes` du run : une entrée par itération de
 * raffinement (v0 → vN) avec score et changements appliqués — le
 * versioning sans écrasement est déjà assuré par
 * `refinementHistory[].latexSnapshot`.
 */
export function buildRevisionNotes(result: OrchestraRunResult): string {
  const lines: string[] = [
    "# Notes de révision — Paper Orchestra",
    "",
    `**Run :** ${result.runId}`,
    `**Template :** ${result.template?.name ?? result.config?.templateId ?? "inconnu"}`,
    `**Moteur :** ${result.engineUsed}${result.modelUsed ? ` (${result.modelUsed})` : ""}`,
    `**Score final :** ${result.finalReview?.scores?.overall ?? "?"}/10 — ${result.finalReview?.decision ?? "?"}`,
    "",
    "| Version | Label | Score global | F1 citations | Changements appliqués |",
    "| --- | --- | --- | --- | --- |",
  ];
  const history = result.refinementHistory ?? [];
  if (history.length === 0) {
    lines.push("| v0 | Version initiale | " + (result.initialReview?.scores?.overall ?? "?") + "/10 | — | — |");
  } else {
    lines.push(
      `| v0 | Version initiale | ${result.initialReview?.scores?.overall ?? "?"}/10 | — | — |`
    );
    for (const it of history) {
      lines.push(
        `| ${it.version} | ${it.label} | ${it.overallScore}/10 | ${it.citationF1.toFixed(2)} | ${it.changesApplied.join("; ") || "aucun"} |`
      );
    }
  }
  lines.push(
    "",
    "Les instantanés LaTeX complets de chaque version sont conservés dans `refinementHistory[].latexSnapshot`",
    "(versioning sans écrasement — aucun état n'est perdu)."
  );
  return lines.join("\n");
}
