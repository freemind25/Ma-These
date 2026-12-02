/**
 * Types du module Audit Survey (DAS-Eval) — adaptation déterministe du protocole
 * DAS-Bench / DAS-Eval (Xu et al., arXiv 2608.18034, dépôt ZhikaiXu24/DAS).
 *
 * Le générateur DAS n'est pas publié ; seule la GRILLE D'ÉVALUATION (4 familles × 4
 * critères, échelle 1–5) est adoptée ici, sous forme d'heuristiques locales
 * déterministes (aucun appel IA, aucune dépendance réseau).
 */

export type DasEvalFamily = "BSC" | "MAR" | "TSQ" | "HDQ";

export const DAS_EVAL_FAMILY_META: Record<
  DasEvalFamily,
  { label: string; description: string }
> = {
  BSC: {
    label: "BSC — Citation scientifique équilibrée",
    description:
      "Balanced Scholarly Citation Quality : soutien au niveau de l'affirmation, fidélité des références, synthèse multi-références, distribution équilibrée.",
  },
  MAR: {
    label: "MAR — Fiabilité des artefacts",
    description:
      "Manuscript Artifact Reliability : présentation des citations, qualité figures/tableaux, mise en forme, complétude des composants.",
  },
  TSQ: {
    label: "TSQ — Synthèse taxonomique",
    description:
      "Taxonomic Synthesis Quality : couverture de l'espace de recherche, clarté de la taxonomie, organisation fonctionnelle, analyse des gaps.",
  },
  HDQ: {
    label: "HDQ — Rédaction hiérarchique",
    description:
      "Hierarchical Drafting Quality : alignement multi-niveaux, progression argumentative, spécificité des affirmations, synthèse locale.",
  },
};

export interface DasEvalCriterionScore {
  id: string;
  family: DasEvalFamily;
  /** Libellé du critère (protocole DAS-Eval). */
  label: string;
  /** Note entière 1–5. */
  score: number;
  /** Signaux mesurés (preuve déterministe). */
  signals: string[];
  /** Conseil d'amélioration actionnable. */
  advice: string;
}

export interface DasEvalFamilyScore {
  family: DasEvalFamily;
  score: number;
  /** Sous-total brut 4–20 (somme des 4 critères). */
  rawSubtotal: number;
}

export interface DasEvalStats {
  words: number;
  sentences: number;
  sections: number;
  citationGroups: number;
  uniqueCitations: number;
  bibliographyEntries: number;
  figuresTables: number;
  paragraphs: number;
}

export interface DasEvalReport {
  families: DasEvalFamilyScore[];
  criteria: DasEvalCriterionScore[];
  /** Moyenne non pondérée des 16 critères, 1–5. */
  totalAvg: number;
  verdict: string;
  stats: DasEvalStats;
  language: "fr" | "en";
  evaluatedAt: string;
}

export interface DasEvalInput {
  manuscript: string;
  language?: "fr" | "en" | "auto";
}
