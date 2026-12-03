/**
 * Routage IA par complexité de requête (cycle complexity-router).
 *
 * Portage du pattern « model routing » du skill research-lookup
 * (claude-scientific-skills) : une heuristique lexicale locale score
 * la complexité d'une requête et recommande un palier de modèle —
 * léger pour la factuelle simple, standard pour la rédaction,
 * raisonneur pour l'analyse multi-étapes. Objectif : économiser les
 * crédits en réservant les modèles lourds aux requêtes qui en ont
 * besoin.
 *
 * 100 % déterministe : aucune IA, aucun réseau. Lib isomorphe
 * (client + serveur).
 */

// ── Types ────────────────────────────────────────────────────────────────────

export type ComplexityTier = "light" | "standard" | "reasoning";

export interface ComplexityAssessment {
  /** Score brut 0-9. */
  score: number;
  tier: ComplexityTier;
  /** Signaux lexicaux détectés (preuve). */
  signals: string[];
  /** Justification FR courte affichable. */
  rationale: string;
}

// ── Lexiques ────────────────────────────────────────────────────────────────

/** Mots déclencheurs de raisonnement (+2 chacun, plafonné à +4). */
const REASONING_KEYWORDS = [
  // FR
  "analyse",
  "analysé",
  "analyser",
  "synthèse",
  "synthétiser",
  "compare",
  "comparer",
  "confronte",
  "pourquoi",
  "démontre",
  "démontrer",
  "justifie",
  "justifier",
  "évalue",
  "évaluer",
  "critique",
  "critiquer",
  "hypothèse",
  "inférence",
  "implication",
  "implications",
  "stratégie",
  "concevoir",
  "conception",
  "résoudre",
  "arbitrer",
  "nuance",
  "paradoxe",
  "limite",
  // EN
  "analyze",
  "synthesis",
  "compare",
  "why",
  "justify",
  "evaluate",
  "critical",
  "hypothesis",
  "implication",
  "trade-off",
  "reasoning",
];

/** Marqueurs mathématiques/statistiques (+1). */
const MATH_KEYWORDS = [
  "régression",
  "corrélation",
  "écart-type",
  "variance",
  "p-value",
  "p<",
  "p≤",
  "statistique",
  "effectif",
  "chi2",
  "t-test",
  "anova",
  "confidence interval",
  "régression linéaire",
  "coefficient",
];

// ── Scoring ──────────────────────────────────────────────────────────────────

/**
 * Évalue la complexité d'une requête utilisateur (0-9) et recommande
 * un palier de modèle :
 * - score ≤ 2 → light (recherche factuelle, reformulation, titre)
 * - score 3-5 → standard (rédaction, résumé structuré)
 * - score ≥ 6 → reasoning (analyse comparative, synthèse multi-sources,
 *   argumentation critique)
 */
export function scoreQueryComplexity(query: string): ComplexityAssessment {
  const text = query.toLowerCase();
  const words = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? [];
  const signals: string[] = [];
  let score = 0;

  // 1. Mots de raisonnement (+2 chacun, plafonné à +4).
  const matchedReasoning = REASONING_KEYWORDS.filter((kw) => text.includes(kw));
  if (matchedReasoning.length > 0) {
    const bonus = Math.min(matchedReasoning.length * 2, 4);
    score += bonus;
    signals.push(`Raisonnement : ${matchedReasoning.slice(0, 3).join(", ")} (+${bonus})`);
  }

  // 2. Marqueurs mathématiques (+1).
  const matchedMath = MATH_KEYWORDS.filter((kw) => text.includes(kw));
  if (matchedMath.length > 0) {
    score += 1;
    signals.push(`Quantitatif : ${matchedMath.slice(0, 2).join(", ")} (+1)`);
  }

  // 3. Multi-parties : plusieurs questions ou coordinations explicites (+1).
  const questionMarks = (query.match(/\?/g) ?? []).length;
  const multiPart =
    questionMarks >= 2 ||
    (questionMarks >= 1 && /\b(et|puis|ensuite|also|then)\b/.test(text) && words.length > 25);
  if (multiPart) {
    score += 1;
    signals.push("Requête multi-parties (+1)");
  }

  // 4. Longueur : > 150 mots (+1) ; > 400 mots (+2 supplémentaires).
  if (words.length > 150) {
    score += 1;
    signals.push(`Texte long (${words.length} mots) (+1)`);
  }
  if (words.length > 400) {
    score += 2;
    signals.push("Très long contexte (+2)");
  }

  // 5. Citations/références à traiter ensemble (+1).
  const citationHits = (query.match(/\((?:[A-ZÀ-Ý][^()]{2,60},\s*(?:19|20)\d{2})\)|\[\d{1,3}(?:,\s*\d{1,3})*\]/g) ?? []).length;
  if (citationHits >= 3) {
    score += 1;
    signals.push(`${citationHits} citations à intégrer (+1)`);
  }

  score = Math.max(0, Math.min(9, score));

  const tier: ComplexityTier = score >= 6 ? "reasoning" : score >= 3 ? "standard" : "light";
  const rationale =
    tier === "light"
      ? "Requête factuelle simple — un modèle léger suffit (économie de crédits)."
      : tier === "standard"
        ? "Requête de rédaction/structuration — modèle standard recommandé."
        : "Requête analytique complexe — un modèle raisonneur est recommandé.";

  return { score, tier, signals, rationale };
}

// ── Paliers → catégories de fournisseurs ────────────────────────────────────

/**
 * Libellés FR des paliers pour l'affichage (badge, tooltip).
 */
export const COMPLEXITY_TIER_META: Record<
  ComplexityTier,
  { label: string; description: string; badgeClass: string }
> = {
  light: {
    label: "Modèle léger",
    description: "Factuelle simple : reformulation, titre, extraction — le modèle le moins coûteux suffit.",
    badgeClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-0",
  },
  standard: {
    label: "Modèle standard",
    description: "Rédaction et structuration : équilibre qualité / coût.",
    badgeClass: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-0",
  },
  reasoning: {
    label: "Modèle raisonneur",
    description: "Analyse comparative, synthèse multi-sources, argumentation critique — modèle lourd justifié.",
    badgeClass: "bg-violet-500/15 text-violet-700 dark:text-violet-400 border-0",
  },
};
