// ═══════════════════════════════════════════════════════════════
// MaThèse — Registre des lignes directrices de rapport EQUATOR
// Référentiel rédigé à l'origine pour MaThèse, d'après les registres
// publics EQUATOR (https://www.equator-network.org) et les pratiques
// de recherche reproductible ; structuré d'après les patterns de
// Scientific Agent Skills (Kassis et al., arXiv:2609.00065).
//
// Note d'ingénierie : les URL pointent vers la page officielle du
// référentiel lorsque celle-ci est stable et vérifiable ; en cas de
// doute sur un lien exact, la racine EQUATOR (fiable) est utilisée
// plutôt qu'un lien reconstruit. Les lignes directrices restent des
// références nommées (listes de contrôle externes), jamais des
// implémentations internes.
// ═══════════════════════════════════════════════════════════════

/**
 * Design d'étude sélectionnable dans l'onglet EQUATOR.
 * Le mapping design -> lignes directrices est direct (via
 * `EquatorGuideline.designs`) : aucune note, aucun score.
 */
export interface StudyDesign {
  id: string;
  label: string;
}

export interface EquatorGuideline {
  id: string;
  acronym: string;
  name: string;
  year: number;
  /** Identifiants de StudyDesign pour lesquels ce référentiel est recommandé. */
  designs: string[];
  /** Quand l'utiliser : périmètre d'application et éléments distinctifs. */
  whenToUse: string;
  /** Lien officiel vers la liste de contrôle ou la page de référence. */
  url: string;
}

/** Designs d'étude proposés par le sélecteur (mapping direct, non pondéré). */
export const STUDY_DESIGNS: StudyDesign[] = [
  { id: "essai-randomise", label: "Essai contrôlé randomisé" },
  { id: "protocole-essai", label: "Protocole d'essai" },
  { id: "revue-systematique", label: "Revue systématique" },
  { id: "revue-scoping", label: "Revue scoping (de portée)" },
  { id: "protocole-revue", label: "Protocole de revue" },
  { id: "meta-analyse-observationnelle", label: "Méta-analyse observationnelle" },
  { id: "cohorte", label: "Cohorte" },
  { id: "cas-temoins", label: "Cas-témoins" },
  { id: "transversal", label: "Transversal" },
  { id: "intervention-non-randomisee", label: "Intervention non randomisée" },
  { id: "qualitatif-entretiens", label: "Qualitatif (entretiens / focus groups)" },
  { id: "qualitatif-synthese", label: "Qualitatif (synthèse)" },
  { id: "exactitude-diagnostique", label: "Exactitude diagnostique" },
  { id: "modele-prediction", label: "Modèle de prédiction" },
  { id: "prediction-ia", label: "Prédiction (IA / ML)" },
  { id: "protocole-essai-ia", label: "Protocole d'essai (IA)" },
  { id: "cas-clinique", label: "Cas clinique" },
  { id: "amelioration-qualite", label: "Amélioration de la qualité" },
  { id: "evaluation-economique", label: "Évaluation économique" },
  { id: "recherche-animale", label: "Recherche animale" },
  { id: "donnees-routine", label: "Données de routine" },
  { id: "genetique", label: "Génétique" },
];

/** Registre complet : 22 lignes directrices de rapport réelles. */
export const EQUATOR_GUIDELINES: EquatorGuideline[] = [
  {
    id: "prisma-2020",
    acronym: "PRISMA",
    name: "Preferred Reporting Items for Systematic Reviews and Meta-Analyses",
    year: 2020,
    designs: ["revue-systematique"],
    whenToUse:
      "Rapport de toute revue systématique, avec ou sans méta-analyse, d'études interventionnelles ou observationnelles. Mise à jour 2020 de la déclaration de 2009 : liste de 27 items et diagramme de flux révisé (identification, criblage, admissibilité, inclusion).",
    url: "https://www.equator-network.org/reporting-guidelines/prisma/",
  },
  {
    id: "prisma-p-2015",
    acronym: "PRISMA-P",
    name: "Preferred Reporting Items for Systematic Review and Meta-Analysis Protocols",
    year: 2015,
    designs: ["protocole-revue"],
    whenToUse:
      "Rédaction et publication du protocole d'une revue systématique avant son exécution, en complément de l'enregistrement PROSPERO : 17 items couvrant justification, critères d'éligibilité, stratégie de recherche et plan de synthèse.",
    url: "https://www.bmj.com/content/350/bmj.g7647",
  },
  {
    id: "prisma-scr-2018",
    acronym: "PRISMA-ScR",
    name: "PRISMA Extension for Scoping Reviews",
    year: 2018,
    designs: ["revue-scoping"],
    whenToUse:
      "Revues de portée (scoping reviews) cartographiant un champ de recherche sans évaluation systématique du risque de biais : 20 items propres au scoping, à utiliser à la place de PRISMA 2020.",
    url: "https://www.acpjournals.org/doi/10.7326/M18-0850",
  },
  {
    id: "prisma-s-2021",
    acronym: "PRISMA-S",
    name: "PRISMA Extension for Reporting Literature Searches",
    year: 2021,
    designs: ["revue-systematique"],
    whenToUse:
      "Rapport détaillé et reproductible de chaque recherche documentaire d'une revue systématique : bases interrogées, chaînes exactes, champs, filtres, dates d'exécution et limites. Complète PRISMA 2020, ne s'y substitue pas.",
    url: "https://systematicreviewsjournal.biomedcentral.com/articles/10.1186/s13643-020-01542-z",
  },
  {
    id: "moose-2000",
    acronym: "MOOSE",
    name: "Meta-analysis of Observational Studies in Epidemiology",
    year: 2000,
    designs: ["meta-analyse-observationnelle"],
    whenToUse:
      "Méta-analyses d'études observationnelles (cohorte, cas-témoins, transversal). Propose également une liste de contrôle dédiée à la recherche documentaire pour ce type de synthèse.",
    url: "https://www.equator-network.org/",
  },
  {
    id: "entreq-2013",
    acronym: "ENTREQ",
    name: "Enhancing Transparency in Reporting the Synthesis of Qualitative Research",
    year: 2013,
    designs: ["qualitatif-synthese"],
    whenToUse:
      "Synthèses de recherches qualitatives (méta-synthèses, synthèses thématiques) : 21 items organisés en cinq domaines, de la formulation de la question à l'évaluation des confiants dans la synthèse.",
    url: "https://www.equator-network.org/",
  },
  {
    id: "coreq-2007",
    acronym: "COREQ",
    name: "Consolidated Criteria for Reporting Qualitative Research",
    year: 2007,
    designs: ["qualitatif-entretiens"],
    whenToUse:
      "Études qualitatives menées par entretiens semi-structurés et focus groups : 32 items répartis en trois domaines (équipe de recherche et réflexivité, méthodologie et design, analyse et résultats).",
    url: "https://www.equator-network.org/",
  },
  {
    id: "srqr-2013",
    acronym: "SRQR",
    name: "Standards for Reporting Qualitative Research",
    year: 2013,
    designs: ["qualitatif-entretiens", "qualitatif-synthese"],
    whenToUse:
      "Cadre générique pour tout design qualitatif (21 items), y compris observation participante, analyses de discours et études de cas : utile quand COREQ (entretiens/focus groups) ne correspond pas exactement au dispositif.",
    url: "https://www.equator-network.org/",
  },
  {
    id: "consort-2025",
    acronym: "CONSORT",
    name: "Consolidated Standards of Reporting Trials",
    year: 2025,
    designs: ["essai-randomise"],
    whenToUse:
      "Rapport d'essais contrôlés randomisés à deux bras ou plus : diagramme de flux d'inclusion et liste de contrôle mise à jour en 2025 (clarifications sur les résultats et les limites). Les extensions thématiques s'y ajoutent selon le cas.",
    url: "https://www.equator-network.org/reporting-guidelines/consort/",
  },
  {
    id: "trend-2004",
    acronym: "TREND",
    name: "Transparent Reporting of Evaluations with Nonrandomized Designs",
    year: 2004,
    designs: ["intervention-non-randomisee"],
    whenToUse:
      "Évaluations d'interventions comportementales et de santé publique sans randomisation (quasi-expérimentales, avant/après, séries temporelles interrompues).",
    url: "https://www.equator-network.org/",
  },
  {
    id: "strobe-2007",
    acronym: "STROBE",
    name: "Strengthening the Reporting of Observational Studies in Epidemiology",
    year: 2007,
    designs: ["cohorte", "cas-temoins", "transversal"],
    whenToUse:
      "Études observationnelles analytiques : cohortes, cas-témoins et études transversales. Liste de 22 items avec annexes explicatives spécifiques à chaque design.",
    url: "https://www.equator-network.org/reporting-guidelines/strobe/",
  },
  {
    id: "strega-2016",
    acronym: "STREGA",
    name: "Strengthening the Reporting of Genetic Association Studies",
    year: 2016,
    designs: ["genetique"],
    whenToUse:
      "Extension STROBE pour les études d'association génétique, mise à jour en 2016 : rapport des variantes analysées, du génotypage, du contrôle qualité et des ajustements pour stratification démographique.",
    url: "https://www.equator-network.org/",
  },
  {
    id: "record-2015",
    acronym: "RECORD",
    name: "REporting of studies Conducted using Observational Routinely collected Data",
    year: 2015,
    designs: ["donnees-routine"],
    whenToUse:
      "Études utilisant des données de routine collectées à des fins administratives ou de soins (dossiers médicaux électroniques, bases de remboursement) : extension STROBE détaillant provenance, codage et validation des données.",
    url: "https://www.equator-network.org/",
  },
  {
    id: "stard-2015",
    acronym: "STARD",
    name: "Standards for Reporting of Diagnostic Accuracy Studies",
    year: 2015,
    designs: ["exactitude-diagnostique"],
    whenToUse:
      "Études d'exactitude diagnostique (sensibilité, spécificité, valeurs prédictives) : diagramme de flux du patient et liste de 30 items, mise à jour en 2015.",
    url: "https://www.equator-network.org/reporting-guidelines/stard/",
  },
  {
    id: "tripod-2015",
    acronym: "TRIPOD",
    name: "Transparent Reporting of a multivariable prediction model for Individual Prognosis Or Diagnosis",
    year: 2015,
    designs: ["modele-prediction"],
    whenToUse:
      "Développement, validation ou mise à jour de modèles de prédiction clinique à régression multivariable : rapport des participants, des prédicteurs, du modèle et de ses performances.",
    url: "https://www.equator-network.org/",
  },
  {
    id: "tripod-ai-2024",
    acronym: "TRIPOD+AI",
    name: "TRIPOD+AI: Updated Guidance for Reporting Clinical Prediction Models That Use Regression or Machine Learning Methods",
    year: 2024,
    designs: ["prediction-ia"],
    whenToUse:
      "Modèles de prédiction clinique fondés sur l'apprentissage automatique ou l'IA : extension 2024 de TRIPOD couvrant les données, le développement du modèle, l'évaluation des performances et l'équité.",
    url: "https://www.bmj.com/content/385/bmj.e078378",
  },
  {
    id: "spirit-2013",
    acronym: "SPIRIT",
    name: "Standard Protocol Items: Recommendations for Interventional Trials",
    year: 2013,
    designs: ["protocole-essai"],
    whenToUse:
      "Contenu recommandé des protocoles d'essais cliniques : 33 items d'administration, de conception et de conduite, avec figure suggérée du calendrier. Complète l'enregistrement de l'essai.",
    url: "https://www.bmj.com/content/346/bmj.e7586",
  },
  {
    id: "spirit-ai-2024",
    acronym: "SPIRIT-AI",
    name: "SPIRIT Extension for Clinical Trial Protocols for Interventions Involving Artificial Intelligence",
    year: 2024,
    designs: ["protocole-essai-ia"],
    whenToUse:
      "Protocoles d'essais évaluant des interventions à base d'IA : spécifications de l'algorithme, sources et préparation des données, mises à jour post-hoc du modèle et gouvernance auxquelles les évaluateurs auront accès.",
    url: "https://www.equator-network.org/",
  },
  {
    id: "care-2017",
    acronym: "CARE",
    name: "CAse REport Guidelines",
    year: 2017,
    designs: ["cas-clinique"],
    whenToUse:
      "Rapports de cas cliniques et séries de cas : liste de 13 items avec résumé structuré, recommandations d'anonymisation et calendrier des évènements.",
    url: "https://www.equator-network.org/reporting-guidelines/care/",
  },
  {
    id: "squire-2015",
    acronym: "SQUIRE",
    name: "Standards for QUality Improvement Reporting Excellence",
    year: 2015,
    designs: ["amelioration-qualite"],
    whenToUse:
      "Études d'amélioration de la qualité en santé : description contextualisée de l'intervention, de la théorie du changement, des méthodes d'itération et des résultats locaux.",
    url: "https://www.equator-network.org/",
  },
  {
    id: "cheers-2022",
    acronym: "CHEERS",
    name: "Consolidated Health Economic Evaluation Reporting Standards 2022",
    year: 2022,
    designs: ["evaluation-economique"],
    whenToUse:
      "Évaluations économiques en santé (coût-efficacité, coût-utilité, coût-bénéfice) : liste de 28 items avec guide d'explication, couvrant perspective, horizon, choix des mesures et analyse d'incertitude.",
    url: "https://www.bmj.com/content/376/bmj.e067975",
  },
  {
    id: "arrive-2-0-2020",
    acronym: "ARRIVE 2.0",
    name: "Animal Research: Reporting of In Vivo Experiments",
    year: 2020,
    designs: ["recherche-animale"],
    whenToUse:
      "Recherche animale (études in vivo) : version 2.0 en deux volets, une liste essentielle de 10 items et un ensemble de recommandations complémentaires (randomisation, insu, taille d'échantillon).",
    url: "https://arriveguidelines.org/",
  },
];
