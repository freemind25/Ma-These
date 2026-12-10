// ═══════════════════════════════════════════════════════════════
// MaThèse — Syntaxes de recherche documentaire par base + journal
// d'audit de recherche (traçabilité de reproductibilité)
// Référentiel rédigé à l'origine pour MaThèse, d'après les registres
// publics EQUATOR (https://www.equator-network.org) et les pratiques
// de recherche reproductible ; structuré d'après les patterns de
// Scientific Agent Skills (Kassis et al., arXiv:2609.00065).
// ═══════════════════════════════════════════════════════════════

export interface SearchDatabaseFieldTag {
  tag: string;
  meaning: string;
}

export interface SearchDatabase {
  id: string;
  name: string;
  url: string;
  /** Périmètre éditorial et disciplinaire de la base. */
  scope: string;
  booleanOperators: string[];
  wildcards: string;
  /** Opérateur de proximité si la base en propose un, sinon absent. */
  proximity?: string;
  fieldTags: SearchDatabaseFieldTag[];
  filters: string[];
  exampleQuery: string;
  tips: string[];
}

/** Champs du journal d'audit de recherche (traçabilité PRISMA-S). */
export interface SearchLogField {
  key: "date" | "database" | "queryLine" | "fieldsSearched" | "filters" | "resultsCount" | "notes";
  label: string;
  type: "date" | "text" | "number";
  description: string;
}

/**
 * Champs du journal d'audit de recherche, dans l'ordre d'affichage et
 * d'export. La chaîne (queryLine) est le cœur de la traçabilité :
 * elle doit être consignée telle qu'exécutée, avec sa date.
 */
export const SEARCH_LOG_FIELDS: SearchLogField[] = [
  {
    key: "date",
    label: "Date",
    type: "date",
    description: "Date et heure d'exécution de la recherche (horodatage automatique).",
  },
  {
    key: "database",
    label: "Base de données",
    type: "text",
    description: "Base interrogée, sous son nom officiel.",
  },
  {
    key: "queryLine",
    label: "Chaîne de recherche",
    type: "text",
    description: "Chaîne booléenne complète, telle qu'exécutée, sans reformulation a posteriori.",
  },
  {
    key: "fieldsSearched",
    label: "Champs interrogés",
    type: "text",
    description: "Champs ciblés (titre, résumé, descripteurs) et opérateurs de proximité utilisés.",
  },
  {
    key: "filters",
    label: "Filtres",
    type: "text",
    description: "Limites appliquées : dates, langues, types de publication, revues par les pairs.",
  },
  {
    key: "resultsCount",
    label: "Résultats",
    type: "number",
    description: "Nombre de notices retournées à la date d'exécution.",
  },
  {
    key: "notes",
    label: "Notes",
    type: "text",
    description: "Observations d'audit : variantes de syntaxe, anomalies, mises à jour de l'index, accès restreints.",
  },
];

/** Conseils de conversion PICOS -> chaîne booléenne. */
export const PICOS_TO_QUERY_TIPS: string[] = [
  "Un concept = une colonne : les concepts sont combinés entre eux avec AND ; les synonymes d'un même concept ne doivent jamais être reliés par AND.",
  "Les synonymes, variantes orthographiques et traductions d'un même concept sont joints par OR entre parenthèses.",
  "Les limites (dates, langues, types de publications) ne sont pas des concepts : appliquez-les comme filtres de l'interface ou en dernière ligne de la chaîne.",
  "Évitez l'opérateur NOT : il produit un silence documentaire en excluant des articles pertinents qui mentionnent autrement le terme exclu.",
  "Dérivez chaque concept en deux volets réunis par OR : descripteur contrôlé (MeSH, EMTREE, thésaurus) et termes libres (titre / résumé).",
  "Adaptez la chaîne à la syntaxe de chaque base : un protocole reproductible consigne la chaîne exacte exécutée, base par base, avec sa date.",
  "Testez la sensibilité : si un article clé connu n'apparaît pas, élargissez les synonymes ou les champs interrogés plutôt que d'ajouter un concept.",
  "Une troncature (*) mal calibrée génère du bruit : testez chaque troncature avant de l'intégrer à la chaîne finale.",
];

export const SEARCH_DATABASES: SearchDatabase[] = [
  {
    id: "pubmed",
    name: "PubMed",
    url: "https://pubmed.ncbi.nlm.nih.gov/",
    scope: "Principale base biomédicale (MEDLINE, PubMed Central, livres) — référence incontournable pour la santé et la biologie.",
    booleanOperators: ["AND", "OR", "NOT"],
    wildcards: "Troncature de fin : * (remplace zéro à plusieurs caractères).",
    fieldTags: [
      { tag: "[tiab]", meaning: "Titre ou résumé" },
      { tag: "[MeSH Terms] / [mh]", meaning: "Descripteur MeSH (vocabulaire contrôlé)" },
      { tag: "[mh:noexp]", meaning: "Descripteur MeSH sans explosion automatique" },
      { tag: "[ti]", meaning: "Titre uniquement" },
      { tag: "[au]", meaning: "Auteur" },
      { tag: "[pt]", meaning: "Type de publication" },
    ],
    filters: ["Dates de publication", "Langues", "Types d'articles", "Espèces / sexe / âge", "Texte intégral disponible", "Revue par les pairs"],
    exampleQuery:
      '("artificial intelligence"[tiab] OR "machine learning"[tiab] OR "deep learning"[tiab]) AND ("higher education"[tiab] OR "university teaching"[tiab]) AND (systematic review[pt] OR meta-analysis[pt])',
    tips: [
      "Traduisez chaque concept en descripteurs MeSH via le MeSH Database, puis combinez ces descripteurs avec les termes libres en OR.",
      "Les MeSH explosent automatiquement vers les descripteurs plus spécifiques ; utilisez [mh:noexp] pour cibler un seul descripteur.",
      "Les guillemets figent une expression exacte et désactivent l'expansion automatique des synonymes de PubMed.",
      "Le générateur de recherche avancée (Advanced) permet de construire, combiner et historiser les lignes de recherche.",
    ],
  },
  {
    id: "embase",
    name: "Embase",
    url: "https://www.embase.com/",
    scope: "Base biomédicale et pharmacologique (Elsevier) — couvre la littérature européenne, les congrès et les médicaments.",
    booleanOperators: ["AND", "OR", "NOT"],
    wildcards: "* (plusieurs caractères), ? (un caractère).",
    proximity: "NEAR/n (n mots maximum entre les termes, ordre libre) ; NEXT/n (termes consécutifs).",
    fieldTags: [
      { tag: ":ti", meaning: "Titre" },
      { tag: ":ab", meaning: "Résumé" },
      { tag: ":ti,ab", meaning: "Titre et résumé" },
      { tag: ":kw", meaning: "Mots-clés auteur" },
      { tag: "/de", meaning: "Descripteur EMTREE" },
      { tag: "/exp", meaning: "Explosion du descripteur EMTREE (termes plus spécifiques inclus)" },
    ],
    filters: ["Dates", "Types d'articles", "Langues", "Conférences", "Articles en cours (in-process)"],
    exampleQuery:
      "('artificial intelligence'/exp OR 'machine learning':ti,ab) AND ('higher education'/exp OR 'higher education':ti,ab)",
    tips: [
      "Privilégiez les descripteurs EMTREE avec /exp : plus complets que la recherche libre pour un concept indexé.",
      "Embase complète PubMed : la couverture européenne et des congrès n'y est pas dupliquée, retirez les doublons au criblage.",
      "Les guillemets simples ' ' délimitent les expressions ; Embase ne gère pas les guillemets doubles.",
      "Consignez la version d'Embase et la date d'exécution : l'index est mis à jour quotidiennement.",
    ],
  },
  {
    id: "web-of-science",
    name: "Web of Science",
    url: "https://www.webofscience.com/",
    scope: "Base multidisciplinaire citationnelle (Clarivate) — revues, actes de conférences et livres indexés.",
    booleanOperators: ["AND", "OR", "NOT"],
    wildcards: "* (zéro à plusieurs caractères), ? (un caractère), $ (zéro ou un caractère).",
    proximity: "NEAR/n (n mots maximum entre les termes, ordre libre).",
    fieldTags: [
      { tag: "TS=", meaning: "Topic : titre, résumé, mots-clés auteur et Keywords Plus" },
      { tag: "TI=", meaning: "Titre" },
      { tag: "AB=", meaning: "Résumé" },
      { tag: "AU=", meaning: "Auteur" },
      { tag: "SO=", meaning: "Source (revue)" },
      { tag: "WC=", meaning: "Catégorie disciplinaire Web of Science" },
    ],
    filters: ["Années d'indexation", "Types de documents", "Langues", "Catégories de recherche", "Index (SCI, SSCI, ESCI, CPCI)"],
    exampleQuery:
      'TS=("artificial intelligence" OR "machine learning") AND TS=("higher education" OR universit*)',
    tips: [
      "TS= est le champ le plus sensible : il couvre titre, résumé, mots-clés auteur et Keywords Plus.",
      "La recherche de références citées aide à repérer les travaux fondateurs d'un champ.",
      "Les alertes et l'historique de recherche d'un compte Clarivate servent de preuve de reproductibilité.",
    ],
  },
  {
    id: "scopus",
    name: "Scopus",
    url: "https://www.scopus.com/",
    scope: "Base multidisciplinaire citationnelle (Elsevier) — revues, livres et actes de conférences.",
    booleanOperators: ["AND", "OR", "AND NOT"],
    wildcards: "* (plusieurs caractères), ? (un caractère).",
    proximity: "W/n (n mots maximum entre deux termes, ordre libre) ; PRE/n (ordre imposé).",
    fieldTags: [
      { tag: "TITLE-ABS-KEY", meaning: "Titre + résumé + mots-clés (champ de base recommandé)" },
      { tag: "TITLE", meaning: "Titre" },
      { tag: "ABS", meaning: "Résumé" },
      { tag: "KEY", meaning: "Mots-clés" },
      { tag: "AFFIL", meaning: "Affiliation" },
      { tag: "DOCTYPE", meaning: "Type de document dans la requête" },
    ],
    filters: ["Années", "Types de documents", "Langues", "Domaines de sujet (ASJC)", "Sources (revues)"],
    exampleQuery:
      'TITLE-ABS-KEY("artificial intelligence" OR "machine learning" OR "deep learning") AND TITLE-ABS-KEY("higher education") AND DOCTYPE(ar)',
    tips: [
      "L'exclusion se fait avec AND NOT : Scopus n'accepte pas NOT seul.",
      "Les guillemets activent la recherche d'expression ; sinon, Scopus applique une correspondance souple des expressions.",
      "Scopus évalue les opérateurs de gauche à droite : mettez chaque concept entre parenthèses pour forcer la priorité.",
    ],
  },
  {
    id: "openalex",
    name: "OpenAlex",
    url: "https://openalex.org/",
    scope: "Catalogue ouvert d'œuvres scientifiques (successeur de Microsoft Academic) — interface web et API publiques gratuites.",
    booleanOperators: ["AND", "OR", "NOT"],
    wildcards: "Non disponible : énumérez les variantes explicitement en OR.",
    fieldTags: [
      { tag: "search", meaning: "Recherche globale : titre, résumé et texte intégral" },
      { tag: "title.search", meaning: "Titre (syntaxe de filtre de l'API)" },
      { tag: "abstract.search", meaning: "Résumé (API)" },
      { tag: "fulltext.search", meaning: "Texte intégral (API)" },
    ],
    filters: ["Année de publication", "Type de document", "Langue", "Domaine / concept", "Statut d'accès ouvert", "Institution / auteur"],
    exampleQuery:
      '"artificial intelligence" AND "higher education"  (interface web : https://openalex.org/works?search=%22artificial%20intelligence%22%20AND%20%22higher%20education%22)',
    tips: [
      "L'API accepte des filtres précis, par exemple /works?filter=title.search:machine+learning,publication_year:2023.",
      "Le résumé est stocké sous forme d'index inversé : privilégiez le paramètre search pour l'interrogation plein texte.",
      "La couverture des preprints et du libre accès dépasse Scopus et Web of Science, avec une qualité d'indexation plus variable.",
    ],
  },
  {
    id: "hal",
    name: "HAL",
    url: "https://hal.science/",
    scope: "Archive ouverte pluridisciplinaire française (CCSD) — dépôts, thèses, rapports et preprints, forte couverture francophone.",
    booleanOperators: ["AND", "OR", "NOT (recherche avancée par champs)"],
    wildcards: "Non documenté : énumérez les variantes explicitement.",
    fieldTags: [
      { tag: "title_s", meaning: "Titre (champs du moteur interne / API)" },
      { tag: "abstract_s", meaning: "Résumé" },
      { tag: "authFullName_s", meaning: "Auteur" },
      { tag: "keyword_s", meaning: "Mots-clés" },
      { tag: "domain_s", meaning: "Domaine disciplinaire" },
    ],
    filters: ["Domaine disciplinaire", "Type de document (article, thèse, communication)", "Années", "Collections / institutions", "Texte intégral disponible"],
    exampleQuery:
      '"intelligence artificielle" AND "enseignement supérieur"  (https://hal.science/search/index/?q=%22intelligence%20artificielle%22%20AND%20%22enseignement%20sup%C3%A9rieur%22)',
    tips: [
      "La recherche avancée croise champs et opérateurs sans écrire la syntaxe brute.",
      "Pensez aux thèses et rapports : une part de la production francophone absente des bases internationales est déposée ici.",
      "Les champs du moteur sont exploitables via l'API publique de recherche pour automatiser l'interrogation.",
    ],
  },
  {
    id: "cochrane-library",
    name: "Cochrane Library",
    url: "https://www.cochranelibrary.com/",
    scope: "Revues Cochrane, registre d'essais CENTRAL et résumés méthodologiques (Wiley) — référence pour l'identification d'essais contrôlés.",
    booleanOperators: ["AND", "OR", "NOT"],
    wildcards: "* (troncature).",
    proximity: "NEAR/n (n mots entre les termes, ordre libre).",
    fieldTags: [
      { tag: ":ti", meaning: "Titre" },
      { tag: ":ab", meaning: "Résumé" },
      { tag: ":kw", meaning: "Mots-clés" },
      { tag: ":ti,ab,kw", meaning: "Titre, résumé et mots-clés" },
      { tag: "MeSH descriptor:", meaning: "Descripteur MeSH ; ajoutez explode all trees pour l'explosion" },
    ],
    filters: ["Dates de publication", "Type de produit (revues Cochrane, CENTRAL, méta-analyses méthodologiques)", "Statut (nouvelles, mises à jour)"],
    exampleQuery:
      '((MeSH descriptor: [Artificial Intelligence] explode all trees) OR ("machine learning":ti,ab,kw)) AND ("higher education":ti,ab,kw)',
    tips: [
      "Le registre CENTRAL indexe des essais non repérés ailleurs : indispensable pour une revue d'interventions.",
      "Les revues Cochrane proches de votre sujet fournissent des chaînes éprouvées réutilisables et citables.",
      "Le Search manager conserve l'historique et permet de combiner des lignes (#1 AND #2) — capturez-le pour l'audit.",
    ],
  },
  {
    id: "ieee-xplore",
    name: "IEEE Xplore",
    url: "https://ieeexplore.ieee.org/",
    scope: "Informatique, ingénierie, électronique et communications (IEEE / IET) — revues et actes de conférences techniques.",
    booleanOperators: ["AND", "OR", "NOT"],
    wildcards: "* (troncature en fin de mot).",
    proximity: "NEAR/n (recherche par commandes).",
    fieldTags: [
      { tag: '"All Metadata"', meaning: "Toutes les métadonnées (titre, résumé, auteurs, termes d'indexation)" },
      { tag: '"Document Title"', meaning: "Titre du document" },
      { tag: "Abstract", meaning: "Résumé" },
      { tag: '"Author Keywords"', meaning: "Mots-clés auteur" },
      { tag: '"Index Terms"', meaning: "Termes d'indexation (thésaurus IEEE / INSPEC)" },
    ],
    filters: ["Années", "Type de contenu (revues, conférences, normes, livres)", "Éditeurs", "Texte intégral disponible"],
    exampleQuery:
      '("All Metadata"="machine learning" OR "All Metadata"="artificial intelligence") AND ("All Metadata"="higher education")',
    tips: [
      "La recherche par commandes (Command Search) permet d'écrire la requête complète en une ligne, avec champs et proximités.",
      "Une grande partie du corpus est constituée d'actes de conférences : précisez le type de contenu si votre protocole cible les revues.",
      "Les termes d'indexation INSPEC améliorent nettement la précision sur les concepts techniques.",
    ],
  },
  {
    id: "google-scholar",
    name: "Google Scholar",
    url: "https://scholar.google.com/",
    scope: "Moteur de recherche académique généraliste — revues, preprints, thèses, livres et littérature grise, sans indexation contrôlée.",
    booleanOperators: ["AND (implicite)", "OR", "- (exclusion)"],
    wildcards: "Non disponible : pas de troncature.",
    fieldTags: [
      { tag: "intitle:", meaning: "Limite un terme au titre" },
      { tag: "author:", meaning: "Auteur" },
      { tag: "source:", meaning: "Source (revue ou site)" },
    ],
    filters: ["Période personnalisée (dates)", "Tri par pertinence ou par date", "Langue (paramètres du compte)"],
    exampleQuery:
      '"machine learning" "higher education" -primary -secondary',
    tips: [
      "Le bouton « Cité par » est le moyen le plus efficace de retrouver les travaux exploitant une source clé (recherche en aval).",
      "Ni l'opérateur NOT ni la troncature ne sont disponibles : utilisez le tiret pour exclure et énumérez les variantes.",
      "Le moteur adapte les résultats à l'historique et ne fournit pas d'historique exportable : consignez chaîne et date dans le journal d'audit, et ne l'utilisez jamais comme seule base.",
    ],
  },
  {
    id: "cairn-info",
    name: "Cairn.info",
    url: "https://www.cairn.info/",
    scope: "Revues francophones en sciences humaines et sociales — revues, encyclopédie et revues de débats.",
    booleanOperators: ["ET", "OU", "SAUF (recherche avancée par menus)"],
    wildcards: "Non disponible.",
    fieldTags: [
      { tag: "Tout le champ", meaning: "Titre, résumé, mots-clés et texte intégral" },
      { tag: "Titre", meaning: "Titre de l'article" },
      { tag: "Résumé", meaning: "Résumé" },
      { tag: "Auteur", meaning: "Auteur" },
      { tag: "Revue", meaning: "Titre de la revue" },
    ],
    filters: ["Discipline", "Année de publication", "Type de document (revue, encyclopédie, magazine)", "Texte intégral disponible"],
    exampleQuery:
      '"intelligence artificielle" ET "enseignement supérieur" (recherche avancée)',
    tips: [
      "Base francophone SHS de référence : indispensable pour les revues systématiques portant sur la littérature en français.",
      "La recherche simple balaye le texte intégral ; ciblez « titre + résumé » pour plus de précision.",
      "Une partie des contenus est en accès restreint : consignez dans le journal les notices repérées mais non consultables.",
    ],
  },
  {
    id: "eric",
    name: "ERIC",
    url: "https://eric.ed.gov/",
    scope: "Base d'information sur l'éducation (Institute of Education Sciences, États-Unis) — revues et littérature grise en éducation.",
    booleanOperators: ["AND", "OR", "NOT"],
    wildcards: "* (troncature).",
    fieldTags: [
      { tag: "TI", meaning: "Titre" },
      { tag: "AB", meaning: "Résumé" },
      { tag: "AU", meaning: "Auteur" },
      { tag: "DE", meaning: "Descripteur ERIC (vocabulaire contrôlé)" },
      { tag: "SO", meaning: "Source (revue)" },
      { tag: "PT", meaning: "Type de publication" },
    ],
    filters: ["Peer reviewed only", "Full text available", "Années", "Niveaux d'éducation", "Audience", "Type d'intervention"],
    exampleQuery:
      '("artificial intelligence" OR "machine learning") AND ("higher education" OR "postsecondary education")',
    tips: [
      "Le filtre « Peer reviewed only » correspond au critère classique d'éligibilité : activez-le dès l'identification.",
      "Le thésaurus ERIC normalise un vocabulaire éducatif très variable ; combinez descripteurs DE et termes libres.",
      "La couverture étendue aux rapports institutionnels : vérifiez le statut éditorial des documents gris avant inclusion.",
    ],
  },
  {
    id: "psycinfo",
    name: "APA PsycInfo",
    url: "https://www.apa.org/pubs/databases/psycinfo",
    scope: "Psychologie et sciences du comportement (APA) — indexation contrôlée fine, accessible via Ovid, EBSCO ou APA PsycNet.",
    booleanOperators: ["AND", "OR", "NOT"],
    wildcards: "* (plusieurs caractères), ? (un caractère).",
    proximity: "Ovid : ADJn (termes à n mots ou moins) ; EBSCO : Nn (ordre libre) / Wn (ordre imposé).",
    fieldTags: [
      { tag: ".ti", meaning: "Titre (syntaxe Ovid)" },
      { tag: ".ab", meaning: "Résumé (Ovid)" },
      { tag: "/exp", meaning: "Explosion du descripteur du thésaurus (Ovid)" },
      { tag: "DE", meaning: "Descripteur du thésaurus APA (EBSCO)" },
      { tag: "ID", meaning: "Identifiant / mot-clé auteur" },
      { tag: "TI / AB", meaning: "Titre et résumé (EBSCO)" },
    ],
    filters: ["Années", "Méthodologie (quantitatif, qualitatif, méta-analyse, revue systématique)", "Population (humains / animaux, âge)", "Type de document"],
    exampleQuery:
      '(exp Artificial Intelligence OR "machine learning".ti,ab.) AND (exp Higher Education OR "higher education".ti,ab.)',
    tips: [
      "La syntaxe dépend de la plateforme d'accès (Ovid, EBSCO, APA PsycNet) : consignez la plateforme dans le journal d'audit.",
      "Le thésaurus APA est très granulaire : commencez par la recherche guidée par descripteurs, puis élargissez en titre/résumé.",
      "Le filtre « Méthodologie » isole directement revues systématiques et méta-analyses.",
    ],
  },
];
