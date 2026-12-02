import { describe, expect, it } from "vitest";

import { countWords, evaluateSurvey, reportToMarkdown, splitSections } from "./engine";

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
