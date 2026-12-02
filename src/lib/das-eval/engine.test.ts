import { describe, expect, it } from "vitest";

import { countWords, evaluateSurvey, reportToMarkdown, splitSections } from "./engine";
import { DAS_EVAL_FAMILY_META } from "./types";

const SURVEY_SOLIDE = `# Revue de littérature : mécanismes de mémoire pour agents LLM

## Résumé

Cette revue couvre les approches de mémoire externe pour les agents conversationnels
long-horizon. Nous proposons une taxonomie en trois familles et analysons les lacunes.

## Introduction

La croissance des agents LLM pose le problème de la persistance du contexte. Les travaux
montrent que la fenêtre d'attention seule ne suffit pas (Smith, 2022; Chen, 2023).
Plusieurs approches existent et nous les classons en trois familles.

## 1. Mémoire paramétrique

Les méthodes paramétriques intègrent la mémoire dans les poids du modèle. Chen et al.
démontrent une amélioration de 12 % sur les tâches longues (Chen, 2023). En synthèse,
ces approches sont efficaces mais coûteuses.

## 2. Mémoire vectorielle externe

Les banques vectorielles fournissent un accès à la mémoire par similarité. Les
résultats indiquent un gain de F1 de 8,4 points (Smith, 2022; Durand, 2024).
Cependant, la latence reste un défi. La figure 1 montre l'arbitrage.

Tableau 1 : comparaison des trois familles

| Famille | Latence | Précision |
|---|---|---|
| Paramétrique | 12 ms | 0,86 |
| Vectorielle | 45 ms | 0,91 |

## 3. Mémoire hybride

Les approches hybrides combinent les deux registres et surpassent les baselines
(Durand, 2024). Alors que la mémoire vectorielle souffre de bruit, la variante
hybride réduit l'erreur de 23 %.

## Discussion

Comparé aux travaux antérieurs, le champ converge vers l'hybridation. La principale
limite est l'absence de benchmark unifié, une lacune ouverte. Les perspectives
incluent la mémoire causale.

## Conclusion

Cette revue a proposé une taxonomie de trois familles de mécanismes de mémoire.
Les gaps identifiés appellent des benchmarks unifiés.

## Références

Smith, 2022 — Memory for Agents
Chen, 2023 — Parametric Memory Survey
Durand, 2024 — Hybrid Memory Systems
`;

const TEXTE_FAIBLE = `Mémoire

Beaucoup de travaux existent. C'est très intéressant. Il y a plusieurs méthodes.
Généralement ça marche bien.`;

describe("splitSections / countWords", () => {
  it("découpe les sections markdown", () => {
    const sections = splitSections(SURVEY_SOLIDE);
    expect(sections.length).toBeGreaterThanOrEqual(7);
    expect(sections[0].title).toContain("Revue de littérature");
  });

  it("compte les mots", () => {
    expect(countWords("trois mots ici")).toBe(3);
    expect(countWords("```code blocks ignored```")).toBe(0);
  });
});

describe("evaluateSurvey", () => {
  it("déterministe : deux évaluations identiques", () => {
    const a = evaluateSurvey({ manuscript: SURVEY_SOLIDE });
    const b = evaluateSurvey({ manuscript: SURVEY_SOLIDE });
    expect(a.totalAvg).toBe(b.totalAvg);
    expect(a.criteria.map((c) => c.score)).toEqual(b.criteria.map((c) => c.score));
  });

  it("16 critères sur 4 familles avec sous-totaux 4–20", () => {
    const r = evaluateSurvey({ manuscript: SURVEY_SOLIDE });
    expect(r.criteria.length).toBe(16);
    expect(r.families.length).toBe(4);
    for (const f of r.families) {
      expect(f.rawSubtotal).toBeGreaterThanOrEqual(4);
      expect(f.rawSubtotal).toBeLessThanOrEqual(20);
    }
    expect(r.families.map((f) => f.family)).toEqual(["BSC", "MAR", "TSQ", "HDQ"]);
  });

  it("totalAvg = moyenne des 16 critères", () => {
    const r = evaluateSurvey({ manuscript: SURVEY_SOLIDE });
    const m = r.criteria.reduce((a, c) => a + c.score, 0) / 16;
    expect(r.totalAvg).toBeCloseTo(m, 1);
  });

  it("le survey structuré dépasse le texte faible", () => {
    const bon = evaluateSurvey({ manuscript: SURVEY_SOLIDE });
    const mauvais = evaluateSurvey({ manuscript: TEXTE_FAIBLE });
    expect(bon.totalAvg).toBeGreaterThan(mauvais.totalAvg);
    expect(mauvais.totalAvg).toBeLessThan(3);
  });

  it("texte vide → rapport complet dégradé sans crash", () => {
    const r = evaluateSurvey({ manuscript: "" });
    expect(r.criteria.length).toBe(16);
    expect(r.totalAvg).toBeLessThanOrEqual(5);
    expect(r.verdict).toContain("Incomplet");
  });

  it("détection de langue", () => {
    expect(evaluateSurvey({ manuscript: SURVEY_SOLIDE }).language).toBe("fr");
    const en = evaluateSurvey({
      manuscript: "# Survey\n\n## Introduction\n\nThe models are based on memory and the methods show that performance improves for the tasks.",
    });
    expect(en.language).toBe("en");
  });

  it("citations numériques et bibliographie reconnues", () => {
    const md = `# Survey\n\n## Introduction\n\nLes résultats montrent un gain de 15 % sur les tâches de référence évaluées [1]. La méthode proposée surpasse les baselines établies par les travaux antérieurs [2]. Plusieurs approches concurrentes ont été comparées lors de ces évaluations.\n\n## Conclusion\n\nConclusion.\n\n## Références\n\n[1] Paper One\n[2] Paper Two\n`;
    const r = evaluateSurvey({ manuscript: md });
    const bsc1 = r.criteria.find((c) => c.id === "bsc-1");
    const bsc2 = r.criteria.find((c) => c.id === "bsc-2");
    expect(r.stats.citationGroups).toBeGreaterThanOrEqual(2);
    expect(bsc1?.score).toBeGreaterThanOrEqual(3);
    expect(bsc2?.score).toBe(5); // 0 orpheline
  });

  it("citation orpheline pénalise la fidélité", () => {
    const md = `# Survey\n\n## Introduction\n\nLes travaux montrent un effet [9].\n\n## Références\n\n[1] Paper One\n`;
    const r = evaluateSurvey({ manuscript: md });
    const bsc2 = r.criteria.find((c) => c.id === "bsc-2");
    expect(bsc2?.score).toBeLessThan(5);
  });

  it("composants de survey détectés pour MAR-4", () => {
    const r = evaluateSurvey({ manuscript: SURVEY_SOLIDE });
    const mar4 = r.criteria.find((c) => c.id === "mar-4");
    expect(mar4?.score).toBeGreaterThanOrEqual(4);
  });

  it("rapport markdown exportable", () => {
    const md = reportToMarkdown(evaluateSurvey({ manuscript: SURVEY_SOLIDE }));
    expect(md).toContain("Audit Survey");
    expect(md).toContain("BSC");
    expect(md).toContain("DAS-Eval");
  });
});

describe("parsing des citations", () => {
  it("citations auteur-année résolues dans la bibliographie", () => {
    const md = `# Survey\n\n## Introduction\n\nLes travaux montrent un effet notable (Dupont, 2020; Martin, 2021). Les méthodes améliorent les résultats (Bernard, 2019). Le champ reste pourtant fragmenté entre communautés disjointes, et les revues existantes couvrent rarement l'ensemble du paysage des approches proposées.\n\n## Références\n\nDupont, 2020 — Étude A\nMartin, 2021 — Étude B\nBernard, 2019 — Étude C\n`;
    const r = evaluateSurvey({ manuscript: md });
    expect(r.stats.citationGroups).toBe(2);
    expect(r.stats.uniqueCitations).toBe(3);
    expect(r.criteria.find((c) => c.id === "bsc-2")?.score).toBe(5);
    expect(r.criteria.find((c) => c.id === "bsc-3")?.score).toBe(3);
  });

  it("citations LaTeX \\cite résolues", () => {
    const md = `# Survey\n\n## Introduction\n\nLes résultats montrent un effet \\cite{alpha} et les méthodes s'améliorent nettement \\cite{beta,gamma}. Le paysage reste fragmenté et les comparaisons directes demeurent rares dans la littérature récente sur le sujet.\n\n## Références\n\nalpha — Étude Alpha\nbeta — Étude Beta\ngamma — Étude Gamma\n`;
    const r = evaluateSurvey({ manuscript: md });
    expect(r.stats.uniqueCitations).toBe(3);
    expect(r.criteria.find((c) => c.id === "bsc-2")?.score).toBe(5);
  });

  it("plage [1-4] développée en multi-références", () => {
    const md = `# Survey\n\n## Introduction\n\nLes résultats montrent un effet mesurable [1-4] sur les tâches évaluées. Les écarts observés entre études persistent malgré des protocoles voisins.\n\n## Références\n\nPremier article sur la mémoire\nDeuxième article sur les banques\nTroisième article sur les hybrides\nQuatrième article sur les benchmarks\nCinquième article sur les agents\n`;
    const r = evaluateSurvey({ manuscript: md });
    expect(r.stats.citationGroups).toBe(1);
    expect(r.stats.uniqueCitations).toBe(4);
    expect(r.criteria.find((c) => c.id === "bsc-2")?.score).toBe(5);
    expect(r.criteria.find((c) => c.id === "bsc-3")?.score).toBe(5);
  });

  it("parenthèses non-citation exclues (voir, cf)", () => {
    const md = `# Survey\n\n## Introduction\n\nLes travaux existent en grand nombre (voir tableau 2020) et les méthodes se divisent (cf. section précédente) selon les cas observés.\n\n## Conclusion\n\nConclusion.\n`;
    const r = evaluateSurvey({ manuscript: md });
    expect(r.stats.citationGroups).toBe(0);
  });
});

describe("mar — artefacts et mise en forme", () => {
  it("styles de citation mélangés pénalisent mar-1", () => {
    const md = `# Survey\n\n## Introduction\n\nLes travaux montrent un effet [1]. Les méthodes s'améliorent nettement (Dupont, 2020). Les campagnes d'évaluation récentes confirment cette dynamique. Les pratiques de publication évoluent rapidement entre les communautés de recherche.\n\n## Références\n\nPaper One — mémoire attentive\nDupont, 2020 — Étude A\n`;
    const r = evaluateSurvey({ manuscript: md });
    const mar1 = r.criteria.find((c) => c.id === "mar-1");
    expect(mar1?.score).toBe(2);
    expect(mar1?.signals[1]).toContain("styles mélangés");
  });

  it("figure intégrée (légende + mention) vs figure orpheline", () => {
    const md = `# Survey\n\n## Introduction\n\nLa figure 1 montre la comparaison des approches sur les jeux de données retenus. Les résultats indiquent un écart net entre les familles de méthodes.\n\n## Analyse\n\nLa figure 1 illustre l'arbitrage, tandis que la figure 2 reste anonyme dans les annexes du dépôt.\n\nFigure 1 : comparaison des approches\n\n## Conclusion\n\nConclusion.\n`;
    const r = evaluateSurvey({ manuscript: md });
    const mar2 = r.criteria.find((c) => c.id === "mar-2");
    expect(mar2?.signals[1]).toContain("1/2");
    expect(mar2?.score).toBe(3);
  });

  it("sauts de hiérarchie de titres pénalisent mar-3", () => {
    const md = `# Survey\n\n## Niveau deux correct\n\nContenu suffisant pour la section engagée avec ses développements descriptifs complets.\n\n#### Saut direct au niveau quatre\n\nEncore du contenu utile ici pour illustrer la progression du document entier.\n\n###### Saut au niveau six profond\n\nContenu final de la série avec les remarques de clôture attendues.\n`;
    const r = evaluateSurvey({ manuscript: md });
    const mar3 = r.criteria.find((c) => c.id === "mar-3");
    expect(mar3?.score).toBe(3);
    expect(mar3?.signals[1]).toContain("2 saut(s)");
  });
});

describe("bsc-4 — entropie de la distribution", () => {
  it("distribution uniforme des références → note maximale", () => {
    const md = `# Survey\n\n## Introduction\n\nLes résultats montrent un effet [1]. Les méthodes s'améliorent nettement [2]. Les approches surpassent les baselines [3]. Les gains augmentent dans l'ensemble [4].\n\n## Références\n\nArticle un — mémoire et attention\nArticle deux — banques vectorielles\nArticle trois — systèmes hybrides\nArticle quatre — benchmarks longs\n`;
    const r = evaluateSurvey({ manuscript: md });
    expect(r.criteria.find((c) => c.id === "bsc-4")?.score).toBe(5);
  });

  it("distribution dominée par une référence → pénalisée", () => {
    const md = `# Survey\n\n## Introduction\n\nLes résultats montrent [1]. Les méthodes s'améliorent [1]. Les approches surpassent [1]. Les gains augmentent [1]. Les travaux démontrent [1]. Les données révèlent [1]. Les études prouvent [1]. Les modèles obtiennent [1]. Les performances atteignent [1]. Les benchmarks suggèrent [2].\n\n## Références\n\nArticle un — mémoire et attention\nArticle deux — banques vectorielles\n`;
    const r = evaluateSurvey({ manuscript: md });
    expect(r.criteria.find((c) => c.id === "bsc-4")?.score).toBe(2);
  });

  it("aucune citation → note honnête basse (pas de 5 généreux)", () => {
    const md = `# Survey\n\n## Introduction\n\nBeaucoup de travaux existent sur le sujet et les méthodes se diversifient fortement selon les contextes d'usage observés par les équipes. Les corpus s'étendent, les modèles grandissent et les évaluations se multiplient dans la littérature récente, et les comparaisons restent rares.\n`;
    const r = evaluateSurvey({ manuscript: md });
    expect(r.stats.words).toBeGreaterThanOrEqual(40);
    expect(r.criteria.find((c) => c.id === "bsc-4")?.score).toBe(1);
  });
});

describe("tsq — taxonomie et gaps", () => {
  it("marqueurs taxonomiques + profondeur de titres → tsq-2", () => {
    const md = `# Survey\n\n## Introduction\n\nNous proposons une taxonomie : nous classons les approches en familles et catégories. Les classes se déclinent en une typologie fine et stable.\n\n### Sous-famille des méthodes légères\n\nLes méthodes légères réduisent les coûts d'entraînement sans dégrader la qualité sur les jeux retenus.\n\n### Sous-famille des méthodes lourdes\n\nLes méthodes lourdes améliorent la qualité mais exigent des ressources conséquentes sur les mêmes jeux.\n\n## Conclusion\n\nConclusion.\n`;
    const r = evaluateSurvey({ manuscript: md });
    expect(r.criteria.find((c) => c.id === "tsq-2")?.score).toBeGreaterThanOrEqual(3);
  });

  it("marqueurs de gaps et comparatifs → tsq-4", () => {
    const md = `# Survey\n\n## Discussion\n\nLa première lacune concerne l'absence de benchmark unifié, une limite persistante des travaux récents. Les perspectives incluent un défi majeur : le gap entre théorie et pratique reste entier. Tandis que les méthodes légères économisent leurs ressources, en revanche les lourdes excellent, par rapport à ces baselines établies.\n\n## Conclusion\n\nConclusion.\n`;
    const r = evaluateSurvey({ manuscript: md });
    expect(r.criteria.find((c) => c.id === "tsq-4")?.score).toBe(3);
  });
});

describe("hdq — rédaction hiérarchique", () => {
  it("écho titre-corps : sections alignées et non alignées", () => {
    const md = `# Survey\n\n## Mémoire vectorielle externe\n\nLa mémoire vectorielle permet un accès par similarité. Les banques vectorielles stockent les représentations. Cette mémoire externe réduit la latence. En synthèse, la mémoire vectorielle offre un compromis solide pour les agents qui mobilisent une mémoire externe persistante sur de longues sessions de travail intensif.\n\n## Approches hybrides combinées\n\nLes systèmes assemblent les registres et dépassent les méthodes établies dans plusieurs contextes d'usage observés par la communauté. Toutefois les gains restent variables selon les jeux de données et la qualité des représentations mobilisées pendant l'entraînement des modèles.\n`;
    const r = evaluateSurvey({ manuscript: md });
    const hdq1 = r.criteria.find((c) => c.id === "hdq-1");
    expect(hdq1?.signals[0]).toContain("1/2");
    expect(hdq1?.score).toBe(3);
  });

  it("connecteurs et paragraphes structurés → hdq-2 élevé", () => {
    const md = `# Survey\n\n## Introduction\n\nD'abord, les agents conversationnels posent le problème de la persistance du contexte sur de longues sessions. En effet, les modèles peinent à conserver l'historique complet dans leur fenêtre d'attention. Cependant, plusieurs familles de solutions ont émergé récemment dans la littérature. Ainsi, la mémoire externe s'impose comme réponse dominante. Par conséquent, nous comparons ces solutions dans la suite de cette revue.\n\n## Conclusion\n\nConclusion.\n`;
    const r = evaluateSurvey({ manuscript: md });
    expect(r.criteria.find((c) => c.id === "hdq-2")?.score).toBeGreaterThanOrEqual(3.5);
  });

  it("spécificité : chiffres concrets vs marqueurs vagues", () => {
    const concret = `# Survey\n\n## Introduction\n\nLes méthodes atteignent 12 % de gain sur les tâches longues. La latence tombe à 45 ms et la précision reste stable sur les jeux retenus. Les travaux démontrent un effet durable sur trois jeux de données évaluées. Les embeddings occupent 4 GB de mémoire et le débit double sur les mêmes tests.\n`;
    const vague = `# Survey\n\n## Introduction\n\nBeaucoup de travaux montrent des gains importants. Généralement les résultats sont significatifs. Plusieurs méthodes sont notables. Nombreux modèles proposent divers raffinements. Certaines études célèbrent des avancées remarquables dans divers domaines connexes. Souvent ces promesses dépassent les preuves disponibles aujourd'hui dans la littérature.\n`;
    const rc = evaluateSurvey({ manuscript: concret });
    const rv = evaluateSurvey({ manuscript: vague });
    const c3 = rc.criteria.find((c) => c.id === "hdq-3");
    const v3 = rv.criteria.find((c) => c.id === "hdq-3");
    expect(c3?.score).toBe(3);
    expect(v3?.score).toBe(1);
    expect(c3!.score).toBeGreaterThan(v3!.score);
  });

  it("densité de listes pénalise hdq-4, la prose est favorisée", () => {
    const bullets = Array.from({ length: 14 }, (_, i) => `- point de synthèse numéro ${i + 1} sur les méthodes comparées`).join("\n");
    const md = `# Survey\n\n## Introduction\n\n${bullets}\n`;
    const r = evaluateSurvey({ manuscript: md });
    expect(r.criteria.find((c) => c.id === "hdq-4")?.score).toBe(1);
    expect(evaluateSurvey({ manuscript: SURVEY_SOLIDE }).criteria.find((c) => c.id === "hdq-4")?.score).toBe(5);
  });
});

describe("dégradation, langue et intégrité du rapport", () => {
  it("moins de 40 mots : 16 critères à 1, signaux de dégradation, verdict Incomplet", () => {
    const r = evaluateSurvey({ manuscript: "Trop court pour être audité sérieusement." });
    expect(r.stats.words).toBeLessThan(40);
    expect(r.criteria.every((c) => c.score === 1)).toBe(true);
    expect(r.criteria.every((c) => c.signals[0].startsWith("Matériau insuffisant"))).toBe(true);
    expect(r.totalAvg).toBe(1);
    expect(r.verdict).toBe("Incomplet — restructuration nécessaire");
  });

  it("frontière : 46 mots échappent à la dégradation", () => {
    const md = "Les agents conversationnels utilisent des mémoires externes pour persister le contexte sur de longues sessions de dialogue. Les résultats montrent des gains mesurables sur les tâches évaluées et les méthodes progressent. Les approches hybrides dépassent les baselines établies. La synthèse proposée classe les systèmes en familles.";
    const r = evaluateSurvey({ manuscript: md });
    expect(r.stats.words).toBe(46);
    expect(r.criteria.some((c) => c.score > 1)).toBe(true);
  });

  it("override de langue forcé", () => {
    expect(evaluateSurvey({ manuscript: SURVEY_SOLIDE, language: "en" }).language).toBe("en");
    expect(evaluateSurvey({ manuscript: SURVEY_SOLIDE, language: "fr" }).language).toBe("fr");
  });

  it("statistiques cohérentes sur le survey de référence", () => {
    const r = evaluateSurvey({ manuscript: SURVEY_SOLIDE });
    expect(r.stats.sections).toBe(9);
    expect(r.stats.bibliographyEntries).toBe(3);
    expect(r.stats.citationGroups).toBe(4);
    expect(r.stats.uniqueCitations).toBe(3);
    expect(r.language).toBe("fr");
    expect(r.evaluatedAt).toBeTruthy();
  });

  it("16 identifiants uniques ordonnés par famille", () => {
    const r = evaluateSurvey({ manuscript: SURVEY_SOLIDE });
    expect(r.criteria.map((c) => c.id)).toEqual([
      "bsc-1", "bsc-2", "bsc-3", "bsc-4",
      "mar-1", "mar-2", "mar-3", "mar-4",
      "tsq-1", "tsq-2", "tsq-3", "tsq-4",
      "hdq-1", "hdq-2", "hdq-3", "hdq-4",
    ]);
    expect(new Set(r.criteria.map((c) => c.id)).size).toBe(16);
  });

  it("métadonnées des familles conformes au protocole", () => {
    expect(Object.keys(DAS_EVAL_FAMILY_META)).toEqual(["BSC", "MAR", "TSQ", "HDQ"]);
    expect(DAS_EVAL_FAMILY_META.BSC.label).toContain("BSC");
    expect(DAS_EVAL_FAMILY_META.MAR.label).toContain("MAR");
    expect(DAS_EVAL_FAMILY_META.TSQ.label).toContain("TSQ");
    expect(DAS_EVAL_FAMILY_META.HDQ.label).toContain("HDQ");
    expect(DAS_EVAL_FAMILY_META.HDQ.description).toContain("Hierarchical");
  });

  it("rapport markdown : structure complète exportable", () => {
    const r = evaluateSurvey({ manuscript: SURVEY_SOLIDE });
    const md = reportToMarkdown(r);
    expect(md).toContain("# Audit Survey — grille DAS-Eval (déterministe)");
    expect(md).toContain(`**Verdict : ${r.verdict}**`);
    expect(md).toContain(`Total ${r.totalAvg.toFixed(2)}/5`);
    for (const f of r.families) {
      expect(md).toContain(`(sous-total ${f.rawSubtotal}/20)`);
    }
    expect(md).toContain("**Conseil :**");
    expect(md).toContain("arXiv 2608.18034");
    expect(md).toContain(DAS_EVAL_FAMILY_META.BSC.label);
  });
});
