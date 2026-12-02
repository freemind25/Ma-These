/**
 * Moteur déterministe de l'Audit Survey (DAS-Eval light).
 *
 * Chaque critère du protocole DAS-Eval (4 familles × 4 critères, 1–5) est évalué
 * par des signaux mesurables dans le manuscrit (lexique FR/EN, structure markdown,
 * citations et bibliographie). Aucun appel IA, aucun réseau : mêmes entrées →
 * mêmes sorties.
 */

import type {
  DasEvalCriterionScore,
  DasEvalFamily,
  DasEvalFamilyScore,
  DasEvalInput,
  DasEvalReport,
  DasEvalStats,
} from "./types";
import { DAS_EVAL_FAMILY_META } from "./types";

// ── Utilitaires de segmentation ──────────────────────────────────────────────

function stripCodeBlocks(text: string): string {
  return text.replace(/```[\s\S]*?```/g, " ");
}

export function countWords(text: string): number {
  const t = stripCodeBlocks(text);
  const m = t.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu);
  return m ? m.length : 0;
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý«"(])/u)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

interface Section {
  title: string;
  level: number;
  body: string;
}

export function splitSections(text: string): Section[] {
  const lines = text.split("\n");
  const sections: Section[] = [];
  let current: Section | null = null;
  let buffer: string[] = [];
  for (const line of lines) {
    const m = line.match(/^(#{1,6})\s+(.*)$/);
    if (m) {
      if (current) {
        current.body = buffer.join("\n").trim();
        sections.push(current);
      }
      current = { level: m[1].length, title: m[2].trim(), body: "" };
      buffer = [];
    } else {
      buffer.push(line);
    }
  }
  if (current) {
    current.body = buffer.join("\n").trim();
    sections.push(current);
  }
  // Sans aucun titre : un pseudo-document unique.
  if (sections.length === 0) {
    sections.push({ level: 1, title: "", body: text.trim() });
  }
  return sections;
}

export function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && !/^(#{1,6}\s)/.test(p));
}

// ── Citations ────────────────────────────────────────────────────────────────

/** Groupes de citations : [1], [1,2], (Dupont, 2020), \cite{x,y}, [Dupont 2020; Martin 2021] */
function findCitationGroups(text: string): { groups: string[]; refs: string[]; multi: number } {
  const groups: string[] = [];
  const refs: string[] = [];
  let multi = 0;

  // Crochets numériques [1] / [1, 2] / [1-4]
  const numeric = text.matchAll(/\[(\d{1,3}(?:\s*[,-–]\s*\d{1,3})*)\]/g);
  for (const g of numeric) {
    groups.push(g[0]);
    const parts = g[1].split(/[,–]/).map((p) => p.trim());
    let expanded = 0;
    for (const p of parts) {
      const range = p.match(/^(\d{1,3})\s*-\s*(\d{1,3})$/);
      if (range) {
        const a = parseInt(range[1], 10);
        const b = Math.min(parseInt(range[2], 10), a + 20);
        for (let i = a; i <= b; i++) refs.push(String(i));
        expanded += b - a + 1;
      } else {
        refs.push(p);
        expanded += 1;
      }
    }
    if (expanded >= 2) multi += 1;
  }

  // Auteur-année (Dupont, 2020) / (Dupont & Martin, 2020; Chen, 2021)
  const authorYear = text.matchAll(/\(([^()]{2,160}?\d{4}[^()]{0,160}?)\)/g);
  for (const g of authorYear) {
    const inner = g[1];
    if (!/[,;]\s*|\bet al\b|\set al\b/.test(inner) && !/\d{4}/.test(inner)) continue;
    if (/^(voir|cf|see|p\.|pp\.|l\.)/i.test(inner.trim())) continue;
    const entries = inner.split(/\s*;\s*/);
    if (entries.some((e) => /\d{4}/.test(e))) {
      groups.push(g[0]);
      refs.push(...entries.map((e) => e.split(",")[0].trim().toLowerCase()));
      if (entries.length >= 2) multi += 1;
    }
  }

  // LaTeX \cite{a,b,c}
  const cites = text.matchAll(/\\cite[pt]?\{([^}]+)\}/g);
  for (const g of cites) {
    const keys = g[1].split(",").map((k) => k.trim().toLowerCase());
    groups.push(g[0]);
    refs.push(...keys);
    if (keys.length >= 2) multi += 1;
  }

  return { groups, refs, multi };
}

/** Bibliographie : section finale + comptage d'entrées. */
function findBibliography(text: string): { heading: string | null; entries: number; body: string } {
  const sections = splitSections(text);
  const re = /^(références|references|bibliographie|bibliography|biblio)\b/i;
  for (let i = sections.length - 1; i >= 0; i--) {
    if (re.test(sections[i].title)) {
      const body = sections[i].body;
      const entries = body
        .split("\n")
        .filter((l) => l.trim().length > 0 && !/^#{1,6}\s/.test(l))
        .length;
      return { heading: sections[i].title, entries, body };
    }
  }
  return { heading: null, entries: 0, body: "" };
}

// ── Lexiques bilingues ───────────────────────────────────────────────────────

const CLAIM_MARKERS = [
  "montre", "montrent", "démontre", "démontré", "démontrent", "suggère", "suggèrent",
  "prouve", "prouvent", "révèle", "révèlent", "obtient", "obtiennent", "atteint",
  "surpasse", "améliore", "réduit", "augmente", "supérieur", "inférieure",
  "meilleure?", "resultats?", "résultats?",
  "show", "shows", "demonstrate", "demonstrates", "suggest", "suggests", "outperform",
  "outperforms", "achieve", "achieves", "improve", "improves", "superior",
  "state-of-the-art", "benchmark",
];

const GAP_MARKERS = [
  "gap", "manque", "lacune", "limite", "limites", "limitation", "limitation?",
  "perspective", "perspectives", "futur", "future", "à explorer", "non résolu",
  "open problem", "open question", "unanswered", "à approfondir", "verrou",
  "défis?", "challenge",
];

const COMPARE_MARKERS = [
  "tandis que", "alors que", "contrairement", "en revanche", "à l'inverse",
  "diffère", "différencie", "comparé à", "par rapport à",
  "whereas", "in contrast", "unlike", "differs from", "compared to", "on the other hand",
];

const CONNECTIVES = [
  "cependant", "toutefois", "néanmoins", "ainsi", "par conséquent", "en outre",
  "de plus", "de surcroît", "en effet", "d'abord", "ensuite", "enfin", "donc",
  "however", "moreover", "furthermore", "therefore", "thus", "thereby", "hence",
  "first", "second", "finally", "additionally", "consequently", "in addition",
];

const SYNTHESIS_MARKERS = [
  "en synthèse", "en résumé", "en somme", "globalement", "au total", "bilan",
  "dans l'ensemble", "to summarize", "in summary", "overall", "taken together",
  "in conclusion",
];

const TAXONOMY_MARKERS = [
  "taxonomie", "taxonomy", "typologie", "catégorie", "catégories", "famille",
  "familles", "classe", "classes", "nous classons", "we classify", "classify",
  "three families", "trois familles", "quatre axes", "regroupe", "se déclinent",
  "repartir", "répartit",
];

const VAGUE_MARKERS = [
  "beaucoup", "très", "plusieurs", "généralement", "souvent", "divers", "certain",
  "nombreux", "important(e)?", "significatif", "notable",
  "many", "various", "several", "generally", "significant(ly)?", "numerous", "quite",
];

const ABSTRACT_MARKERS = /^(abstract|résumé|resume|synthèse)\b/i;
const INTRO_MARKERS = /^(introduction|1[\.\s]|i[\.\s])/i;
const CONCLUSION_MARKERS = /^(conclusion|conclusions|synthèse et (perspectives|discussion))/i;
const DISCUSSION_MARKERS = /(discussion|analyse|bilan|comparaison|discussion et analyse)/i;
const BIBLIO_MARKERS = /^(références|references|bibliographie|bibliography)\b/i;

// ── Scoring helpers ──────────────────────────────────────────────────────────

/** Rampe linéaire de ratio vers 1..5 avec plancher. */
function ratioScore(ratio: number, floor = 1): number {
  if (!Number.isFinite(ratio)) return floor;
  if (ratio <= 0.05) return Math.max(1, floor);
  if (ratio >= 0.85) return 5;
  if (ratio >= 0.7) return 4;
  if (ratio >= 0.5) return 3;
  if (ratio >= 0.25) return 2;
  return Math.max(1, floor);
}

function mean(xs: number[]): number {
  if (xs.length === 0) return 1;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

function round1(x: number): number {
  return Math.round(x * 10) / 10;
}

function detectLanguage(text: string): "fr" | "en" {
  const frHits = (text.match(/\b(les|des|une|dans|nous|avec|pour|sur|cette|sont|était|ainsi|selon)\b/gi) || []).length;
  const enHits = (text.match(/\b(the|and|of|with|for|this|are|their|from|which|based)\b/gi) || []).length;
  return frHits >= enHits ? "fr" : "en";
}

// ── Les 16 critères ──────────────────────────────────────────────────────────

interface Ctx {
  text: string;
  clean: string;
  sections: Section[];
  paragraphs: string[];
  sentences: string[];
  words: number;
  groups: { groups: string[]; refs: string[]; multi: number };
  biblio: { heading: string | null; entries: number; body: string };
  lang: "fr" | "en";
}

function scoreBSC(ctx: Ctx): DasEvalCriterionScore[] {
  const { sentences, groups, biblio } = ctx;
  const refs = groups.refs;
  const citeRatio = groups.groups.length === 0 ? 0 : 0; // remplacé ci-dessous

  // bsc-1 : soutien aux affirmations
  const claimRe = new RegExp(CLAIM_MARKERS.join("|"), "i");
  const claimSentences = sentences.filter((s) => claimRe.test(s) || /\d+\s?(%|p\s*<)/i.test(s));
  const citedSentences = claimSentences.filter((s) =>
    /\[\d|\(\w[^()]*\d{4}[^()]*\)|\\cite\{/.test(s),
  );
  const supportRatio =
    claimSentences.length === 0 ? 0.5 : citedSentences.length / claimSentences.length;

  // bsc-2 : fidélité références ↔ bibliographie
  const uniqueRefs = Array.from(new Set(refs));
  let dangling = 0;
  if (biblio.entries > 0) {
    const biblioBody = biblio.body.toLowerCase();
    for (const r of uniqueRefs) {
      if (/^\d+$/.test(r)) {
        const n = parseInt(r, 10);
        if (n < 1 || n > biblio.entries) dangling += 1;
      } else if (!biblioBody.includes(r.split(/\s+/)[0])) {
        dangling += 1;
      }
    }
  } else if (uniqueRefs.length > 0) {
    dangling = uniqueRefs.length; // aucune bibliographie détectée
  }
  const danglingRatio = uniqueRefs.length === 0 ? 1 : dangling / uniqueRefs.length;

  // bsc-3 : synthèse multi-références
  const multiRatio = groups.groups.length === 0 ? 0 : groups.multi / groups.groups.length;

  // bsc-4 : distribution équilibrée (entropie normalisée de la fréquence des refs).
  // Défaut honnête à 0 : sans référence citée (ou avec une seule), la distribution
  // n'est pas évaluable — doctrine « aucune note généreuse par défaut ».
  const freq = new Map<string, number>();
  for (const r of refs) freq.set(r, (freq.get(r) || 0) + 1);
  let entropy = 0;
  let dominantShare = 1;
  if (refs.length > 0 && freq.size > 1) {
    const counts = Array.from(freq.values());
    const H = -counts.reduce((acc, c) => {
      const p = c / refs.length;
      return acc + (p > 0 ? p * Math.log(p) : 0);
    }, 0);
    entropy = H / Math.log(counts.length);
    dominantShare = Math.max(...counts) / refs.length;
  }

  void citeRatio;
  return [
    {
      id: "bsc-1",
      family: "BSC",
      label: "Soutien au niveau de l'affirmation",
      score: ratioScore(supportRatio),
      signals: [
        `${claimSentences.length} phrase(s) d'affirmation détectée(s)`,
        `${citedSentences.length} citée(s) — ratio ${(supportRatio * 100).toFixed(0)} %`,
      ],
      advice:
        "Chaque affirmation factuelle ou comparative doit porter une citation ([n], (Auteur, année) ou \\cite). Relisez les phrases d'affirmation sans référence.",
    },
    {
      id: "bsc-2",
      family: "BSC",
      label: "Fidélité et exactitude de l'attribution",
      score: ratioScore(1 - danglingRatio),
      signals: [
        `${biblio.heading ? "bibliographie détectée (« " + biblio.heading + " », " + biblio.entries + " entrées)" : "aucune section bibliographie détectée"}`,
        `${uniqueRefs.length} référence(s) unique(s) citée(s), ${dangling} orpheline(s)`,
      ],
      advice:
        "Toute citation doit résoudre dans la bibliographie : ajoutez une section « Références » et corrigez les numéros/auteurs orphelins.",
    },
    {
      id: "bsc-3",
      family: "BSC",
      label: "Couverture et qualité de la synthèse multi-références",
      score: ratioScore(multiRatio),
      signals: [
        `${groups.groups.length} groupe(s) de citations`,
        `${groups.multi} groupe(s) multi-références (≥ 2) — ${(multiRatio * 100).toFixed(0)} %`,
      ],
      advice:
        "Regroupez les travaux concurrents dans un même appel ([12,13] ou (A, 2020; B, 2021)) pour matérialiser la synthèse plutôt que de citer une source par phrase.",
    },
    {
      id: "bsc-4",
      family: "BSC",
      label: "Équilibre et non-redondance de la distribution",
      score: ratioScore(entropy, 1),
      signals: [
        `entropie normalisée ${entropy.toFixed(2)} (1 = uniforme)`,
        `part de la référence dominante ${(dominantShare * 100).toFixed(0)} %`,
      ],
      advice:
        "Diversifiez les sources : si une référence dépasse ~15 % des appels, équilibrez en citant les travaux alternatifs au sein de chaque thème.",
    },
  ];
}

function scoreMAR(ctx: Ctx): DasEvalCriterionScore[] {
  const { text, sections, words, biblio } = ctx;

  // mar-1 : intégrité de présentation des citations
  const numericStyle = (text.match(/\[\d{1,3}[\],-]/g) || []).length;
  const authorStyle = (text.match(/\([A-ZÀ-Ý][^()]{2,40}\d{4}\)/g) || []).length;
  const mixed = numericStyle > 0 && authorStyle > 0;
  const styleConsistency = mixed ? 0.4 : 1;

  // mar-2 : figures/tableaux légendés et intégrés au texte
  const figLabels = text.match(/(Figure|Fig\.|Tableau|Table)\s+\d+/gi) || [];
  const uniqueFigLabels = Array.from(new Set(figLabels.map((f) => f.toLowerCase())));
  const mdTables = (text.match(/^\|.*\|.*\|$/gm) || []).length;
  const figTableCount = uniqueFigLabels.length + (mdTables > 0 ? 1 : 0);
  const integrated = uniqueFigLabels.filter((f) => {
    const re = new RegExp(f.replace(/[.\\]/g, "\\$&"), "gi");
    const hits = (text.match(re) || []).length;
    return hits >= 2; // mention légende + mention dans le texte
  }).length;
  const integrationRatio = uniqueFigLabels.length === 0 ? 0.5 : integrated / uniqueFigLabels.length;

  // mar-3 : mise en forme professionnelle
  const levels = sections.map((s) => s.level).filter((l) => l > 0);
  let jumps = 0;
  for (let i = 1; i < levels.length; i++) {
    if (levels[i] - levels[i - 1] > 1) jumps += 1;
  }
  const longParas = ctx.paragraphs.filter((p) => countWords(p) > 220).length;
  const layoutScore = Math.max(
    1,
    Math.min(5, 5 - jumps - Math.floor(longParas / 3) - (sections.length <= 1 ? 2 : 0)),
  );

  // mar-4 : complétude des composants
  const componentChecks: Array<[string, RegExp]> = [
    ["résumé/abstract", ABSTRACT_MARKERS],
    ["introduction", INTRO_MARKERS],
    ["discussion/analyse", DISCUSSION_MARKERS],
    ["conclusion", CONCLUSION_MARKERS],
    ["bibliographie", BIBLIO_MARKERS],
  ];
  const present = componentChecks.filter(([, re]) => sections.some((s) => re.test(s.title)));
  const completenessRatio = present.length / componentChecks.length;

  return [
    {
      id: "mar-1",
      family: "MAR",
      label: "Intégrité de la présentation des citations et références",
      score: Math.max(1, Math.round(ratioScore(styleConsistency) - (biblio.entries === 0 && (numericStyle + authorStyle) > 0 ? 1 : 0))),
      signals: [
        `style numérique : ${numericStyle} appels, style auteur-année : ${authorStyle} appels`,
        mixed ? "styles mélangés (numérique ET auteur-année)" : "style cohérent",
      ],
      advice:
        "Adoptez un style de citation unique (numérique [n] OU auteur-année) et une entrée bibliographique pour chaque appel.",
    },
    {
      id: "mar-2",
      family: "MAR",
      label: "Qualité figures/tableaux et intégration textuelle",
      score: ratioScore(integrationRatio),
      signals: [
        `${figTableCount} figure(s)/tableau(x) détecté(s)`,
        `${integrated}/${uniqueFigLabels.length} référencé(s) au moins 2 fois (légende + texte)`,
      ],
      advice:
        "Chaque figure/tableau doit être légendé ET discuté dans le texte (« La figure 2 montre… ») ; un artefact non mentionné est un artefact orphelin.",
    },
    {
      id: "mar-3",
      family: "MAR",
      label: "Mise en forme et professionnalisme de la disposition",
      score: layoutScore,
      signals: [
        `${sections.length} section(s) de titres`,
        `${jumps} saut(s) de hiérarchie, ${longParas} paragraphe(s) > 220 mots`,
      ],
      advice:
        "Respectez la hiérarchie des titres (pas de saut de niveau) et fractionnez les paragraphes monolithiques.",
    },
    {
      id: "mar-4",
      family: "MAR",
      label: "Complétude des composants du manuscrit",
      score: ratioScore(completenessRatio),
      signals: [
        `${present.length}/5 composants : ${present.map((p) => p[0]).join(", ") || "aucun"}`,
        `${words} mots au total`,
      ],
      advice:
        "Un survey doit comporter résumé, introduction, corps taxonomique, discussion, conclusion et bibliographie.",
    },
  ];
}

function scoreTSQ(ctx: Ctx): DasEvalCriterionScore[] {
  const { sections, text } = ctx;

  // tsq-1 : couverture de l'espace de recherche
  const years = Array.from(new Set((text.match(/\b(19|20)\d{2}\b/g) || []).map(Number)))
    .filter((y) => y >= 1980 && y <= 2030);
  const yearSpan = years.length >= 2 ? Math.max(...years) - Math.min(...years) : 0;
  const topSections = sections.filter((s) => s.level === 2).length || sections.length;
  const coverage = Math.min(1, topSections / 6) * 0.5 + Math.min(1, yearSpan / 10) * 0.5;

  // tsq-2 : clarté taxonomique
  const taxoRe = new RegExp(TAXONOMY_MARKERS.join("|"), "gi");
  const taxoHits = (text.match(taxoRe) || []).length;
  const depth = Math.max(...sections.map((s) => s.level), 0);
  const taxoScore = Math.max(1, Math.min(5, Math.round(taxoHits / 3) + (depth >= 3 ? 1 : 0)));

  // tsq-3 : organisation et cohérence fonctionnelle
  const bodies = sections.filter((s) => s.level >= 2 && countWords(s.body) > 0).map((s) => countWords(s.body));
  let cv = 0;
  if (bodies.length >= 2) {
    const mu = mean(bodies);
    cv = mu > 0 ? Math.sqrt(mean(bodies.map((b) => (b - mu) ** 2))) / mu : 0;
  }
  const synRe = new RegExp(SYNTHESIS_MARKERS.join("|"), "i");
  const synthSections = sections.filter((s) => s.level >= 2 && synRe.test(s.body)).length;
  const orgScore = Math.max(1, Math.min(5, Math.round(ratioScore(1 - Math.min(cv, 1)) * 0.6 + ratioScore(sections.length >= 2 ? synthSections / Math.max(sections.length - 1, 1) : 0) * 0.4 + 0.4)));

  // tsq-4 : insight et analyse des gaps
  const gapRe = new RegExp(GAP_MARKERS.join("|"), "gi");
  const cmpRe = new RegExp(COMPARE_MARKERS.join("|"), "gi");
  const gapHits = (text.match(gapRe) || []).length;
  const cmpHits = (text.match(cmpRe) || []).length;
  const gapScore = Math.max(1, Math.min(5, Math.floor(gapHits / 2) + Math.floor(cmpHits / 3)));

  return [
    {
      id: "tsq-1",
      family: "TSQ",
      label: "Couverture de l'espace de recherche",
      score: ratioScore(coverage),
      signals: [
        `${topSections} thème(s) de premier niveau`,
        `portée temporelle des citations : ${yearSpan} an(s) (${years.length} années distinctes)`,
      ],
      advice:
        "Élargissez la couverture : visez ≥ 6 axes de premier niveau et une fenêtre temporelle de citations cohérente avec le domaine.",
    },
    {
      id: "tsq-2",
      family: "TSQ",
      label: "Clarté de la taxonomie et contrôle des frontières",
      score: taxoScore,
      signals: [
        `${taxoHits} marqueur(s) taxonomique(s)`,
        `profondeur de titres : ${depth}`,
      ],
      advice:
        "Rendez la taxonomie explicite (typologie, familles, critères de classement) et announcez-la dès l'introduction.",
    },
    {
      id: "tsq-3",
      family: "TSQ",
      label: "Organisation et cohérence fonctionnelle",
      score: orgScore,
      signals: [
        `dispersion des longueurs de sections (CV) : ${cv.toFixed(2)}`,
        `${synthSections} section(s) avec marqueur de synthèse`,
      ],
      advice:
        "Équilibrez les sections et clôturez chaque thème par un paragraphe de synthèse (« En synthèse… »).",
    },
    {
      id: "tsq-4",
      family: "TSQ",
      label: "Pouvoir de synthèse et analyse des gaps",
      score: gapScore,
      signals: [`${gapHits} marqueur(s) de gap/limite`, `${cmpHits} marqueur(s) comparatif(s)`],
      advice:
        "Formalisez les gaps identifiés (limites des travaux, questions ouvertes) et confrontez les approches entre elles.",
    },
  ];
}

function scoreHDQ(ctx: Ctx): DasEvalCriterionScore[] {
  const { paragraphs, sentences, text, sections } = ctx;

  // hdq-1 : alignement multi-niveaux (écho titre ↔ corps)
  let aligned = 0;
  let titled = 0;
  for (const s of sections) {
    if (s.level >= 2 && countWords(s.body) > 30 && s.title.length > 3) {
      titled += 1;
      const words = s.title
        .toLowerCase()
        .match(/[\p{L}]{4,}/gu)
        ?.filter((w) => !["introduction", "conclusion", "méthode", "méthodes", "résultats", "discussion"].includes(w)) || [];
      const body = s.body.toLowerCase();
      const hits = words.filter((w) => body.includes(w)).length;
      if (words.length === 0 || hits >= Math.max(1, Math.floor(words.length / 2))) aligned += 1;
    }
  }
  const alignRatio = titled === 0 ? 0.5 : aligned / titled;

  // hdq-2 : progression argumentative
  const connRe = new RegExp(CONNECTIVES.join("|"), "gi");
  const connHits = (text.match(connRe) || []).length;
  const solidParas = paragraphs.filter((p) => splitSentences(p).length >= 3).length;
  const progressionScore = ratioScore(paragraphs.length === 0 ? 0 : solidParas / paragraphs.length) * 0.6 +
    ratioScore(sentences.length === 0 ? 0 : connHits / sentences.length) * 0.4;

  // hdq-3 : spécificité des affirmations
  const concreteHits = (text.match(/\b\d+(\.\d+)?\s?(%|ms|s\b|GB|Mo|Ko|tokens|points|p\s*<|F1|accuracy|BLEU|ROUGE)/gi) || []).length;
  const vagueRe = new RegExp(VAGUE_MARKERS.join("|"), "gi");
  const vagueHits = (text.match(vagueRe) || []).length;
  const specificityScore = Math.max(1, Math.min(5, Math.floor(concreteHits / 3) - Math.floor(vagueHits / Math.max(sentences.length, 1) * 8) + 2));

  // hdq-4 : synthèse locale non énumérative
  const listLines = (text.match(/^\s*[-*•]\s+/gm) || []).length;
  const listRatio = ctx.words === 0 ? 0 : listLines * 8 / ctx.words;
  const proseScore = ratioScore(1 - Math.min(listRatio, 1));

  return [
    {
      id: "hdq-1",
      family: "HDQ",
      label: "Alignement des objectifs multi-niveaux",
      score: ratioScore(alignRatio),
      signals: [`${aligned}/${titled} section(s) dont le corps reprend les termes du titre`],
      advice:
        "Faites écho aux termes du titre dans le corps de chaque section — le lecteur doit retrouver la promesse du plan.",
    },
    {
      id: "hdq-2",
      family: "HDQ",
      label: "Progression argumentative des paragraphes",
      // Note entière (protocole DAS-Eval : chaque critère est noté 1–5 sans demi-point).
      score: Math.max(1, Math.min(5, Math.round(progressionScore))),
      signals: [
        `${solidParas}/${paragraphs.length} paragraphe(s) ≥ 3 phrases`,
        `${connHits} connecteur(s) logique(s) pour ${sentences.length} phrase(s)`,
      ],
      advice:
        "Structurez les paragraphes (idée → preuve → transition) et usez des connecteurs pour guider la progression.",
    },
    {
      id: "hdq-3",
      family: "HDQ",
      label: "Spécificité atomique des affirmations",
      score: specificityScore,
      signals: [
        `${concreteHits} signal concret (chiffre, métrique, unité)`,
        `${vagueHits} marqueur(s) vague(s)`,
      ],
      advice:
        "Remplacez les formules vagues par des chiffres et métriques précis (n, %, F1, gain…).",
    },
    {
      id: "hdq-4",
      family: "HDQ",
      label: "Synthèse locale et écriture non énumérative",
      score: proseScore,
      signals: [
        `${listLines} puce(s) de liste`,
        `densité listes : ${(Math.min(listRatio, 1) * 100).toFixed(0)} % des mots`,
      ],
      advice:
        "Transformez les énumérations longues en prose synthétique ; gardez les listes pour les inventaires stricts.",
    },
  ];
}

// ── Rapport global ───────────────────────────────────────────────────────────

export function evaluateSurvey(input: DasEvalInput): DasEvalReport {
  const manuscript = input.manuscript || "";
  const clean = stripCodeBlocks(manuscript);
  const lang = input.language === "auto" || !input.language ? detectLanguage(manuscript) : input.language;

  const ctx: Ctx = {
    text: manuscript,
    clean,
    sections: splitSections(manuscript),
    paragraphs: splitParagraphs(clean),
    sentences: splitSentences(clean),
    words: countWords(manuscript),
    groups: findCitationGroups(clean),
    biblio: findBibliography(manuscript),
    lang,
  };

  const byFamily = new Map<DasFamily2, DasEvalCriterionScore[]>();
  for (const c of [...scoreBSC(ctx), ...scoreMAR(ctx), ...scoreTSQ(ctx), ...scoreHDQ(ctx)]) {
    const arr = byFamily.get(c.family) || [];
    arr.push(c);
    byFamily.set(c.family, arr);
  }

  const families: DasEvalFamilyScore[] = (["BSC", "MAR", "TSQ", "HDQ"] as DasFamily2[]).map((f) => {
    const cs = byFamily.get(f) || [];
    const scores = cs.map((c) => c.score);
    const rawSubtotal = scores.reduce((a, b) => a + b, 0);
    return {
      family: f,
      score: round1(scores.length ? mean(scores) : 1),
      rawSubtotal: scores.length === 4 ? rawSubtotal : Math.round((rawSubtotal * 4) / Math.max(scores.length, 1)),
    };
  });

  const criteria = (["BSC", "MAR", "TSQ", "HDQ"] as DasFamily2[]).flatMap((f) => byFamily.get(f) || []);

  // Matériau insuffisant : dégradation honnête (aucune note généreuse par défaut).
  if (ctx.words < 40) {
    for (const c of criteria) {
      c.score = 1;
      c.signals = ["Matériau insuffisant (< 40 mots) — collectez un manuscrit complet", ...c.signals];
    }
  }

  const totalAvg = round1(mean(criteria.map((c) => c.score)));

  const verdict =
    totalAvg >= 4.5
      ? "Excellent — prêt pour une revue publication-oriented"
      : totalAvg >= 3.5
        ? "Solide — retouches ciblées recommandées"
        : totalAvg >= 2.5
          ? "Moyen — révision substantielle nécessaire"
          : totalAvg >= 1.5
            ? "Fragile — révision profonde requise"
            : "Incomplet — restructuration nécessaire";

  const stats: DasEvalStats = {
    words: ctx.words,
    sentences: ctx.sentences.length,
    sections: ctx.sections.filter((s) => s.level > 0).length,
    citationGroups: ctx.groups.groups.length,
    uniqueCitations: new Set(ctx.groups.refs).size,
    bibliographyEntries: ctx.biblio.entries,
    figuresTables: ctx.sections.filter((s) => /\|\s*.*\|/.test(s.body)).length,
    paragraphs: ctx.paragraphs.length,
  };

  return {
    families,
    criteria,
    totalAvg,
    verdict,
    stats,
    language: lang,
    evaluatedAt: new Date().toISOString(),
  };
}

type DasFamily2 = DasEvalFamily;

/** Export markdown du rapport (copie presse-papiers / téléchargement). */
export function reportToMarkdown(report: DasEvalReport): string {
  const lines: string[] = [
    "# Audit Survey — grille DAS-Eval (déterministe)",
    "",
    `**Verdict : ${report.verdict}** · Total ${report.totalAvg.toFixed(2)}/5 · Langue ${report.language.toUpperCase()}`,
    "",
    `Statistiques : ${report.stats.words} mots · ${report.stats.sections} sections · ${report.stats.citationGroups} groupes de citations · ${report.stats.uniqueCitations} références uniques · ${report.stats.bibliographyEntries} entrées bibliographiques`,
    "",
  ];
  for (const fam of report.families) {
    lines.push(`## ${DAS_EVAL_FAMILY_META[fam.family].label} — ${fam.score.toFixed(1)}/5 (sous-total ${fam.rawSubtotal}/20)`);
    lines.push("");
    for (const c of report.criteria.filter((c) => c.family === fam.family)) {
      lines.push(`### ${c.label} — ${c.score}/5`);
      for (const s of c.signals) lines.push(`- ${s}`);
      lines.push(`- **Conseil :** ${c.advice}`);
      lines.push("");
    }
  }
  lines.push("---");
  lines.push("Grille inspirée de DAS-Eval (Xu et al., arXiv 2608.18034) — évaluation heuristique locale déterministe, sans appel IA.");
  return lines.join("\n");
}
