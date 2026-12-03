// ═══════════════════════════════════════════════════════════
// Taxonomie des red flags du jury — module Soutenance
// 36 signaux associés aux manuscrits fragiles, issus de la
// taxonomie de peer-review et des biais de recherche
// (critical thinking, méthodologie expérimentale, intégrité
// scientifique). 100 % déterministe : aucun appel IA, aucun réseau.
// ═══════════════════════════════════════════════════════════

/** Familles de signaux de fragilité détectables par un jury de soutenance. */
export type JuryRedFlagCategory =
  | "methodes"
  | "resultats"
  | "discussion"
  | "references"
  | "figures"
  | "ethique"
  | "presentation";

/** Métadonnées FR de chaque catégorie (label lisible + description). */
export const JURY_RED_FLAG_CATEGORY_META: Record<
  JuryRedFlagCategory,
  { label: string; description: string }
> = {
  methodes: {
    label: "Méthodes",
    description:
      "Solidité du design : échantillon, randomisation, aveuglement, critères de sélection et traitement des données manquantes. Un jury méthodologique commence presque toujours ici.",
  },
  resultats: {
    label: "Résultats",
    description:
      "Inférence statistique et honnêteté analytique : causalité, tests multiples, hypothèses post hoc, tailles d'effet. Les biais de recherche les plus classiques s'y concentrent.",
  },
  discussion: {
    label: "Discussion",
    description:
      "Portée des conclusions : prudence interprétative, preuves contradictoires, mécanismes causaux, généralisation et limites assumées.",
  },
  references: {
    label: "Références",
    description:
      "Appareil bibliographique : équilibre des auto-citations, sources primaires réellement lues, références vérifiables et complètes.",
  },
  figures: {
    label: "Figures et tableaux",
    description:
      "Qualité et lisibilité des preuves visuelles : barres d'erreur définies, axes annotés, intégrité des images, légendes autosuffisantes.",
  },
  ethique: {
    label: "Éthique et intégrité",
    description:
      "Conformité et transparence : consentement, avis de comité, plagiat, conflits d'intérêts, disponibilité des données et du code.",
  },
  presentation: {
    label: "Présentation orale",
    description:
      "Forme de l'exposé : gestion du temps, densité des diapositives, vocabulaire accessible et plan annoncé — la première impression du jury.",
  },
};

/** Un red flag : signal que le jury associe à un manuscrit fragile. */
export interface JuryRedFlag {
  id: string;
  category: JuryRedFlagCategory;
  label: string;
  checkQuestion: string;
  tip: string;
}

/**
 * 36 red flags répartis par catégorie (ids stables de type "meth-n1").
 * Cocher une question = le risque est présent dans votre travail actuel.
 */
export const JURY_RED_FLAGS: JuryRedFlag[] = [
  // ── Méthodes (6) ──────────────────────────────────────────
  {
    id: "meth-n1",
    category: "methodes",
    label: "Taille d'échantillon non justifiée",
    checkQuestion:
      "La taille de l'échantillon est-elle annoncée sans justification ni calcul de puissance statistique ?",
    tip: "Préparez une réponse avec le calcul de puissance a priori (taille d'effet attendue, alpha, puissance) ou justifiez la taille par les contraintes du terrain, en citant une référence méthodologique reconnue.",
  },
  {
    id: "meth-n2",
    category: "methodes",
    label: "Randomisation absente ou non décrite",
    checkQuestion:
      "La randomisation est-elle absente ou décrite sans procédure concrète (outil de tirage, séquence cachée, responsable désigné) ?",
    tip: "Décrivez la procédure exacte : qui a randomisé, avec quel outil, comment la séquence a été dissimulée ; si la randomisation est impossible, assumez un design quasi-expérimental et nommez ses limites.",
  },
  {
    id: "meth-n3",
    category: "methodes",
    label: "Procédure d'aveuglement inexistante",
    checkQuestion:
      "Aucun aveuglement (simple ou double) n'est prévu alors que des mesures subjectives sont collectées ?",
    tip: "Précisez qui était aveuglé (participants, évaluateurs, analystes) et pourquoi c'était faisable ; sinon, montrez des mesures objectives ou des évaluateurs indépendants pour neutraliser l'effet expectative.",
  },
  {
    id: "meth-n4",
    category: "methodes",
    label: "Critères d'inclusion et d'exclusion non explicites",
    checkQuestion:
      "Les critères d'inclusion et d'exclusion de la population sont-ils implicites ou définis après la collecte ?",
    tip: "Listez des critères opérationnels, définis avant toute discussion des résultats, et présentez un diagramme de flux de la population (type CONSORT ou PRISMA).",
  },
  {
    id: "meth-n5",
    category: "methodes",
    label: "Données manquantes non traitées",
    checkQuestion:
      "Le taux de données manquantes est-il inconnu, ou traité par suppression silencieuse sans analyse ?",
    tip: "Rapportez le taux de données manquantes par variable, le mécanisme supposé (MCAR, MAR, MNAR) et la méthode de traitement (imputation multiple, modèles mixtes) ; comparez les résultats avec et sans imputation.",
  },
  {
    id: "meth-n6",
    category: "methodes",
    label: "Protocole non pré-enregistré alors qu'attendu",
    checkQuestion:
      "Aucun protocole pré-enregistré (OSF, registre d'essai) n'existe alors que votre domaine s'y prête ?",
    tip: "Assumez le caractère exploratoire du travail et proposez un protocole pré-enregistré pour la réplication ; vérifiez l'existence d'un registre disciplinaire et citez-le à l'appui.",
  },

  // ── Résultats (7) ─────────────────────────────────────────
  {
    id: "res-n1",
    category: "resultats",
    label: "Conclusions causales sur données corrélationnelles",
    checkQuestion:
      "Des verbes causaux (« provoque », « réduit », « améliore ») sont-ils employés pour des données corrélationnelles ou transversales ?",
    tip: "Reformulez en langage d'association (« associé à », « prédit ») et préparez une réponse sur les causes alternatives : variables confondantes, causalité inverse, sélection.",
  },
  {
    id: "res-n2",
    category: "resultats",
    label: "HARKing — hypothèse formulée après les résultats",
    checkQuestion:
      "L'hypothèse a-t-elle été formulée après l'analyse des résultats tout en étant présentée comme formulée a priori ?",
    tip: "Présentez honnêtement le résultat comme exploratoire ou post hoc, dans une logique de génération d'hypothèses, et annoncez la réplication qui le mettra à l'épreuve.",
  },
  {
    id: "res-n3",
    category: "resultats",
    label: "P-hacking — comparaisons multiples sans correction",
    checkQuestion:
      "Plusieurs comparaisons ou modèles ont-ils été testés sans correction du risque alpha (Bonferroni, Benjamini-Hochberg) ?",
    tip: "Documentez le nombre de tests réellement effectués, appliquez une correction des comparaisons multiples et séparez clairement analyses exploratoires et confirmatoires.",
  },
  {
    id: "res-n4",
    category: "resultats",
    label: "Outcome switching — critère de résultat changé en cours d'étude",
    checkQuestion:
      "Le critère de résultat principal a-t-il changé en cours d'étude par rapport au protocole initial ?",
    tip: "Comparez explicitement le protocole initial et le rapport final, expliquez la raison du changement et présentez le résultat initial en analyse de sensibilité.",
  },
  {
    id: "res-n5",
    category: "resultats",
    label: "Biais de survie — population tronquée",
    checkQuestion:
      "L'échantillon exclut-il silencieusement les cas abandonnés, échoués ou disparus (population tronquée) ?",
    tip: "Quantifiez les sortis d'étude et analysez-les comme un groupe à part entière ; montrez que la sélection des cas visibles ne fabrique pas l'effet observé.",
  },
  {
    id: "res-n6",
    category: "resultats",
    label: "Texas sharpshooter — motifs cherchés après coup",
    checkQuestion:
      "Des motifs ou sous-groupes favorables ont-ils été repérés après coup dans les données puis présentés comme découverts de façon ciblée ?",
    tip: "Distinguez l'analyse confirmatoire décidée à l'avance de l'exploration post hoc, et proposez une validation du motif sur un échantillon indépendant.",
  },
  {
    id: "res-n7",
    category: "resultats",
    label: "Tailles d'effet absentes",
    checkQuestion:
      "Seules les valeurs p sont rapportées, sans taille d'effet ni intervalle de confiance ?",
    tip: "Ajoutez les tailles d'effet (d de Cohen, g de Hedges, eta-carré, odds ratio) avec leurs intervalles à 95 % et traduisez l'ampleur en termes concrets pour un non-spécialiste.",
  },

  // ── Discussion (5) ────────────────────────────────────────
  {
    id: "disc-n1",
    category: "discussion",
    label: "Conclusions surdimensionnées (overstated)",
    checkQuestion:
      "Les conclusions vont-elles au-delà de ce que les données et le design permettent d'affirmer ?",
    tip: "Alignez chaque conclusion sur une donnée précise et reformulez les passages trop forts ; préparez une version prudente que vous pouvez défendre sous question.",
  },
  {
    id: "disc-n2",
    category: "discussion",
    label: "Preuves contradictoires ignorées",
    checkQuestion:
      "Les travaux ou résultats contraires à vos conclusions sont-ils absents de la discussion ?",
    tip: "Intégrez explicitement deux ou trois résultats contradictoires et proposez une explication (contexte, mesure, échantillon) ; c'est un point que les jurys valorisent.",
  },
  {
    id: "disc-n3",
    category: "discussion",
    label: "Mécanisme causal affirmé sans preuve mécanistique",
    checkQuestion:
      "Un mécanisme causal est-il raconté sans aucune mesure ou manipulation qui l'appuie ?",
    tip: "Présentez le mécanisme comme hypothèse de travail, citez les données (médiation, manipulation) qui l'appuieraient et prévoyez une expérience capable de le tester.",
  },
  {
    id: "disc-n4",
    category: "discussion",
    label: "Généralisation à d'autres populations ou contextes injustifiée",
    checkQuestion:
      "Les résultats sont-ils généralisés à d'autres populations, cultures ou contextes sans argument de transférabilité ?",
    tip: "Cadrez la portée externe : décrivez la population réellement étudiée et argumentez les similitudes et différences avec les populations visées.",
  },
  {
    id: "disc-n5",
    category: "discussion",
    label: "Limites de l'étude absentes ou cosmétiques",
    checkQuestion:
      "La section limites est-elle absente, générique (« taille de l'échantillon limitée ») ou sans effet sur les conclusions ?",
    tip: "Nommez deux ou trois limites vraies avec leurs conséquences sur l'interprétation et leur incidence sur les travaux futurs ; assumez-les à l'oral plutôt que de les subir en question.",
  },

  // ── Références (4) ────────────────────────────────────────
  {
    id: "ref-n1",
    category: "references",
    label: "Auto-citation excessive",
    checkQuestion:
      "Vos propres travaux (ou ceux de votre laboratoire ou directeur) représentent-ils une part disproportionnée des références ?",
    tip: "Justifiez chaque auto-citation par un apport réel et rééquilibrez avec la littérature internationale et les approches concurrentes.",
  },
  {
    id: "ref-n2",
    category: "references",
    label: "Citations décoratives (secondes mains)",
    checkQuestion:
      "Certaines références n'ont-elles été consultées que de seconde main (citées dans une autre source, résumé seul) ?",
    tip: "Retrouvez et lisez les sources primaires des affirmations critiques ; si c'est impossible, citez la source secondaire (« cité par ») plutôt que l'original.",
  },
  {
    id: "ref-n3",
    category: "references",
    label: "Sources primaires absentes",
    checkQuestion:
      "Des définitions ou théories centrales reposent-elles uniquement sur des manuels, blogs ou ouvrages de vulgarisation ?",
    tip: "Ancrez les concepts clés dans les textes fondateurs originaux ; gardez la vulgarisation pour l'exposé oral, pas pour l'appareil savant du manuscrit.",
  },
  {
    id: "ref-n4",
    category: "references",
    label: "Références invérifiables ou métadonnées incomplètes",
    checkQuestion:
      "Des références ont-elles des métadonnées incomplètes (année, éditeur, DOI manquant) ou sont-elles impossibles à retrouver ?",
    tip: "Vérifiez chaque référence (DOI, pagination, éditeur) avec un outil bibliographique ; corrigez ou supprimez celles que vous ne retrouvez pas.",
  },

  // ── Figures (5) ───────────────────────────────────────────
  {
    id: "fig-n1",
    category: "figures",
    label: "Barres d'erreur non définies",
    checkQuestion:
      "Les barres d'erreur des graphiques sont-elles présentes sans être définies (écart-type, erreur standard, IC 95 %) ?",
    tip: "Définissez chaque barre dans la légende et sachez justifier le choix : l'écart-type décrit la dispersion, l'erreur standard l'estimation de la moyenne, l'intervalle l'inférence.",
  },
  {
    id: "fig-n2",
    category: "figures",
    label: "Axes sans unités",
    checkQuestion:
      "Des axes de graphiques sont-ils sans intitulé, sans unité, ou avec une échelle tronquée non signalée ?",
    tip: "Ajoutez intitulés et unités sur chaque axe, signalez toute échelle tronquée ou brisée, et préparez des figures lisibles en noir et blanc pour la projection.",
  },
  {
    id: "fig-n3",
    category: "figures",
    label: "Suspicion de manipulation d'images",
    checkQuestion:
      "Des images (microscopie, gels, captures) présentent-elles des duplications, splicing ou retouches non déclarées ?",
    tip: "Vérifiez l'unicité des panneaux avec un outil de détection de duplications et déclarez tout traitement d'image dans la section méthodes ; la transparence désamorce l'accusation.",
  },
  {
    id: "fig-n4",
    category: "figures",
    label: "Légendes non autosuffisantes",
    checkQuestion:
      "Les légendes exigent-elles de lire le corps du texte pour comprendre la figure (symboles, abréviations non définis) ?",
    tip: "Rédigez des légendes autosuffisantes : quoi, comment mesuré, effectif, symboles définis ; le jury lit souvent les figures avant le texte.",
  },
  {
    id: "fig-n5",
    category: "figures",
    label: "Échelle ou taille d'échantillon absentes de la figure",
    checkQuestion:
      "Une figure sans échelle (microscopie, carte) ou sans effectif par condition est-elle présentée comme preuve centrale ?",
    tip: "Ajoutez barres d'échelle, grossissements et effectif par condition directement sur la figure ou dans sa légende.",
  },

  // ── Éthique (5) ───────────────────────────────────────────
  {
    id: "eth-n1",
    category: "ethique",
    label: "Consentement ou avis de comité (IRB/CER) absent",
    checkQuestion:
      "Le consentement des participants ou l'avis d'un comité d'éthique est-il absent du manuscrit ?",
    tip: "Ajoutez la référence du comité (numéro de dossier) et la modalité de consentement ; si l'étude en était exemptée, préparez la justification réglementaire.",
  },
  {
    id: "eth-n2",
    category: "ethique",
    label: "Plagiat ou auto-plagiat possible",
    checkQuestion:
      "Des passages reproduits sans guillemets ni attribution (y compris de vos propres travaux) sont-ils possibles ?",
    tip: "Passez le texte au logiciel de similarité, citez et quottez tout passage repris, et déclarez les recouvrements avec vos publications antérieures.",
  },
  {
    id: "eth-n3",
    category: "ethique",
    label: "Publication multiple (salami slicing)",
    checkQuestion:
      "Un même jeu de données est-il découpé en plusieurs publications minimales sans justification ?",
    tip: "Expliquez la cohérence d'ensemble et la contribution propre de chaque publication ; sinon, envisagez un article unifié et assumez le choix devant le jury.",
  },
  {
    id: "eth-n4",
    category: "ethique",
    label: "Conflits d'intérêts non déclarés",
    checkQuestion:
      "Un lien (financement, emploi, intérêt commercial) existe-t-il sans être déclaré nulle part ?",
    tip: "Ajoutez une section « conflits d'intérêts » exhaustive (financement, rôle des financeurs) ; l'absence de déclaration nuit davantage que le conflit lui-même.",
  },
  {
    id: "eth-n5",
    category: "ethique",
    label: "Données ou code non déposés alors qu'attendus",
    checkQuestion:
      "Les données et le code d'analyse ne sont ni déposés (dépôt institutionnel, Zenodo, GitHub) ni disponibles sur demande structurée ?",
    tip: "Déposez un jeu de données anonymisé et le code d'analyse avec un DOI (Zenodo, OSF) ; sinon, rédigez une politique de disponibilité précise et défendable.",
  },

  // ── Présentation orale (4) ────────────────────────────────
  {
    id: "pres-n1",
    category: "presentation",
    label: "Dépassement du temps imparti prévisible",
    checkQuestion:
      "Votre exposé chronométré dépasse-t-il le temps imparti, ou n'a-t-il jamais été chronométré ?",
    tip: "Chronométrez trois répétitions complètes, prévoyez des diapositives « tampons » que vous pouvez sauter, et décidez à l'avance ce qui sera coupé si le temps manque.",
  },
  {
    id: "pres-n2",
    category: "presentation",
    label: "Diapositives surchargées (plus de 40 mots)",
    checkQuestion:
      "Certaines diapositives dépassent-elles une quarantaine de mots ou empilent-elles texte, figures et tableaux ?",
    tip: "Une idée par diapositive, des mots-clés plutôt que des phrases, et reportez le détail dans le document d'accompagnement ; le jury doit vous écouter, pas lire.",
  },
  {
    id: "pres-n3",
    category: "presentation",
    label: "Jargon non défini pour un jury interdisciplinaire",
    checkQuestion:
      "Des sigles et termes techniques sont-ils utilisés sans définition lors de leur première occurrence ?",
    tip: "Définissez chaque sigle et chaque terme technique à sa première occurrence et préparez une analogie simple pour les trois concepts les plus durs.",
  },
  {
    id: "pres-n4",
    category: "presentation",
    label: "Plan de l'exposé non annoncé",
    checkQuestion:
      "Le plan de l'exposé est-il absent de la deuxième diapositive, ou jamais rappelé aux transitions ?",
    tip: "Annoncez le plan dès la deuxième diapositive puis rappelez-le en une phrase à chaque grande section ; balisez le temps : acquis, résultats, perspectives.",
  },
];

/** Ordre canonique des catégories (affichage et rapport). */
const CATEGORY_ORDER: JuryRedFlagCategory[] = [
  "methodes",
  "resultats",
  "discussion",
  "references",
  "figures",
  "ethique",
  "presentation",
];

/** Niveau de risque global issu de l'auto-audit. */
export type JuryRiskLevel = "faible" | "modéré" | "élevé";

export interface JuryRiskResult {
  /** Score de risque 0-100 : red flags cochés / total × 100, arrondi à l'entier. */
  score: number;
  /** < 20 : faible, < 45 : modéré, sinon élevé. */
  level: JuryRiskLevel;
  /** Red flags cochés (risque présent), dans l'ordre canonique de la taxonomie. */
  flagged: JuryRedFlag[];
  /** Conseils : recommandations génériques + astuce ciblée des 3 premiers flags. */
  advice: string[];
}

/** Conseils génériques toujours inclus dans le résultat de l'audit. */
const GENERIC_ADVICE: string[] = [
  "Relisez chaque section en vous demandant : « quelle donnée prouve cette phrase ? » — toute affirmation sans preuve est une porte d'entrée pour le jury.",
  "Pour chaque red flag coché, préparez soit une correction concrète du manuscrit, soit une phrase d'assumption à prononcer avec assurance à l'oral.",
  "Faites relire votre travail par un pair extérieur au domaine : il repérera le jargon et les conclusions surdimensionnées que vous ne voyez plus.",
];

/**
 * Calcule le score de risque de l'auto-audit.
 * `answers` : map id de red flag → true si le risque est présent.
 * 100 % déterministe : aucune dépendance externe.
 */
export function computeJuryRisk(answers: Record<string, boolean>): JuryRiskResult {
  const flagged = JURY_RED_FLAGS.filter((flag) => answers[flag.id] === true);
  const total = JURY_RED_FLAGS.length;
  const score = total > 0 ? Math.round((flagged.length / total) * 100) : 0;
  const level: JuryRiskLevel = score < 20 ? "faible" : score < 45 ? "modéré" : "élevé";
  const advice = [...GENERIC_ADVICE, ...flagged.slice(0, 3).map((flag) => flag.tip)];
  return { score, level, flagged, advice };
}

/**
 * Génère un rapport Markdown FR de l'auto-audit : titre, score, niveau,
 * puis tableau des red flags détectés groupés par catégorie avec leur conseil.
 */
export function redFlagsToMarkdown(
  score: number,
  level: JuryRiskLevel,
  flagged: JuryRedFlag[]
): string {
  const lines: string[] = [];
  lines.push("# Red flags du jury — rapport d'auto-audit");
  lines.push("");
  lines.push(`- **Score de risque : ${score} / 100**`);
  lines.push(`- **Niveau : ${level}**`);
  lines.push(`- **Red flags détectés : ${flagged.length} / ${JURY_RED_FLAGS.length}**`);
  lines.push("");
  if (flagged.length === 0) {
    lines.push(
      "Aucun red flag détecté lors de l'auto-audit. Poursuivez les répétitions chronométrées et faites relire votre travail par un pair avant la soutenance."
    );
    lines.push("");
    return lines.join("\n");
  }
  lines.push("## Red flags détectés, par catégorie");
  lines.push("");
  lines.push("| Catégorie | Red flag | Conseil |");
  lines.push("| --- | --- | --- |");
  for (const category of CATEGORY_ORDER) {
    const items = flagged.filter((flag) => flag.category === category);
    if (items.length === 0) continue;
    const categoryLabel = JURY_RED_FLAG_CATEGORY_META[category].label;
    for (const flag of items) {
      lines.push(`| ${categoryLabel} | ${flag.label} | ${flag.tip} |`);
    }
  }
  lines.push("");
  lines.push(
    "Rappel : cocher un red flag signifie que le risque est présent dans votre travail actuel ; corrigez-le ou préparez une réponse assumée pour la soutenance."
  );
  lines.push("");
  return lines.join("\n");
}
