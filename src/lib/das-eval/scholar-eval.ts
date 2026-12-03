/**
 * Grille ScholarEval (8 dimensions, /5) — second mode du module Audit Survey (DAS).
 *
 * Adaptation locale et déterministe de ScholarEval (arXiv:2510.16234) : huit
 * dimensions notées 1–5, pondérées selon la discipline (sciences vs SHS) et
 * évaluées avec des seuils de comptage adaptés au stade du manuscrit
 * (brouillon précoce : seuils ×0.6 tolérants ; version finale : seuils ×1.0).
 * Aucun appel IA, aucun réseau : mêmes entrées → mêmes sorties.
 */

import { countWords, splitSections, splitParagraphs } from "./engine";

// ── Types publics ────────────────────────────────────────────────────────────

export type ScholarDimensionId =
  | "formulation"
  | "litterature"
  | "methodologie"
  | "donnees"
  | "analyse"
  | "resultats"
  | "redaction"
  | "references";

export type ScholarDiscipline = "sciences" | "shs";
export type ScholarStage = "early" | "final";

export const SCHOLAR_DIMENSION_META: Record<
  ScholarDimensionId,
  { label: string; description: string }
> = {
  formulation: {
    label: "Formulation du problème",
    description:
      "Clarté de la question de recherche, de la problématique et des hypothèses annoncées.",
  },
  litterature: {
    label: "Revue de littérature",
    description:
      "Couverture, citation et synthèse explicite des travaux antérieurs.",
  },
  methodologie: {
    label: "Méthodologie",
    description:
      "Explicitation du design, de l'échantillon et du protocole de recherche.",
  },
  donnees: {
    label: "Collecte des données",
    description:
      "Description des données ou du corpus et de leurs artefacts (figures, tableaux).",
  },
  analyse: {
    label: "Analyse & interprétation",
    description:
      "Techniques de traitement des données et rigueur de leur mise en œuvre.",
  },
  resultats: {
    label: "Résultats",
    description:
      "Présentation structurée et chiffrée des résultats obtenus.",
  },
  redaction: {
    label: "Qualité rédactionnelle",
    description:
      "Lisibilité des phrases, transitions et équilibre prose/listes.",
  },
  references: {
    label: "Citations & références",
    description:
      "Cohérence entre les citations dans le texte et la bibliographie finale.",
  },
};

export const SCHOLAR_WEIGHTS_SCIENCES: Record<ScholarDimensionId, number> = {
  formulation: 1.0,
  litterature: 1.0,
  methodologie: 1.5,
  donnees: 1.2,
  analyse: 1.4,
  resultats: 1.4,
  redaction: 0.9,
  references: 1.1,
};

export const SCHOLAR_WEIGHTS_SHS: Record<ScholarDimensionId, number> = {
  formulation: 1.4,
  litterature: 1.5,
  methodologie: 1.0,
  donnees: 0.9,
  analyse: 1.3,
  resultats: 1.0,
  redaction: 1.5,
  references: 1.2,
};

export interface ScholarDimensionScore {
  id: ScholarDimensionId;
  label: string;
  /** Note entière 1–5. */
  score: number;
  weight: number;
  weightedScore: number;
  signals: string[];
  advice: string;
}

export interface ScholarEvalStats {
  words: number;
  sentences: number;
  sections: number;
  citationGroups: number;
  uniqueCitations: number;
  bibliographyEntries: number;
}

export interface ScholarEvalReport {
  dimensions: ScholarDimensionScore[];
  /** Moyenne pondérée des 8 dimensions, arrondie à 0.1. */
  overall: number;
  verdict: string;
  stats: ScholarEvalStats;
  discipline: ScholarDiscipline;
  stage: ScholarStage;
  language: "fr" | "en";
  evaluatedAt: string;
}

export interface ScholarEvalInput {
  manuscript: string;
  language?: "fr" | "en" | "auto";
  discipline: ScholarDiscipline;
  stage: ScholarStage;
}

// ── Utilitaires locaux (réimplémentés : les helpers du moteur DAS ne sont pas exportés) ──

function stripCodeBlocks(text: string): string {
  return text.replace(/```[\s\S]*?```/g, " ");
}

interface ScholarSection {
  title: string;
  level: number;
  body: string;
}

/** Phrases approchées : découpe sur [.!?] après retrait des titres et tableaux. */
function splitSentencesSimple(text: string): string[] {
  const prose = text
    .replace(/^#{1,6}\s.*$/gm, " ")
    .replace(/^\s*\|.*\|/gm, " ");
  return prose
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => /[\p{L}\p{N}]/u.test(s));
}

interface CitationScan {
  groups: string[];
  refs: string[];
}

/** Groupes de citations : [12], [12, 15], (Dupont, 2020), (Dupont et Martin, 2021), \cite{x}. */
function findCitationGroups(text: string): CitationScan {
  const groups: string[] = [];
  const refs: string[] = [];

  // Crochets numériques [12] / [12, 15] / [12-15]
  const numeric = text.matchAll(/\[(\d{1,3}(?:\s*[,;-]\s*\d{1,3})*)\]/g);
  for (const g of numeric) {
    groups.push(g[0]);
    const parts = g[1].split(/\s*[,;-]\s*/).map((p) => p.trim()).filter(Boolean);
    refs.push(...parts);
  }

  // Auteur-année (Dupont, 2020) / (Dupont et Martin, 2021; Chen, 2022)
  const authorYear = text.matchAll(/\(([^()]{2,200}?\d{4}[^()]{0,200}?)\)/g);
  for (const g of authorYear) {
    const inner = g[1].trim();
    if (/^(voir|cf|see|p\.|pp\.|l\.)/i.test(inner)) continue;
    const entries = inner.split(/\s*;\s*/).filter((e) => /\d{4}/.test(e));
    if (entries.length === 0) continue;
    groups.push(g[0]);
    for (const e of entries) refs.push(e.split(",")[0].trim().toLowerCase());
  }

  // LaTeX \cite{a,b} / \citep{a} / \citet{a}
  const latex = text.matchAll(/\\cite[pt]?\*?\{([^}]+)\}/g);
  for (const g of latex) {
    groups.push(g[0]);
    for (const k of g[1].split(",")) refs.push(k.trim().toLowerCase());
  }

  return { groups, refs };
}

/** Bibliographie : section finale (Références / Bibliographie) + comptage d'entrées. */
function findBibliography(text: string): { heading: string | null; entries: number } {
  const sections = splitSections(text);
  const re = /^(références|references|bibliographie|bibliography|biblio)\b/i;
  for (let i = sections.length - 1; i >= 0; i--) {
    if (re.test(sections[i].title)) {
      const lines = sections[i].body
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l.length > 0 && !/^#{1,6}\s/.test(l) && !/^[-*]{3,}$/.test(l));
      // Entrées « - … », « [12] … », « 12. … » ; à défaut, toute ligne non vide.
      const patterned = lines.filter((l) => /^([-*•]|\[\d+\]|\d{1,3}[.)])\s+/.test(l));
      return { heading: sections[i].title, entries: patterned.length > 0 ? patterned.length : lines.length };
    }
  }
  return { heading: null, entries: 0 };
}

function detectLanguage(text: string): "fr" | "en" {
  const frHits = (text.match(/\b(les|des|une|dans|nous|avec|pour|sur|cette|sont|était|ainsi|selon)\b/gi) || []).length;
  const enHits = (text.match(/\b(the|and|of|with|for|this|are|their|from|which|based)\b/gi) || []).length;
  return frHits >= enHits ? "fr" : "en";
}

// ── Scoring helpers ──────────────────────────────────────────────────────────

/** Comptage global via une alternance de motifs (chaque occurrence compte une fois). */
function countHits(text: string, patterns: string[]): number {
  if (patterns.length === 0) return 0;
  const re = new RegExp(patterns.join("|"), "gi");
  return (text.match(re) || []).length;
}

/**
 * Rampe de comptage vers 1..5 : chaque seuil franchi ajoute un point.
 * Les seuils sont multipliés par k (0.6 en brouillon précoce, 1.0 en final).
 */
function countScore(hits: number, thresholds: number[], k: number): number {
  let score = 1;
  for (const t of thresholds) {
    if (hits >= t * k) score += 1;
  }
  return Math.min(5, Math.max(1, score));
}

function meanOf(scores: number[]): number {
  if (scores.length === 0) return 1;
  return scores.reduce((a, b) => a + b, 0) / scores.length;
}

function clampScore(x: number): number {
  return Math.min(5, Math.max(1, Math.round(x)));
}

function round1(x: number): number {
  return Math.round(x * 10) / 10;
}

// ── Lexiques bilingues (FR + EN) ─────────────────────────────────────────────

const FORMULATION_MARKERS = [
  "question\\s+de\\s+recherche",
  "problématiques?",
  "hypothèses?",
  "research\\s+question",
  "\\bobjectifs?\\b",
  "\\bobjectives?\\b",
];

const LIT_MARKERS = ["littérature", "literature", "\\brevues?\\b"];

const SYNTHESIS_VERBS = [
  "montre", "suggèr", "converg", "démontr", "indiqu",
  "however", "show", "demonstrat", "suggest",
];

const METHOD_TITLE_RE = /^(#+\s*)?(méthode|méthodologie|method|methodology|design|matériel|materiel|materiel et méthodes|matériel et méthodes)/i;

const METHOD_KEYWORDS = [
  "échantillon", "questionnaire", "entretien", "expériment",
  "protocole", "randomis", "\\bsample\\b", "sampling", "\\bsurvey\\b", "interview",
];

const DATA_MARKERS = [
  "données", "corpus", "base\\s+de\\s+données", "collecte", "anonymisation",
  "datasets?", "\\bdata\\b",
];

const FIGURE_TABLE_MARKERS = ["\\bfigures?\\b", "fig\\.", "tableaux?", "\\btables?\\b"];

const ANALYSIS_MARKERS = [
  "analyse", "codage", "régression", "corrélation", "test\\s+statistique",
  "p-value", "significance", "significatif", "thematic", "thématique", "\\btests?\\b",
];

const P_VALUE_RE = /p\s*[<=]\s*0?\.\d+/gi;

const RESULTS_TITLE_RE = /^(#+\s*)?(résultats|resultats|results)/i;

const TRANSITION_MARKERS = [
  "cependant", "toutefois", "en\\s+outre", "par\\s+conséquent", "néanmoins",
  "moreover", "however", "therefore", "ainsi", "en\\s+revanche", "de\\s+plus", "furthermore",
];

const UNRESOLVED_RE = /\[\s*\?\s*\]|\(\s*\?\s*\)|\[\s*(TBD|TODO)\s*\]/gi;

// ── Contexte d'évaluation ────────────────────────────────────────────────────

interface ScholarCtx {
  text: string;
  clean: string;
  sections: ScholarSection[];
  paragraphs: string[];
  sentences: string[];
  words: number;
  citations: CitationScan;
  biblioHeading: string | null;
  biblioEntries: number;
  /** Multiplicateur de seuils : 0.6 (early) ou 1.0 (final). */
  k: number;
  stage: ScholarStage;
}

// ── Les 8 dimensions ─────────────────────────────────────────────────────────

interface DimensionResult {
  score: number;
  signals: string[];
  advice: string;
}

function scoreFormulation(ctx: ScholarCtx): DimensionResult {
  const hits = countHits(ctx.clean, FORMULATION_MARKERS);
  const density = ctx.words > 0 ? (hits / ctx.words) * 1000 : 0;
  const score = countScore(density, [0.4, 1.2, 2.5, 4.5], ctx.k);

  const signals = [
    `${hits} marqueur(s) de formulation (question de recherche, problématique, hypothèse, objectif)`,
    `densité : ${density.toFixed(1)} marqueur(s) pour 1000 mots`,
  ];
  if (hits === 0) {
    signals.push("aucune question de recherche ni hypothèse explicitée");
  }

  const advice =
    ctx.stage === "early"
      ? "Écrivez dès le brouillon une phrase unique de question de recherche, puis annoncez les hypothèses ou objectifs correspondants."
      : "Resserrez la problématique : une question explicite, des hypothèses falsifiables et un alignement question-méthode-résultats vérifiable ligne à ligne.";

  return { score, signals, advice };
}

function scoreLitterature(ctx: ScholarCtx): DimensionResult {
  const groups = ctx.citations.groups.length;
  const unique = new Set(ctx.citations.refs).size;
  const litHits = countHits(ctx.clean, LIT_MARKERS);
  const verbHits = countHits(ctx.clean, SYNTHESIS_VERBS);

  const subGroups = countScore(groups, [3, 6, 10, 16], ctx.k);
  const subUnique = countScore(unique, [3, 6, 10, 16], ctx.k);
  const subSynth = countScore(litHits + verbHits, [2, 6, 12, 20], ctx.k);
  const score = clampScore(meanOf([subGroups, subUnique, subSynth]));

  const signals = [
    `${groups} groupe(s) de citations détecté(s)`,
    `${unique} référence(s) unique(s) citée(s) dans le texte`,
    `${litHits} mention(s) de littérature/revue`,
    `${verbHits} verbe(s) de synthèse (montrent, suggèrent, convergent, however…)`,
  ];

  const advice =
    ctx.stage === "early"
      ? "Ancrez chaque section dans 2-3 références et formulez explicitement ce que les travaux montrent ou contredisent."
      : "Équilibrez la densité de citations entre sections, regroupez les références convergentes et explicitez les désaccords plutôt que de les accumuler.";

  return { score, signals, advice };
}

function scoreMethodologie(ctx: ScholarCtx): DimensionResult {
  const methodSections = ctx.sections.filter((s) => METHOD_TITLE_RE.test(s.title)).length;
  const kwHits = countHits(ctx.clean, METHOD_KEYWORDS);
  const nMention = /n\s*=\s*\d+/i.test(ctx.clean);

  const subSections = countScore(methodSections, [1, 1, 2, 3], ctx.k);
  const subKeywords = countScore(kwHits + (nMention ? 1 : 0), [2, 5, 9, 15], ctx.k);
  const score = clampScore(meanOf([subSections, subKeywords]));

  const signals = [
    `${methodSections} section(s) méthodologique(s) détectée(s) par titre (Méthode, Design, Matériel et méthodes…)`,
    `${kwHits} mot(s)-clé(s) méthodologique(s) (échantillon, questionnaire, entretien, protocole, randomisation…)`,
    nMention
      ? "taille d'échantillon mentionnée (n = …)"
      : "aucune taille d'échantillon explicite (n = …) détectée",
  ];

  const advice =
    ctx.stage === "early"
      ? "Ajoutez une section Méthode explicite : design, participants ou échantillon (n = …), matériel et procédure."
      : "Rendez la méthode reproductible : justifiez le design, détaillez l'échantillon et le protocole, et décrivez les écarts par rapport au plan initial.";

  return { score, signals, advice };
}

function scoreDonnees(ctx: ScholarCtx): DimensionResult {
  const dataHits = countHits(ctx.clean, DATA_MARKERS);
  const figTabHits = countHits(ctx.clean, FIGURE_TABLE_MARKERS);
  const tableRows = (ctx.clean.match(/^\s*\|.*\|/gm) || []).length;

  const subData = countScore(dataHits, [2, 5, 9, 15], ctx.k);
  const subArtefacts = countScore(tableRows + figTabHits, [2, 5, 10, 18], ctx.k);
  const score = clampScore(meanOf([subData, subArtefacts]));

  const signals = [
    `${dataHits} mention(s) de données/corpus (données, collecte, anonymisation, dataset…)`,
    `${tableRows} ligne(s) de tableau markdown`,
    `${figTabHits} mention(s) de figure ou tableau`,
  ];

  const advice =
    ctx.stage === "early"
      ? "Décrivez explicitement vos données (source, volume, format, collecte) et annoncez les figures et tableaux qui les présentent."
      : "Documentez la provenance et le traitement des données (anonymisation, licences, exclusion de cas) et légendez chaque figure et tableau avec numéro.";

  return { score, signals, advice };
}

function scoreAnalyse(ctx: ScholarCtx): DimensionResult {
  const anaHits = countHits(ctx.clean, ANALYSIS_MARKERS);
  const pHits = (ctx.clean.match(P_VALUE_RE) || []).length;
  const density = ctx.words > 0 ? (anaHits / ctx.words) * 1000 : 0;
  const score = countScore(anaHits + pHits, [2, 6, 11, 18], ctx.k);

  const signals = [
    `${anaHits} mention(s) d'analyse (analyse, codage, régression, corrélation, test…)`,
    `${pHits} rapport(s) statistique(s) du type p ≤ 0.05 ou p < 0.01`,
    `densité : ${density.toFixed(1)} mention(s) d'analyse pour 1000 mots`,
  ];

  const advice =
    ctx.stage === "early"
      ? "Nommez vos techniques d'analyse (régression, corrélation, codage thématique) et précisez les tests prévus pour chaque hypothèse."
      : "Justifiez chaque choix d'analyse, rapportez les statistiques complètes (test, valeur p, taille d'effet) et reliez chaque résultat aux hypothèses annoncées.";

  return { score, signals, advice };
}

function scoreResultats(ctx: ScholarCtx): DimensionResult {
  const resultsSection = ctx.sections.some((s) => RESULTS_TITLE_RE.test(s.title));
  const numMatches = (ctx.clean.match(/\d+([.,]\d+)?\s*%|\d+([.,]\d+)/g) || []).length;
  const numDensity = ctx.words > 0 ? (numMatches / ctx.words) * 1000 : 0;
  const tables = (ctx.clean.match(/^\s*\|.*\|/gm) || []).length;

  const subNumbers = countScore(numDensity, [4, 10, 20, 35], ctx.k);
  const subSection = resultsSection ? 4 : 1;
  const subTables = countScore(tables, [2, 5, 10, 18], ctx.k);
  const score = clampScore(meanOf([subNumbers, subSection, subTables]));

  const signals = [
    resultsSection
      ? "section Résultats/Results détectée"
      : "aucune section Résultats/Results détectée par titre",
    `${numMatches} nombre(s) ou pourcentage(s) — densité ${numDensity.toFixed(1)} pour 1000 mots`,
    `${tables} ligne(s) de tableau markdown`,
  ];

  const advice =
    ctx.stage === "early"
      ? "Prévoyez une section Résultats distincte et appuyez chaque constat sur des chiffres (pourcentages, n, effets)."
      : "Structurez les résultats (constat, preuve chiffrée, renvoi à la figure ou au tableau) sans anticiper l'interprétation réservée à la discussion.";

  return { score, signals, advice };
}

function scoreRedaction(ctx: ScholarCtx): DimensionResult {
  const sentences = ctx.sentences;
  const prose = ctx.clean
    .replace(/^#{1,6}\s.*$/gm, " ")
    .replace(/^\s*\|.*\|/gm, " ");
  const proseWords = countWords(prose);
  const avgLen = sentences.length > 0 ? proseWords / sentences.length : 0;

  const transHits = countHits(prose, TRANSITION_MARKERS);
  const transDensity = proseWords > 0 ? (transHits / proseWords) * 1000 : 0;

  const lines = prose.split("\n").filter((l) => l.trim().length > 0);
  const bulletLines = lines.filter((l) => /^\s*[-*•]\s+/.test(l)).length;
  const bulletRatio = lines.length > 0 ? bulletLines / lines.length : 0;

  const subTransitions = countScore(transDensity, [0.8, 2, 4, 7], ctx.k);

  const lenPenalty = avgLen > 30 ? 2 : 0;
  const bulletPenalty = bulletRatio > 0.3 ? 2 : bulletRatio > 0.15 ? 1 : 0;
  const score = Math.max(1, Math.min(5, subTransitions - lenPenalty - bulletPenalty));

  const signals = [
    `longueur moyenne des phrases : ${avgLen.toFixed(1)} mots${lenPenalty > 0 ? " — pénalité (> 30 mots)" : ""}`,
    `${bulletLines} puce(s) markdown — ratio ${(bulletRatio * 100).toFixed(0)} % des lignes${bulletPenalty > 0 ? " — pénalité (> 15 %)" : ""}`,
    `${transHits} connecteur(s) de transition — densité ${transDensity.toFixed(1)} pour 1000 mots`,
  ];

  const advice =
    ctx.stage === "early"
      ? "Travaillez la lisibilité dès le brouillon : phrases de 15-25 mots, transitions explicites entre paragraphes, listes réservées aux inventaires."
      : "Polissez la prose pour la publication : variez le rythme des phrases, fluidifiez les transitions et convertissez les énumérations longues en passages argumentés.";

  return { score, signals, advice };
}

function scoreReferences(ctx: ScholarCtx): DimensionResult {
  const entries = ctx.biblioEntries;
  const unique = new Set(ctx.citations.refs).size;
  const unresolved = (ctx.clean.match(UNRESOLVED_RE) || []).length;

  let score = countScore(entries, [3, 8, 15, 25], ctx.k);

  const signals = [
    `${entries} entrée(s) de bibliographie détectée(s)${ctx.biblioHeading ? ` (section « ${ctx.biblioHeading} »)` : " — aucune section Références/Bibliographie trouvée"}`,
    `${unique} citation(s) unique(s) dans le texte`,
  ];

  if (unique > 0 && entries === 0) {
    score = Math.min(score, 2);
    signals.push("citations présentes dans le texte mais aucune bibliographie détectée — déséquilibre");
  } else if (entries > 0 && unique > entries * 1.5) {
    score -= 1;
    signals.push("déséquilibre : nettement plus de citations dans le texte que d'entrées en bibliographie");
  } else if (entries > 0 && unique === 0) {
    score -= 1;
    signals.push("déséquilibre : bibliographie présente mais aucune citation repérée dans le texte");
  }

  if (unresolved > 0) {
    score -= 3;
    signals.push(`${unresolved} marqueur(s) non résolu(s) ([?], ( ? ), [TBD], [TODO]) — malus fort`);
  }

  const finalScore = Math.min(5, Math.max(1, score));

  const advice =
    ctx.stage === "early"
      ? "Créez la section Références dès le brouillon et vérifiez que chaque citation du texte y correspond déjà."
      : "Vérifiez la correspondance exacte citations ↔ bibliographie, uniformisez le style (APA, IEEE) et éliminez tout marqueur provisoire ([TODO], [?]).";

  return { score: finalScore, signals, advice };
}

// ── Rapport global ───────────────────────────────────────────────────────────

const DIMENSION_ORDER: ScholarDimensionId[] = [
  "formulation",
  "litterature",
  "methodologie",
  "donnees",
  "analyse",
  "resultats",
  "redaction",
  "references",
];

/** Évalue le manuscrit sur la grille ScholarEval adaptée (déterministe, sans IA). */
export function evaluateScholarEval(input: ScholarEvalInput): ScholarEvalReport {
  const manuscript = input.manuscript || "";
  const discipline = input.discipline;
  const stage = input.stage;
  const k = stage === "early" ? 0.6 : 1.0;

  const clean = stripCodeBlocks(manuscript);
  const lang = !input.language || input.language === "auto" ? detectLanguage(manuscript) : input.language;
  const sections = splitSections(manuscript);
  const citations = findCitationGroups(clean);
  const biblio = findBibliography(manuscript);

  const ctx: ScholarCtx = {
    text: manuscript,
    clean,
    sections,
    paragraphs: splitParagraphs(clean),
    sentences: splitSentencesSimple(clean),
    words: countWords(manuscript),
    citations,
    biblioHeading: biblio.heading,
    biblioEntries: biblio.entries,
    k,
    stage,
  };

  const weights = discipline === "sciences" ? SCHOLAR_WEIGHTS_SCIENCES : SCHOLAR_WEIGHTS_SHS;
  const scorers: Record<ScholarDimensionId, (c: ScholarCtx) => DimensionResult> = {
    formulation: scoreFormulation,
    litterature: scoreLitterature,
    methodologie: scoreMethodologie,
    donnees: scoreDonnees,
    analyse: scoreAnalyse,
    resultats: scoreResultats,
    redaction: scoreRedaction,
    references: scoreReferences,
  };

  const dimensions: ScholarDimensionScore[] = DIMENSION_ORDER.map((id) => {
    const r = scorers[id](ctx);
    const weight = weights[id];
    return {
      id,
      label: SCHOLAR_DIMENSION_META[id].label,
      score: r.score,
      weight,
      weightedScore: round1(r.score * weight),
      signals: r.signals,
      advice: r.advice,
    };
  });

  // Matériau insuffisant : dégradation honnête (règle identique au moteur DAS).
  if (ctx.words < 40) {
    for (const d of dimensions) {
      d.score = 1;
      d.weightedScore = round1(d.weight);
      d.signals = ["Matériau insuffisant (< 40 mots) — collectez un manuscrit complet", ...d.signals];
    }
  }

  const totalWeight = dimensions.reduce((a, d) => a + d.weight, 0);
  const overall = round1(dimensions.reduce((a, d) => a + d.score * d.weight, 0) / totalWeight);

  const verdict =
    overall >= 4.5
      ? "Excellent — manuscrit de niveau publication"
      : overall >= 3.5
        ? "Solide — retouches ciblées"
        : overall >= 2.5
          ? "Moyen — révision substantielle"
          : overall >= 1.5
            ? "Fragile — révision profonde"
            : "Incomplet — restructuration nécessaire";

  const stats: ScholarEvalStats = {
    words: ctx.words,
    sentences: ctx.sentences.length,
    sections: sections.filter((s) => s.title.length > 0).length,
    citationGroups: citations.groups.length,
    uniqueCitations: new Set(citations.refs).size,
    bibliographyEntries: biblio.entries,
  };

  return {
    dimensions,
    overall,
    verdict,
    stats,
    discipline,
    stage,
    language: lang,
    evaluatedAt: new Date().toISOString(),
  };
}

/** Export markdown du rapport ScholarEval (copie presse-papiers / téléchargement). */
export function scholarEvalToMarkdown(report: ScholarEvalReport): string {
  const stageLabel = report.stage === "early" ? "Brouillon précoce" : "Version finale";
  const disciplineLabel = report.discipline === "sciences" ? "Sciences" : "Sciences humaines et sociales";

  const lines: string[] = [
    "# Audit Survey — grille ScholarEval (8 dimensions, déterministe)",
    "",
    `**Verdict : ${report.verdict}** · Score global ${report.overall.toFixed(1)}/5 · Discipline ${disciplineLabel} · Stade ${stageLabel} · Langue ${report.language.toUpperCase()}`,
    "",
    `Statistiques : ${report.stats.words} mots · ${report.stats.sentences} phrases · ${report.stats.sections} sections · ${report.stats.citationGroups} groupes de citations · ${report.stats.uniqueCitations} références uniques · ${report.stats.bibliographyEntries} entrées bibliographiques`,
    "",
  ];
  for (const d of report.dimensions) {
    lines.push(`## ${d.label} — ${d.score}/5 (pondération ×${d.weight.toFixed(1)} · contribution pondérée ${d.weightedScore.toFixed(1)})`);
    lines.push("");
    for (const s of d.signals) lines.push(`- ${s}`);
    lines.push(`- **Conseil :** ${d.advice}`);
    lines.push("");
  }
  lines.push("---");
  lines.push(
    `Grille inspirée de ScholarEval (arXiv:2510.16234) — adaptation déterministe locale, discipline ${report.discipline}, stade ${report.stage}.`,
  );
  return lines.join("\n");
}
