// ═══════════════════════════════════════════════════════════════
// Flashcards Scholarcy — Articles de démonstration (FR & EN)
// Port des échantillons scholarcy servant au test 1-clic du module.
// ═══════════════════════════════════════════════════════════════

import type { ScholarcyFlashcard } from './types';

export interface ScholarcySamplePaper {
  id: string;
  label: string;
  discipline: string;
  language: 'fr' | 'en';
  folder: string;
  text: string;
}

export const SCHOLARCY_SAMPLE_PAPERS: ScholarcySamplePaper[] = [
  {
    id: 'paper-fr-stylometry',
    label: 'Stylométrie & Réécriture Adaptative LLM (FR)',
    discipline: 'TAL / IA',
    language: 'fr',
    folder: 'IA & Stylométrie',
    text: `# Détection stylométrique et réécriture adaptative des textes générés par grands modèles de langage
Auteurs : C. Benali, L. Marchand, N. Khelifi (2025)

## Résumé
Les grands modèles de langage (LLM) produisent aujourd'hui des textes fluides dont la détection fiable demeure un défi scientifique majeur. Cette étude propose un cadre hybride combinant l'entropie de compression LZW (ZipPy), l'analyse de la burstiness syntaxique et l'empreinte par fenêtrage Winnowing (k=5, w=4). Sur un corpus équilibré de n = 1 240 articles académiques et journalistiques francophones, notre méthode atteint un score F1 de 91,4 % (AUC = 0,95, p < 0,001), tout en mesurant l'impact réel de la réécriture déterministe sur la fidélité sémantique.

## Introduction
L'adoption rapide des systèmes génératifs dans l'édition scientifique et l'enseignement supérieur soulève des questions méthodologiques sur l'originalité rédactionnelle (Mitchell et al., 2023). Les approches fondées uniquement sur la perplexité neuronale s'appuient sur les travaux pionniers de Gehrmann et al. (2019), mais montrent une fragilité notable face aux textes francophones ou aux réécritures légères. Notre principale contribution consiste à coupler des descripteurs statistiques transparents (MATTR, coefficient de variation phrastique CV et compression LZW) avec une mesure de préservation sémantique par cosinus TF-IDF.

## Méthodologie
Nous avons constitué un jeu de données de n = 1 240 documents répartis équitablement entre rédactions humaines vérifiées (620 textes) et générations issues de quatre architectures Transformer \\cite{vaswani2017attention}. Chaque document a été nettoyé des caractères Unicode invisibles (U+200B, U+2060) puis analysé selon cinq dimensions : densité de marqueurs discursifs, burstiness phrastique, entropie LZW, recouvrement des 5-grammes et fidélité cosinus. Contrairement à Mitchell et al. (2023) qui nécessitent plusieurs dizaines d'appels neuronaux coûteux par paragraphe, notre protocole s'exécute localement en moins de 15 ms par document.

## Résultats
Les expériences démontrent que la combinaison des descripteurs de rythme (CV) et d'entropie LZW surpasse significativement chaque indicateur pris isolément (p < 0,001). Ces résultats confirment les observations de Gehrmann et al. (2019) concernant l'uniformité statistique des distributions lexicales générées, tout en étendant le constat au français académique.

Tableau 1 : Comparaison des performances de classification sur le corpus francophone (n = 1 240).
| Méthode | Précision | Rappel | Score F1 | Temps moyen |
| --- | --- | --- | --- | --- |
| Perplexité seule | 81,2 % | 78,5 % | 79,8 % | 420 ms |
| Détecteur neuronal (Mitchell et al., 2023) | 86,4 % | 84,1 % | 85,2 % | 1 850 ms |
| Cadre hybride Stylométrie + LZW (Proposé) | 92,1 % | 90,7 % | 91,4 % | 12 ms |

Figure 1 : Distribution comparée du coefficient de variation phrastique (CV) entre rédactions humaines (moyenne 0,58) et brouillons générés (moyenne 0,21).

En outre, l'application d'une réécriture déterministe sans expansion (parité 1:1) brise 72,6 % des empreintes Winnowing tout en maintenant une fidélité sémantique TF-IDF de 78,4 %. Le code source complet et le jeu de tests reproductible sont publiés sous licence libre.

## Limites et travaux futurs
Malgré ces performances encourageantes, notre étude présente plusieurs limites. Premièrement, le corpus se concentre sur des textes de longueur moyenne (150 à 1 500 mots) et les performances sur des résumés très courts (< 60 mots) restent limitées. Deuxièmement, l'analyse porte exclusivement sur le français et l'anglais ; l'extension aux langues morphologiquement plus riches comme l'arabe ou l'allemand nécessitera un étalonnage spécifique dans de futurs travaux.

## Références
1. Mitchell, E., Lee, Y., Khazatsky, A., Manning, C. D., & Finn, C. (2023). DetectGPT: Zero-Shot Machine-Generated Text Detection using Probability Curvature. ICML 2023. arXiv:2301.11305.
2. Gehrmann, S., Strobelt, H., & Rush, A. M. (2019). GLTR: Statistical Detection and Visualization of Generated Text. Proceedings of ACL 2019. doi:10.18653/v1/P19-3019.
3. Vaswani, A., Shazeer, N., Parmar, N., Uszkoreit, J., Jones, L., Gomez, A. N., Kaiser, L., & Polosukhin, I. (2017). Attention Is All You Need. NeurIPS 2017. arXiv:1706.03762.`,
  },
  {
    id: 'paper-en-clinical-rag',
    label: 'Clinical RAG Evidence Synthesis (EN)',
    discipline: 'Biomedical AI',
    language: 'en',
    folder: 'IA & Santé',
    text: `# Evaluating Retrieval-Augmented Generation for Evidence-Based Clinical Synthesis
Authors: H. Patel, M. Lindholm, S. Okafor (2025)

## Abstract
Large Language Models (LLMs) frequently hallucinate clinical citations when summarizing biomedical literature. In this work, we evaluate a Retrieval-Augmented Generation (RAG) architecture grounded in peer-reviewed guidelines across n = 480 clinical evidence questions. Our proposed verification pipeline reduces unsupported claims by 64.2% (p < 0.001) and achieves 89.6% citation accuracy compared with standard zero-shot prompting.

## Introduction
Clinicians face an exponential volume of biomedical publications, making rapid evidence appraisal essential for patient care (Lewis et al., 2020). Previous evaluations by Singhal et al. (2023) showed promising medical reasoning from foundation models, yet ungrounded synthesis still poses severe safety risks. This study contributes an open-source sentence-level claim verification benchmark designed specifically for clinical literature reviews.

## Methods
We recruited 12 board-certified physicians to evaluate outputs generated across n = 480 evidence-synthesis queries spanning cardiology, oncology, and primary care. Building upon the dense passage retrieval framework of Lewis et al. (2020), we paired hybrid BM25 + semantic vector retrieval with strict inline citation binding. Unlike Singhal et al. (2023), who relied primarily on multiple-choice medical exams, our protocol audits free-text narrative synthesis against full PubMed abstracts. All evaluation scripts and anonymized rubrics are publicly archived for reproducibility.

## Results
Grounded RAG synthesis substantially outperformed baseline zero-shot generation across every clinical safety metric. Specifically, factual faithfulness rose from 71.4% to 93.8% (p < 0.001), while fabricated references dropped from 28.5% to 2.1%. These findings corroborate prior observations by Lewis et al. (2020) on knowledge-intensive tasks, while contradicting earlier claims that larger parameter counts alone eliminate citation hallucinations.

Table 1: Physician evaluation of clinical evidence synthesis pipelines (n = 480 queries).
| Pipeline | Faithfulness | Citation Accuracy | Unsupported Claims | Latency |
| --- | --- | --- | --- | --- |
| Zero-Shot LLM Baseline | 71.4% | 61.0% | 28.5% | 2.1 s |
| Dense RAG Only | 87.2% | 83.4% | 11.4% | 3.4 s |
| Verified Hybrid RAG (Ours) | 93.8% | 89.6% | 2.1% | 3.9 s |

Figure 1: Error breakdown by medical specialty showing highest hallucination reduction in oncology guidelines.

## Limitations
Several limitations warrant caution before clinical deployment. First, our study focused exclusively on English-language PubMed guidelines and did not test multilingual patient leaflets. Second, retrieval latency increases by 85% compared to zero-shot generation, which may constrain point-of-care adoption in low-bandwidth clinics. Future work should investigate lightweight distillation and real-time guideline version tracking.

## References
1. Lewis, P., Perez, E., Piktus, A., Petroni, F., Karpukhin, V., Goyal, N., & Kiela, D. (2020). Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks. NeurIPS 2020. arXiv:2005.11401.
2. Singhal, K., Azizi, S., Tu, T., Mahdavi, S. S., Wei, J., Chung, H. W., & Natarajan, V. (2023). Large language models encode clinical knowledge. Nature, 620, 172-180. doi:10.1038/s41586-023-06291-2.`,
  },
  {
    id: 'paper-fr-edtech-writing',
    label: 'Assistants IA & Autonomie Rédactionnelle (FR)',
    discipline: 'Sciences de l’Éducation',
    language: 'fr',
    folder: 'Pédagogie & Rédaction',
    text: `# Impact des assistants rédactionnels IA sur l'autonomie argumentative des étudiants universitaires
Auteurs : S. Haddad, R. Tremblay (2024)

## Résumé
L'intégration d'outils d'aide à la rédaction dans les cursus universitaires transforme les pratiques d'écriture critique. Cette étude longitudinale menée sur n = 312 étudiants de licence et master compare un groupe utilisant une génération directe sans guidage à un groupe utilisant des fiches analytiques structurées (flashcards) et une révision stylistique transparente. Les résultats indiquent une progression de +24,5 % de la cohérence argumentative (p < 0,01) dans le groupe guidé par fiches critiques.

## Introduction
Depuis 2023, les universités débattent de l'effet des assistants génératifs sur la maîtrise de la synthèse critique (Kasneci et al., 2023). Plusieurs enquêtes qualitatives prolongent les hypothèses de Flower et Hayes (1981) sur la charge cognitive de la planification rédactionnelle. Notre contribution consiste à mesurer empiriquement l'effet d'un échafaudage par fiches structurées (concepts clés, limites, analyse comparative) avant toute phase de rédaction.

## Méthodologie
Un protocole quasi-expérimental sur deux semestres a mobilisé n = 312 participants répartis en trois cohortes : groupe témoin sans outil (n = 104), groupe génération libre (n = 104) et groupe fiches analytiques + révision transparente (n = 104). Les essais finaux ont été évalués en double aveugle sur une grille validée (clarté de la thèse, étayage bibliographique, esprit critique et originalité vocale).

## Résultats
Le groupe « fiches analytiques + révision transparente » obtient le meilleur score moyen (15,8/20 contre 12,7/20 pour le groupe génération libre, p < 0,01). Contrairement aux craintes formulées par Kasneci et al. (2023) concernant une homogénéisation systématique des copies, l'utilisation préalable d'une matrice comparative renforce l'esprit critique et la précision des citations (+31 % de références correctement contextualisées). Toutefois, les étudiants du groupe génération libre présentent une baisse de 18 % de la diversité lexicale.

Tableau 1 : Scores moyens en double aveugle selon le dispositif pédagogique (n = 312).
| Cohorte | Cohérence (/20) | Précision citations | Diversité lexicale |
| --- | --- | --- | --- |
| Témoin (sans outil) | 13,4 | 64 % | 74 % |
| Génération IA libre | 12,7 | 58 % | 61 % |
| Fiches critiques + Révision | 15,8 | 89 % | 82 % |

## Limites
Cette recherche comporte deux limites principales : l'échantillon provient de deux établissements francophones en sciences humaines, ce qui restreint la généralisation aux filières expérimentales, et l'effet de nouveauté technologique n'a pas pu être isolé au-delà de huit mois. Des études multi-sites sur plusieurs années seront nécessaires.

## Références
1. Kasneci, E., Sessler, K., Küchemann, S., Bannert, M., Dementieva, D., Fischer, F., & Kasneci, G. (2023). ChatGPT for good? On opportunities and challenges of large language models for education. Learning and Individual Differences, 103. doi:10.1016/j.lindif.2023.102274.
2. Flower, L., & Hayes, J. R. (1981). A Cognitive Process Theory of Writing. College Composition and Communication, 32(4), 365-387.`,
  },
];

/** Options par défaut du module (identiques à la source). */
export const SCHOLARCY_DEFAULT_OPTIONS = {
  readingStyle: 'undergrad' as const,
  highlightCount: 5,
  focusTopics: [] as string[],
  thirdPerson: true,
  extractTablesAndFigures: true,
};

/** Type de carte inutilisée ici mais documenté pour cohérence des imports. */
export type ScholarcyCardRef = Pick<ScholarcyFlashcard, 'id' | 'title'>;
