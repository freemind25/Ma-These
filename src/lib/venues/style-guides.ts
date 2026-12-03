// ═══════════════════════════════════════════════════════════════════
// Guides de style par venue (journaux / conférences / thèse)
// Contenu déterministe — aucune génération IA, aucun réseau.
// ═══════════════════════════════════════════════════════════════════

export interface VenueCitationQuota {
  min: number;
  max: number;
  note: string;
}

export interface VenueStyleGuide {
  id: string;
  label: string;
  family: "journal" | "conference" | "these";
  structure: string[];
  citationQuota?: VenueCitationQuota;
  styleRules: string[];
  reviewerExpectations: string[];
  topRejectionReasons: string[];
  notes?: string;
}

export const VENUE_STYLE_GUIDES: VenueStyleGuide[] = [
  // ── 1. Nature ──────────────────────────────────────────────────────
  {
    id: "nature",
    label: "Nature",
    family: "journal",
    structure: [
      "Titre concis et déclaratif (idéalement 15 mots ou moins, sans jargon ni acronymes)",
      "Abstract d'environ 200 mots, sans référence sauf une, accessible aux non-spécialistes",
      "Introduction sans titre (2-3 paragraphes) posant la question scientifique et la contribution conceptuelle",
      "Résultats avec sous-titres courts, en prose continue, chaque figure portant un message unique",
      "Discussion (séparée ou fusionnée avec les résultats selon la longueur)",
      "Méthodes : en fin d'article, après les Remerciements et avant les Références (ou en Supplementary Information)",
      "Références numérotées, citées en exposant dans l'ordre d'apparition",
      "Légendes des figures principales et Extended Data",
      "Graphical abstract et texte d'accompagnement remis à la soumission",
    ],
    citationQuota: {
      min: 35,
      max: 50,
      note: "Les articles de recherche citent typiquement 35-50 références ; les revues Nature Reviews montent à 40-65. Un compte inférieur à 30 signale souvent une introduction mal ancrée dans la littérature.",
    },
    styleRules: [
      "Prose continue obligatoire : pas de listes à puces dans le corps du texte, sauf la liste de matériel dans les Méthodes",
      "Chaque paragraphe suit le schéma « phrase-topic → évidence → transition » : la première phrase résume le message du paragraphe",
      "Figures composées pour 89 mm (une colonne) ou 183 mm (deux colonnes), lisibles à la taille imprimée finale",
      "Maximum 3-4 figures principales très denses, complétées par 1-2 planches Extended Data",
      "Graphical abstract attendu à la soumission : une image auto-suffisante du résultat central",
      "Citations en exposant, numérotées dans l'ordre d'apparition ; pas de citation dans l'abstract sauf une",
      "Terminologie standardisée : aucun acronyme non défini à sa première occurrence",
      "Statistiques explicites : n, critères d'inclusion, randomisation, tests exacts avec valeurs p et tailles d'effet",
    ],
    reviewerExpectations: [
      "Contribution conceptuelle forte : la découverte déplace une ligne de pensée, elle ne se contente pas d'ajouter un point de données",
      "Test mécanistique ou causal : une corrélation seule ne suffit jamais",
      "3-4 figures maximum, très denses, dont l'enchaînement raconte l'histoire sans le texte",
      "Accessibilité interdisciplinaire : introduction et abstract compréhensibles hors du champ d'origine",
      "Robustesse statistique : répétitions biologiques indépendantes (n ≥ 3), intervalles de confiance, validation croisée des affirmations",
    ],
    topRejectionReasons: [
      "Découverte jugée insuffisamment générale : intérêt limité à une communauté étroite sans avancée conceptuelle",
      "Absence de test mécanistique : la corrélation observée n'est pas appuyée par une expérience causale",
      "Figures illisibles à taille imprimée : texte trop petit, surdensité, étiquettes invisibles après réduction",
      "Introduction mal ancrée : la question ne se raccorde pas au débat scientifique actuel",
      "Sur-interprétation des données : conclusions allant au-delà des expériences présentées",
    ],
    notes:
      "La rédaction pour Nature se travaille par la densité : couper toute redondance entre texte, figures et légendes. Le texte d'accompagnement (broad appeal) pesé à la réception conditionne autant le destin du manuscrit que sa rigueur technique.",
  },
  // ── 2. Science ─────────────────────────────────────────────────────
  {
    id: "science",
    label: "Science",
    family: "journal",
    structure: [
      "Titre et abstract de 125 mots maximum, écrits pour un lecteur cultivé hors du domaine",
      "Introduction sans titre posant la question et annonçant le résultat principal",
      "Résultats en prose continue avec sous-sections thématiques",
      "Discussion explicitant la portée générale et les implications",
      "Matériaux et méthodes en fin d'article ou en Supplementary Materials",
      "Supplementary Materials : méthodes détaillées, figures et tables supplémentaires, références additionnelles",
    ],
    citationQuota: {
      min: 30,
      max: 45,
      note: "Un article de recherche Science cite typiquement 30-45 références ; l'essentiel doit couvrir l'état de l'art récent du champ sans gonflure.",
    },
    styleRules: [
      "Mise en page à 55 mm de colonne simple : composer chaque figure pour rester lisible à cette largeur",
      "Abstract de 125 mots maximum : une référence autorisée au plus, aucun acronyme non défini",
      "Identifier le format visé (Report ≈ 2500 mots et 4 figures ; Research Article ≈ 4500 mots) et respecter la structure PerspActive : chaque section fait avancer activement l'argument",
      "Citations numérotées entre crochets [1], dans l'ordre d'apparition",
      "Prose active et affirmative : préférer « nous montrons » à « il a été suggéré que »",
      "Statistiques complètes : test exact, valeur exacte de p, taille d'effet, erreur-type ; données brutes déposées",
      "Double lecture assumée : le texte doit convaincre le spécialiste ET l'éditorialiste interdisciplinaire",
    ],
    reviewerExpectations: [
      "Portée générale démontrée : l'avancée intéresse au-delà du champ d'origine",
      "Exposition impeccable : la lisibilité pour les non-spécialistes fait partie de l'évaluation",
      "Disponibilité des données et du code, exigée avant publication",
      "Quatre figures ou moins dans le corps de l'article, le reste en Supplementary Materials",
      "Contribution conceptuelle formulée en une phrase claire dans l'abstract",
    ],
    topRejectionReasons: [
      "Intérêt jugé trop disciplinaire : aucune portée interdisciplinaire démontrée",
      "Abstract incompréhensible hors du champ : jargon excessif ou résultat principal absent",
      "Sur-longueur : texte ou figures dépassant les quotas sans justification",
      "Données non disponibles : refus de dépôt public des données sous-jacentes",
      "Méthodes trop sommaires pour permettre la reproduction",
    ],
    notes:
      "Science évalue d'abord l'intérêt général : la première tranche de rejet survient avant l'expertise externe. Investir dans l'abstract et le résumé non spécialisé est aussi décisif que la rigueur des expériences.",
  },
  // ── 3. Cell ────────────────────────────────────────────────────────
  {
    id: "cell",
    label: "Cell",
    family: "journal",
    structure: [
      "Graphical abstract résumant le mécanisme principal en une image auto-suffisante",
      "Highlights : 3 puces de 85 caractères maximum chacune",
      "Summary court (environ 150 mots)",
      "Introduction situant la question biologique et l'écart de connaissance",
      "Results avec sous-titres déclaratifs : chaque sous-titre énonce une conclusion",
      "Discussion développant le modèle et ses implications",
      "Experimental Procedures (méthodes) en fin d'article, méthodes analytiques détaillées en Supplemental Information",
      "Supplemental Information : figures étendues, tables, procédés standards",
    ],
    citationQuota: {
      min: 30,
      max: 45,
      note: "Les articles de recherche citent typiquement 30-45 références ; les revues de synthèse Cell dépassent largement 100.",
    },
    styleRules: [
      "Highlights obligatoires : 3 puces de 85 caractères maximum, énonçant le résultat clé sans jargon",
      "Sous-titres de résultats déclaratifs : « Le facteur X inhibe la voie Y » plutôt que « Rôle du facteur X »",
      "Graphical abstract attendu : une image qui se comprend sans le texte",
      "Méthodes analytiques en fin d'article ; les procédés standards renvoient aux Supplemental Information",
      "Figures calibrées pour 90 mm ou 190 mm ; chaque panneau numéroté (A, B, C) avec légende autonome",
      "Section STAR Methods complète : design, répétitions, critères d'exclusion, tailles d'effet, limitations",
      "Citations numérotées en exposant, dans l'ordre d'apparition",
      "Dépôt des données (GEO, PDB, SRA...) obligatoire avant publication, numéros d'accession dans le texte",
    ],
    reviewerExpectations: [
      "Avancée mécanistique : un modèle causal testé, pas une simple association",
      "Complétude : chaque affirmation est étayée par une expérience dédiée",
      "Figures narratives : l'enchaînement des figures raconte l'histoire indépendamment du texte",
      "STAR Methods honnête et complet, limitations explicitées",
      "Couverture bibliographique à jour incluant les travaux récents du champ (30-45 références)",
    ],
    topRejectionReasons: [
      "Nouveauté mécanistique insuffisante : confirmation d'un mécanisme déjà établi",
      "Figures peu lisibles ou légendes non autonomes",
      "STAR Methods incomplet : impossible d'évaluer la fiabilité statistique",
      "Absence de validation in vivo ou dans un système physiologiquement pertinent",
      "Highlights et abstract incohérents avec les résultats réellement présentés",
    ],
    notes:
      "Le format STAR Methods impose une préparation en amont : rédiger la section méthodes avec le niveau de détail d'un protocole dès le montage du manuscrit évite les demandes de révision majeures.",
  },
  // ── 4. PLOS ONE ────────────────────────────────────────────────────
  {
    id: "plosone",
    label: "PLOS ONE",
    family: "journal",
    structure: [
      "Titre précis et informatif (250 caractères maximum), sans affirmation non démontrée",
      "Abstract non structuré de 300 mots maximum, sans citations",
      "Introduction : contexte, état de l'art, objectif explicité en fin d'introduction",
      "Materials and Methods : reproductibles, avec références aux protocoles standards",
      "Results : présentation neutre, sans interprétation excessive",
      "Discussion : interprétation, limites, implications",
      "Supporting Information : figures et tables annexes",
      "Data Availability Statement, Funding Statement, Competing Interests en fin d'article",
    ],
    citationQuota: {
      min: 25,
      max: 50,
      note: "Aucune limite stricte : ce qui compte est que chaque affirmation majeure soit référencée, pas le nombre total.",
    },
    styleRules: [
      "Rigueur plutôt que nouveauté : la validité technique de l'étude est le critère principal, pas l'impact",
      "Aucune limite de pages ni de figures : inclure toutes les expériences pertinentes, y compris les résultats négatifs",
      "Reporting statistique complet : tailles d'effet et intervalles de confiance obligatoires pour chaque comparaison",
      "Données disponibles : dépôt public (Dryad, Zenodo, SRA...) ou justification d'indisponibilité dans le Data Availability Statement",
      "Nomenclature officielle et unités SI ; identifiants d'organismes et de gènes conformes",
      "Distinguer strictement résultats observés et interprétations spéculatives",
      "Citations numérotées dans l'ordre d'apparition, au format de style PLOS",
    ],
    reviewerExpectations: [
      "Validité méthodologique : expériences contrôlées et statistiques appropriées",
      "Reproductibilité : méthodes suffisamment détaillées et données accessibles",
      "Reporting conforme aux guidelines du design (ARRIVE, PRISMA, STROBE...)",
      "Conclusions proportionnées aux données présentées",
      "Éthique documentée : approbations IRB ou animalitaires mentionnées explicitement",
    ],
    topRejectionReasons: [
      "Statistiques insuffisantes : absence de tailles d'effet ou d'intervalles de confiance",
      "Données non disponibles : ni dépôt public ni justification acceptée",
      "Méthodes non reproductibles : détails manquants sur protocoles, matériels ou critères",
      "Manquement éthique : approbation ou consentement non documentés",
      "Incohérence entre les résultats présentés et les conclusions avancées",
    ],
    notes:
      "PLOS ONE rejette sur la rigueur, jamais sur la nouveauté perçue : un résultat négatif rigoureux y est publiable. La conformité aux checklist de reporting est vérifiée à la réception.",
  },
  // ── 5. IEEE Transactions ───────────────────────────────────────────
  {
    id: "ieee-trans",
    label: "IEEE Transactions (générique)",
    family: "journal",
    structure: [
      "Titre, auteur(s), affiliation(s), abstract de 150-250 mots",
      "Index Terms (4-8 mots-clés normalisés, ordre alphabétique)",
      "Introduction avec contributions listées et organisation annoncée de l'article",
      "Section « Related Work » séparée",
      "Sections techniques numérotées (II, III, IV...) avec sous-sections (A, B...)",
      "Conclusion, Acknowledgment, References",
      "Biographies d'auteurs avec photographies",
    ],
    citationQuota: {
      min: 30,
      max: 45,
      note: "Un article de Transactions cite typiquement 30-45 références, avec une couverture exigeante des publications IEEE du domaine.",
    },
    styleRules: [
      "Mise en page double colonne de 88 mm : composer les figures pour cette largeur, texte lisible après réduction",
      "Abstract de 150-250 mots : sans références, sans équations, sans acronymes non définis",
      "Index Terms : 4-8 termes cohérents avec le thésaurus IEEE, en ordre alphabétique",
      "Citations numériques [1], [2] dans l'ordre d'apparition, au format de l'IEEE Editorial Style Manual",
      "Figures vectorielles (PDF/EPS) plutôt que matricielles ; 300 dpi minimum si une image est inévitable",
      "Équations numérotées à droite et référencées par (1), (2)... dans le texte",
      "Notation mathématique cohérente : scalaires en italique, vecteurs et matrices en gras",
      "Liste des contributions autorisée en fin d'introduction (c'est la seule liste à puces attendue)",
    ],
    reviewerExpectations: [
      "Nouveauté technique quantifiée : comparaison expérimentale avec l'état de l'art (précision, complexité, débit...)",
      "Rigueur analytique : preuves, bornes et hypothèses explicitées",
      "Expériences reproductibles : jeux de données publics et paramètres complets",
      "Rédaction conforme au style IEEE : structure, symboles, unités",
      "Pertinence pour la communauté de la transaction visée",
    ],
    topRejectionReasons: [
      "Contribution incrémentale sans avancée technique mesurable",
      "Absence de comparaison avec l'état de l'art sur des benchmarks publics",
      "Mise en forme non conforme : figures matricielles illisibles, gabarit non respecté",
      "Abstract ou Index Terms hors normes",
      "Validation limitée à des simulations sans données réelles",
    ],
    notes:
      "Les Transactions vérifient la conformité formelle avant expertise : un manuscrit hors gabarit ou avec des figures non vectorielles est renvoyé sans évaluation scientifique.",
  },
  // ── 6. ACM ─────────────────────────────────────────────────────────
  {
    id: "acm",
    label: "ACM (congrès et journaux)",
    family: "conference",
    structure: [
      "Titre, auteurs (anonymisés en double-anonymat), abstract",
      "CCS Concepts et Keywords générés via la classification ACM",
      "Introduction avec contributions explicites",
      "Background / Related Work",
      "Méthode ou système proposé",
      "Évaluation ou étude empirique",
      "Discussion, Limitations, Conclusion",
      "Références au format ACM Reference Format obligatoire, appendices si besoin",
    ],
    citationQuota: {
      min: 25,
      max: 45,
      note: "Les articles ACM citent typiquement 25-45 références, avec un usage large de la littérature ACM du track visé.",
    },
    styleRules: [
      "Double-anonymat selon les tracks : pas de noms d'auteurs, pas d'auto-citations à la première personne, pas de dépôt GitHub nominatif",
      "Checklist de reproductibilité (Artifact Review Badging) : déposer les artefacts visant les badges Available / Functional / Reused",
      "Notation ACM : références au format ACM (auteur-année selon les models) via BibTeX acmart",
      "Gabarit acmart officiel (sigconf, acmlarge...) : marges, polices et interlignes non modifiables",
      "Figures accessibles : palettes sûres pour daltoniens, texte au moins 9 points",
      "Statistiques rapportées avec intervalles de confiance à 95 % et tailles d'effet pour les études empiriques",
      "Anonymat des participants et consentement documenté pour les études utilisateurs",
      "Déclaration explicite des limitations et des menaces à la validité",
    ],
    reviewerExpectations: [
      "Évaluation rigoureuse : baselines reproductibles et métriques standard du track",
      "Artefact évalué : le code et les données disponibles et fonctionnels quand promis",
      "Anonymat maintenu rigoureusement jusqu'à la notification",
      "Contribution clairement située par rapport à la littérature ACM existante",
      "Écriture accessible à la communauté du track",
    ],
    topRejectionReasons: [
      "Violation du double-anonymat : auto-références identifiables ou dépôt nominatif",
      "Évaluation jugée faible : baselines obsolètes ou absentes",
      "Artefact non disponible ou non fonctionnel malgré la checklist",
      "Gabarit ACM modifié ou non conforme",
      "Menaces à la validité non discutées",
    ],
    notes:
      "Le double-anonymat ACM est vérifié par des outils : les métadonnées PDF et les URL de dépôts sont examinées. Anonymiser le dépôt (Anonymous GitHub) et neutraliser les remerciements avant soumission.",
  },
  // ── 7. NeurIPS ─────────────────────────────────────────────────────
  {
    id: "neurips",
    label: "NeurIPS",
    family: "conference",
    structure: [
      "Titre et abstract au gabarit NeurIPS officiel",
      "Introduction avec contributions listées",
      "Related Work (souvent placé en fin d'article en régime double-anonymat)",
      "Méthode : formalisation, notations, algorithme",
      "Expériences : jeux de données, baselines, ablations",
      "Conclusion et références (illimitées, hors comptage de pages)",
      "Appendice : preuves, hyperparamètres, figures supplémentaires",
      "Checklist de reproductibilité placée en fin d'article, après les références",
    ],
    citationQuota: {
      min: 30,
      max: 45,
      note: "Typiquement 30-45 références, davantage quand le champ est dense ; les références sont illimitées et n'entrent pas dans la limite de pages.",
    },
    styleRules: [
      "Limite de pages : 9 pages de contenu principal, références illimitées, appendice illimité (vérifier le seuil annuel)",
      "Checklist de reproductibilité obligatoire : chaque point déclaré Oui / Non / Non applicable avec renvoi vers la preuve (page, section, appendice)",
      "Double-anonymat : auteurs invisibles, pas de remerciements, pas d'auto-citations révélatrices du type « nos travaux précédents [3] »",
      "Code soumis encouragé : dépôt anonyme (Anonymous GitHub) ou engagement ferme de publication à l'acceptation",
      "Gabarit NeurIPS officiel sans modification des marges ni de la police",
      "Citations numériques [1] ou auteur-année selon le gabarit, en cohérence totale sur tout le manuscrit",
      "Expériences : graines aléatoires, hyperparamètres et intervalles de confiance sur plusieurs exécutions",
      "Limitations explicitement discutées, exigence de la checklist",
    ],
    reviewerExpectations: [
      "Nouveauté algorithmique ou théorique isolée de la seule ingénierie",
      "Reproductibilité effective : code, graines et hyperparamètres fournis",
      "Baselines fortes et récentes, ablations systématiques",
      "Affirmations proportionnées : pas de survente de résultats sur des benchmarks étroits",
      "Checklist remplie honnêtement : les reviewers la vérifient point par point",
    ],
    topRejectionReasons: [
      "Contribution jugée incrémentale : sur-ingénierie sans idée nouvelle",
      "Évaluation insuffisante : un seul jeu de données, pas d'ablation, baselines faibles",
      "Checklist de reproductibilité remplie de façon trompeuse ou vide",
      "Code non fourni malgré les affirmations de reproductibilité",
      "Violation du double-anonymat",
    ],
    notes:
      "Depuis la checklist obligatoire, la reproductibilité est un critère de rejet à part entière : déclarer Non avec justification honnête vaut mieux qu'un Oui invérifiable.",
  },
  // ── 8. Elsevier générique ──────────────────────────────────────────
  {
    id: "elsevier-generique",
    label: "Elsevier (générique)",
    family: "journal",
    structure: [
      "Highlights obligatoires : 3 à 5 puces de 85 caractères maximum chacune",
      "Abstract structuré (Background, Methods, Results, Conclusions) ou non selon le journal",
      "Keywords (jusqu'à 6)",
      "Introduction, Matériel et méthodes, Résultats, Discussion",
      "Conclusion",
      "CRediT author statement (rôles formalisés pour chaque auteur)",
      "Declaration of competing interests",
      "Data availability statement",
      "Acknowledgements et références au format Elsevier",
    ],
    citationQuota: {
      min: 40,
      max: 60,
      note: "Un article Elsevier de recherche cite typiquement 40-60 références ; certains journaux imposent une vérification du quota via des outils de cohérence bibliographique.",
    },
    styleRules: [
      "Highlights obligatoires : 3 à 5 puces de 85 caractères maximum chacune, sans jargon",
      "Abstract structuré selon le journal cible (Background, Methods, Results, Conclusions) ou non structuré : vérifier le Guide for Authors",
      "CRediT author statement : attribuer les rôles CRediT (conceptualisation, méthodologie, rédaction...) à chaque auteur",
      "Declaration of competing interests obligatoire, même si la réponse est négative",
      "Data availability statement : indiquer où trouver les données ou pourquoi elles ne sont pas partagées",
      "Citations numérotées ou auteur-date selon le journal : utiliser le style officiel fourni par l'éditeur",
      "Figures à 300 dpi minimum en TIFF, EPS ou PDF ; couleurs en CMJN si demandé",
      "Unités SI, nomenclature officielle et identifiants ORCID pour tous les auteurs",
    ],
    reviewerExpectations: [
      "Conformité stricte au Guide for Authors : les motifs de rejet administratifs sont fréquents",
      "Rigueur méthodologique conforme aux standards du domaine",
      "Transparence complète : déclarations d'intérêts, données, financements",
      "Clarté des highlights et de l'abstract",
      "Contribution bien située par rapport à la littérature internationale",
    ],
    topRejectionReasons: [
      "Manuscrit hors de la portée du journal visé",
      "Highlights ou abstract absents ou non conformes",
      "CRediT, déclaration d'intérêts ou data statement manquants",
      "Qualité de langue anglaise insuffisante",
      "Méthodologie jugée faible pour le domaine",
    ],
    notes:
      "Elsevier applique un filtre administratif avant expertise : highlights, CRediT et déclarations manquants provoquent un renvoi immédiat sans évaluation scientifique.",
  },
  // ── 9. Thèse de doctorat (usage français) ──────────────────────────
  {
    id: "these-fr",
    label: "Thèse de doctorat (usage français)",
    family: "these",
    structure: [
      "Page de titre avec mentions réglementaires (université, école doctorale, jury)",
      "Remerciements et dédicace",
      "Résumés multilingues (français, anglais) avec mots-clés",
      "Table des matières et liste des abréviations",
      "Introduction générale : problématique, questions de recherche, plan annoncé",
      "Chapitres à équilibre homogène (état de l'art, méthodologie, études empiriques)",
      "Discussion transversale reliant les chapitres",
      "Conclusion générale : apports, limites, perspectives",
      "Bibliographie unique en fin de document",
      "Annexes numérotées (Annexe A, B...) et index éventuels",
    ],
    citationQuota: {
      min: 150,
      max: 400,
      note: "La bibliographie unique d'une thèse couvre l'ensemble des chapitres : moins de 150 références est rare au niveau doctoral, au-delà de 400 exige une curation stricte.",
    },
    styleRules: [
      "Usage académique du « nous » de modestie : « nous proposons », « nous avons observé », jamais « je »",
      "Notes de bas de page (style Chicago francophone) ou système auteur-date selon la charte de l'école doctorale, en usage uniforme sur tout le document",
      "Équilibre des chapitres : éviter des chapitres de 20 pages voisins de chapitres de 90 pages",
      "Bibliographie unique fusionnant toutes les références (pas de bibliographie par chapitre, sauf thèse sur articles)",
      "Aucune citation sans référence de page précise ; citations longues en retrait typographique",
      "Pagination continue et hiérarchie de titres normalisée (partie, chapitre, section) selon le gabarit de l'université",
      "Typographie française : espaces insécables avant « : », « ; », « ! », « ? » ; guillemets « »",
      "Annexes numérotées et systématiquement référencées dans le corps du texte",
    ],
    reviewerExpectations: [
      "Contribution originale explicitement énoncée : la thèse déclare ce qu'elle apporte à la connaissance",
      "Équilibre des chapitres et progression logique du plan général",
      "Appareil critique maîtrisé : littérature primaire et secondaire, notes précises",
      "Cohérence méthodologique d'un chapitre à l'autre",
      "Qualité de la langue française : orthographe, syntaxe, typographie",
      "Anticipation du rapport de pré-soutenance : objections du rapporteur déjà traitées",
    ],
    topRejectionReasons: [
      "Contribution originale difficile à identifier : l'examen se réduit à une synthèse",
      "Déséquilibre majeur entre chapitres ou plan illogique",
      "Appareil critique défaillant : notes approximatives, bibliographie incomplète",
      "Fautes de français nombreuses signalant un manque de relecture",
      "Absence de discussion transversale reliant les études des chapitres",
    ],
    notes:
      "La thèse française s'évalue comme un livre : la soutenance se prépare sur la cohérence d'ensemble, pas sur chaque chapitre isolément. Vérifier la charte bibliographique de l'école doctorale avant la première rédaction.",
  },
  // ── 10. Revue en sciences humaines et sociales ─────────────────────
  {
    id: "sciences-humaines",
    label: "Revue en sciences humaines et sociales",
    family: "journal",
    structure: [
      "Titre argumentatif, souvent en deux temps : thème, puis thèse après deux points",
      "Résumé et mots-clés en deux ou trois langues selon la revue",
      "Introduction : positionnement épistémologique explicite et problématique",
      "Développement en parties argumentatives (I, II, III) en prose continue, sans structure IMRaD",
      "Interprétation ou discussion théorique",
      "Conclusion : portée et limites de l'interprétation proposée",
      "Bibliographie finale (Chicago auteur-date ou notes selon la revue)",
      "Annexes documentaires : sources, corpus, matériau d'enquête",
    ],
    citationQuota: {
      min: 60,
      max: 120,
      note: "Une article SHS dense cite typiquement 60-120 références : le poids historiographique et théorique fait partie de l'argumentation.",
    },
    styleRules: [
      "Argumentation en prose continue : jamais de structure IMRaD, jamais de listes à puces pour porter l'argument",
      "Références Chicago en notes de bas de page (référence complète en note) et bibliographie finale en ordre alphabétique",
      "Terminologie éthique : « participants », « enquêté(e)s » ou « répondant(e)s », jamais « sujets »",
      "Positionnement épistémologique explicite dès l'introduction (constructiviste, matérialiste, pragmatiste...)",
      "Citations textuelles des sources primaires en français, avec l'original en note si traduction",
      "Typographie française soignée, italiques pour les termes étrangers",
      "Longueur typique de 8 000 à 12 000 mots selon la revue : vérifier les consignes de soumission",
      "Rédaction inclusive selon la charte de la revue",
    ],
    reviewerExpectations: [
      "Originalité de l'interprétation : une thèse propre, pas une compilation de travaux",
      "Maîtrise historiographique et théorique : dialogue réel avec les travaux majeurs du champ",
      "Sources primaires exploitables : corpus identifié et méthodologie d'analyse explicitée",
      "Équilibre entre description du matériau et interprétation",
      "Style dense mais lisible, sans jargon décoratif",
    ],
    topRejectionReasons: [
      "Absence de thèse : l'article décrit mais n'interprète pas",
      "Positionnement théorique flou ou absent",
      "Références aux sources primaires insuffisantes ou mal citées",
      "Structure IMRaD inadaptée ou listes à puces en lieu et place de l'argumentation",
      "Sujet hors du champ disciplinaire de la revue",
    ],
    notes:
      "En SHS, la note de bas de page n'est pas un ornement : elle porte l'appareil critique et les renvois secondaires. Un article sans notes est souvent perçu comme une vulgarisation plutôt qu'un article de recherche.",
  },
];

// ═══════════════════════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════════════════════

export function getVenueGuide(id: string): VenueStyleGuide | undefined {
  return VENUE_STYLE_GUIDES.find((g) => g.id === id);
}

const FAMILY_LABELS: Record<VenueStyleGuide["family"], string> = {
  journal: "Journal",
  conference: "Conférence",
  these: "Thèse",
};

export function venueGuideToMarkdown(g: VenueStyleGuide): string {
  const lines: string[] = [];

  lines.push(`# Guide de style — ${g.label}`);
  lines.push("");
  lines.push(`**Famille :** ${FAMILY_LABELS[g.family]}`);
  lines.push("");

  lines.push("## Structure attendue");
  lines.push("");
  g.structure.forEach((item, i) => {
    lines.push(`${i + 1}. ${item}`);
  });
  lines.push("");

  if (g.citationQuota) {
    lines.push("## Quota de citations");
    lines.push("");
    lines.push(
      `**Citations : ${g.citationQuota.min}–${g.citationQuota.max}** — ${g.citationQuota.note}`
    );
    lines.push("");
  }

  lines.push("## Règles de style");
  lines.push("");
  g.styleRules.forEach((rule) => {
    lines.push(`- ${rule}`);
  });
  lines.push("");

  lines.push("## Attentes des reviewers");
  lines.push("");
  g.reviewerExpectations.forEach((exp) => {
    lines.push(`- ${exp}`);
  });
  lines.push("");

  lines.push("## Top raisons de rejet");
  lines.push("");
  g.topRejectionReasons.forEach((reason, i) => {
    lines.push(`${i + 1}. ${reason}`);
  });
  lines.push("");

  if (g.notes) {
    lines.push("## Notes");
    lines.push("");
    lines.push(g.notes);
    lines.push("");
  }

  lines.push("---");
  lines.push("");
  lines.push(
    "*Guide de style déterministe — Journaux OA. Contenu indicatif : toujours vérifier le guide officiel des auteurs de la venue avant soumission.*"
  );

  return lines.join("\n");
}
