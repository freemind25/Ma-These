// ═══════════════════════════════════════════════════════════════
// MaThèse — Générateur de protocole de revue systématique
// (gabarit structuré dans l'esprit du formulaire PROSPERO)
// Référentiel rédigé à l'origine pour MaThèse, d'après les registres
// publics EQUATOR (https://www.equator-network.org) et les pratiques
// de recherche reproductible ; structuré d'après les patterns de
// Scientific Agent Skills (Kassis et al., arXiv:2609.00065).
//
// Les instruments d'évaluation cités (RoB 2, ROBINS-I, NOS, AMSTAR-2,
// JBI) restent des références nommées externes : ce module n'en
// implémente aucune grille de scoring.
// ═══════════════════════════════════════════════════════════════

export interface ReviewProtocolPico {
  population: string;
  intervention: string;
  comparateur: string;
  outcome: string;
  studyDesign: string;
}

export interface ReviewProtocolInput {
  titre: string;
  auteurs: string;
  question: string;
  pico?: ReviewProtocolPico;
  prosperoId?: string;
  criteresInclusion: string[];
  criteresExclusion: string[];
  /** Une entrée = une ligne de stratégie (une chaîne par base). */
  searchStrategy: string[];
  /** Texte rédigé par l'équipe (prérempli et éditable dans l'interface). */
  screeningProcess: string;
  /** Instruments sélectionnés : références nommées, pas d'implémentation. */
  qualityInstruments: string[];
  dataExtraction: string;
  synthesisPlan: string;
  financement: string;
  conflits: string;
}

const KNOWN_INSTRUMENTS: Record<string, string> = {
  "RoB 2": "RoB 2 — risque de biais des essais contrôlés randomisés (référentiel Cochrane).",
  "ROBINS-I": "ROBINS-I — risque de biais des études non randomisées d'interventions.",
  NOS: "NOS (Newcastle-Ottawa Scale) — qualité des études observationnelles (cohorte, cas-témoins).",
  "AMSTAR-2": "AMSTAR-2 — évaluation critique de la qualité méthodologique des revues systématiques.",
  JBI: "JBI — checklists contextualisées de l'Institut Joanna Briggs, par design d'étude.",
};

function bulletList(items: string[], emptyLabel: string): string {
  if (items.length === 0) return `- ${emptyLabel}\n`;
  return items.map((item) => `- ${item}`).join("\n") + "\n";
}

function numberedStrategy(items: string[], emptyLabel: string): string {
  if (items.length === 0) return `- ${emptyLabel}\n`;
  return items.map((item, index) => `${index + 1}. ${item}`).join("\n") + "\n";
}

/**
 * Construit un protocole complet de revue systématique en français
 * (11 sections numérotées + annexes A à G), prêt à être enregistré
 * en .md et complété par l'équipe.
 */
export function buildReviewProtocolMarkdown(input: ReviewProtocolInput): string {
  const dateLabel = new Intl.DateTimeFormat("fr-FR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date());

  const lines: string[] = [];

  lines.push(`# Protocole de revue systématique de la littérature`);
  lines.push("");
  lines.push(
    `> Généré le ${dateLabel} avec MaThèse — structure dans l'esprit des recommandations PRISMA-P et du formulaire d'enregistrement PROSPERO. À compléter et à enregistrer avant le début de la sélection.`
  );
  lines.push("");
  lines.push(`## 1. Identification et enregistrement`);
  lines.push("");
  lines.push(`| Élément | Valeur |`);
  lines.push(`| --- | --- |`);
  lines.push(`| Titre | ${input.titre || "[À compléter]"} |`);
  lines.push(`| Auteurs | ${input.auteurs || "[À compléter]"} |`);
  lines.push(
    `| Identifiant PROSPERO | ${
      input.prosperoId?.trim()
        ? input.prosperoId.trim()
        : "Non renseigné — l'enregistrement du protocole sur PROSPERO (https://www.crd.york.ac.uk/prospero/) est recommandé avant le début de la sélection."
    } |`
  );
  lines.push(`| Date du protocole | ${dateLabel} |`);
  lines.push(`| Version | 1.0 |`);
  lines.push("");
  lines.push(`## 2. Justification`);
  lines.push("");
  lines.push(
    `Ce protocole est établi avant l'exécution de la revue systématique afin de garantir la transparence et la reproductibilité de la démarche, conformément aux recommandations PRISMA-P. La revue vise une synthèse exhaustive, critique et reproductible des preuves disponibles sur la question formulée ci-dessous, en réduisant les biais liés aux décisions prises a posteriori (critères d'éligibilité improvisés, sélection opportuniste des bases ou des comparaisons).`
  );
  lines.push("");
  lines.push(
    `[À compléter : contexte scientifique, lacunes identifiées dans la littérature existante et contribution attendue de la revue.]`
  );
  lines.push("");
  lines.push(`## 3. Objectifs et questions de recherche`);
  lines.push("");
  lines.push(`**Question de recherche :** ${input.question || "[À compléter]"}`);
  lines.push("");
  if (
    input.pico &&
    (input.pico.population.trim() ||
      input.pico.intervention.trim() ||
      input.pico.comparateur.trim() ||
      input.pico.outcome.trim() ||
      input.pico.studyDesign.trim())
  ) {
    lines.push(`**Cadre PICOS :**`);
    lines.push("");
    lines.push(`| Composante | Définition |`);
    lines.push(`| --- | --- |`);
    lines.push(`| P — Population | ${input.pico.population.trim() || "[Non précisée]"} |`);
    lines.push(`| I — Intervention / Exposition | ${input.pico.intervention.trim() || "[Non précisée]"} |`);
    lines.push(`| C — Comparateur | ${input.pico.comparateur.trim() || "[Non précisé]"} |`);
    lines.push(`| O — Résultats (outcomes) | ${input.pico.outcome.trim() || "[Non précisés]"} |`);
    lines.push(`| S — Design des études | ${input.pico.studyDesign.trim() || "[Non précisé]"} |`);
    lines.push("");
  }
  lines.push(`**Objectif principal :** [À compléter : objectif principal et objectifs secondaires en lien avec la question de recherche.]`);
  lines.push("");
  lines.push(`## 4. Critères d'éligibilité`);
  lines.push("");
  lines.push(`### 4.1 Critères d'inclusion`);
  lines.push("");
  lines.push(bulletList(input.criteresInclusion.map((c) => c.trim()).filter(Boolean), "[À compléter : aucun critère d'inclusion saisi.]"));
  lines.push(`### 4.2 Critères d'exclusion`);
  lines.push("");
  lines.push(bulletList(input.criteresExclusion.map((c) => c.trim()).filter(Boolean), "[À compléter : aucun critère d'exclusion saisi.]"));
  lines.push(`Les critères sont appliqués dans l'ordre : titre et résumé d'abord, texte intégral ensuite. Tout cas limite est discuté entre évaluateurs et consigné (annexe B).`);
  lines.push("");
  lines.push(`## 5. Stratégie de recherche`);
  lines.push("");
  lines.push(
    `La stratégie vise la sensibilité maximale : chaque concept de la question est traduit en descripteurs contrôlés et en termes libres, combinés par opérateurs booléens (synonymes reliés par OR entre parenthèses, concepts combinés par AND). Les limites (dates, langues, types de publications) sont appliquées comme filtres, sans opérateur NOT afin d'éviter tout silence documentaire.`
  );
  lines.push("");
  lines.push(`Les chaînes suivantes seront exécutées telles quelles et consignées dans le journal d'audit de recherche (une ligne par base) :`);
  lines.push("");
  lines.push(numberedStrategy(input.searchStrategy.map((s) => s.trim()).filter(Boolean), "[À compléter : une ligne par base interrogée et par chaîne exécutée.]"));
  lines.push(
    `Les chaînes complètes (champs interrogés, filtres, dates d'exécution, nombre de résultats par base) seront rapportées en annexe A et conformément à l'extension PRISMA-S.`
  );
  lines.push("");
  lines.push(`## 6. Processus de sélection`);
  lines.push("");
  lines.push(input.screeningProcess.trim() || "[À compléter : processus de sélection rédigé par l'équipe.]");
  lines.push("");
  lines.push(`La sélection s'effectue en deux phases : (1) criblage des titres et résumés ; (2) lecture des textes intégraux. À chaque phase :`);
  lines.push("");
  lines.push(`- les évaluateurs travaillent de manière indépendante (double criblage) ;`);
  lines.push(`- les désaccords sont résolus par un tiers évaluateur, après discussion collégiale si nécessaire ;`);
  lines.push(
    `- l'indice kappa de Cohen est calculé entre évaluateurs afin de quantifier la concordance inter-évaluateurs ; la valeur obtenue est rapportée par phase dans le rapport final (κ ≥ 0,80 : très bonne concordance ; κ < 0,60 : révision collective des règles de décision avant de poursuivre).`
  );
  lines.push(`Le diagramme de flux PRISMA 2020 (annexe E) documente les effectifs et les motifs d'exclusion à chaque étape.`);
  lines.push("");
  lines.push(`## 7. Évaluation de la qualité et des risques de biais`);
  lines.push("");
  if (input.qualityInstruments.filter((i) => i.trim()).length > 0) {
    lines.push(`La qualité méthodologique et le risque de biais de chaque étude incluse seront évalués avec les instruments suivants (références nommées, appliqués selon le design de chaque étude) :`);
    lines.push("");
    for (const instrument of input.qualityInstruments.filter((i) => i.trim())) {
      lines.push(`- ${KNOWN_INSTRUMENTS[instrument] ?? instrument}`);
    }
  } else {
    lines.push(`[À compléter : préciser l'instrument d'évaluation de la qualité retenu selon le design des études (RoB 2, ROBINS-I, NOS, AMSTAR-2, JBI, autre), ou justifier l'absence d'évaluation.]`);
  }
  lines.push("");
  lines.push(
    `Les résultats de ces évaluations seront présentés sous forme de tableaux par étude (annexe D), sans exclusion automatique sur la seule base de la qualité : les études de moindre qualité seront analysées avec une prudence explicite dans la synthèse et la discussion.`
  );
  lines.push("");
  lines.push(`## 8. Extraction des données`);
  lines.push("");
  lines.push(input.dataExtraction.trim() || "[À compléter : modalités d'extraction rédigées par l'équipe.]");
  lines.push("");
  lines.push(
    `Les données sont extraites en double par deux évaluateurs indépendants au moyen du formulaire standardisé (annexe C), après un essai pilote sur un échantillon d'études pour en vérifier la stabilité. Le formulaire couvre au minimum : références bibliographiques, design, population, intervention ou exposition, comparateur, résultats mesurés et rapportés, limites signalées par les auteurs.`
  );
  lines.push("");
  lines.push(`## 9. Synthèse des données et méta-analyse planifiée`);
  lines.push("");
  lines.push(input.synthesisPlan.trim() || "[À compléter : plan de synthèse rédigé par l'équipe.]");
  lines.push("");
  lines.push(`Plan quantitatif prévisionnel :`);
  lines.push("");
  lines.push(`- **Méta-analyse envisagée :** [À préciser : oui / non — selon l'homogénéité clinique et méthodologique des études incluses.]`);
  lines.push(`- **Mesure d'effet choisie :** [À préciser : risque relatif (RR), odds ratio (OR), différence moyenne (DM) ou différence moyenne standardisée (DMS), selon le type de données.]`);
  lines.push(
    `- **Hétérogénéité :** évaluée par la statistique I² (interprétation usuelle du manuel Cochrane : faible < 25 %, modérée 25–50 %, élevée > 50 %) ; recours au modèle à effets aléatoires en cas d'hétérogénéité substantielle, et exploration des sources d'hétérogénéité (analyses en sous-groupes, méta-régression si le nombre d'études le permet).`
  );
  lines.push(
    `- **Sans méta-analyse possible :** synthèse narrative structurée par thème, population et résultats, avec tableaux comparatifs des études incluses.`
  );
  lines.push("");
  lines.push(`## 10. Gestion des biais et rapport d'écarts`);
  lines.push("");
  lines.push(
    `- **Biais de publication :** si une méta-analyse est réalisée, risque évalué par graphique en entonnoir et tests associés, interprétés avec prudence ; complété par la recherche de littérature grise (registres d'essais, archives ouvertes, bibliographies des revues incluses).`
  );
  lines.push(`- **Biais de sélection, de mesure et d'attrition :** traités au sein des instruments de qualité retenus (section 7).`);
  lines.push(
    `- **Écarts au protocole :** toute déviation par rapport au présent document (amendement de critère, chaîne modifiée, extension de période) fera l'objet d'un rapport d'écarts daté, présenté dans le rapport final avec sa justification.`
  );
  lines.push("");
  lines.push(`## 11. Déclarations`);
  lines.push("");
  lines.push(`| Déclaration | Contenu |`);
  lines.push(`| --- | --- |`);
  lines.push(`| Financement | ${input.financement.trim() || "Aucun financement spécifique déclaré."} |`);
  lines.push(`| Conflits d'intérêts | ${input.conflits.trim() || "Aucun conflit d'intérêts déclaré."} |`);
  lines.push(
    `| Disponibilité des données | Chaînes de recherche, formulaire d'extraction et tableaux de sélection disponibles sur demande et en annexes du rapport final. |`
  );
  lines.push("");
  lines.push(`## Annexes`);
  lines.push("");
  lines.push(`### Annexe A — Chaînes de recherche complètes par base`);
  lines.push("");
  lines.push(
    `Chaîne exécutée pour chaque base interrogée, avec date d'exécution, champs interrogés, filtres appliqués et nombre de notices obtenues (copie du journal d'audit de recherche).`
  );
  lines.push("");
  lines.push(`### Annexe B — Critères d'éligibilité détaillés`);
  lines.push("");
  lines.push(`Arbre de décision appliqué à chaque phase du criblage, définitions opérationnelles et motifs d'exclusion codés.`);
  lines.push("");
  lines.push(`### Annexe C — Formulaire d'extraction des données`);
  lines.push("");
  lines.push(`Champs du formulaire standardisé, modalités de codage et règles de gestion des données manquantes.`);
  lines.push("");
  lines.push(`### Annexe D — Tableaux d'évaluation de la qualité`);
  lines.push("");
  lines.push(`Résultats de l'évaluation de la qualité et du risque de biais, par instrument et par étude incluse.`);
  lines.push("");
  lines.push(`### Annexe E — Diagramme de flux PRISMA 2020`);
  lines.push("");
  lines.push(`Identification, criblage, admissibilité et inclusion, avec effectifs détaillés à chaque étape et motifs d'exclusion.`);
  lines.push("");
  lines.push(`### Annexe F — Liste des études exclues`);
  lines.push("");
  lines.push(`Études exclues à la lecture du texte intégral, avec le motif d'exclusion codé correspondant.`);
  lines.push("");
  lines.push(`### Annexe G — Définitions et abréviations`);
  lines.push("");
  lines.push(`Définitions opérationnelles des concepts de la question de recherche et glossaire des abréviations utilisées dans le protocole.`);
  lines.push("");

  return lines.join("\n");
}
