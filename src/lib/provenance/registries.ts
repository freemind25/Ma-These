/**
 * Registres de provenance (cycle provenance-registries).
 *
 * Portage du modèle « registries » du skill scientific-writing
 * (K-Dense-AI/claude-scientific-writer) : chaque assertion du texte
 * porte un identifiant de claim (C###) lié à des identifiants de
 * preuve (E###) avec localisation exacte ; un manifeste de cohérence
 * recense les faits numériques (unités, dénominateurs) ; une
 * déclaration d'auteur·e (CRediT) et une déclaration d'usage de l'IA
 * complètent l'ensemble.
 *
 * Séparation drafting / verification : les marqueurs en ligne
 * `[claim:C001][evidence:E001,E002]` organisent la rédaction ; la
 * vérification (ouverture effective de la source, localisation,
 * caveats) reste une tâche humaine — « A fluent sentence is not
 * evidence ».
 *
 * Ce module est 100 % déterministe et isomorphe (client + serveur).
 * Le hachage SHA-256 des claims est calculé côté serveur
 * (/api/provenance) pour ne pas dépendre de Web Crypto asynchrone.
 */

// ── Types ────────────────────────────────────────────────────────────────────

export type ProvenanceClaimStatus = "non_verifie" | "verifie";

export interface ProvenanceClaim {
  id: string; // C001, C002…
  /** Extrait tronqué (≤ 180 caractères) du texte portant le marqueur. */
  excerpt: string;
  /** Identifiants de preuve rattachés : E001, E002… */
  evidenceIds: string[];
  /** Localisation déclarée dans le texte source (offset caractères). */
  locator: string;
  status: ProvenanceClaimStatus;
  /** Hash SHA-256 du texte du claim (calculé côté serveur, sinon vide). */
  hash?: string;
}

export type ProvenanceVerification = "humaine" | "automatique" | "non_verifie";

export interface ProvenanceEvidence {
  id: string; // E001, E002…
  /** Libellé court de la source (titre, DOI, référence). */
  sourceLabel: string;
  /** Localisation exacte : page, section, tableau. */
  locator: string;
  verification: ProvenanceVerification;
}

export interface ProvenanceNumericFact {
  /** Valeur + unité capturée (« 42 % », « n = 128 »…). */
  value: string;
  /** Contexte tronqué (≤ 100 caractères) autour de la valeur. */
  context: string;
}

export interface ProvenanceConsistency {
  numericFacts: ProvenanceNumericFact[];
  issues: string[];
}

export interface ProvenanceAuthorship {
  /** Nom du/de la contributeur·rice principal·e. */
  contributor: string;
  /** Rôles CRediT (Contributor Roles Taxonomy). */
  creditRoles: string[];
  /** Déclaration d'usage de l'IA (texte libre structuré). */
  aiUsage: string;
  /** Outils IA déclarés (noms, versions si pertinent). */
  aiTools: string[];
}

export interface ProvenanceReportingCoverage {
  /** Guideline de reporting visée (CONSORT, PRISMA, STROBE…). */
  guideline: string;
  sectionsCovered: string[];
  gaps: string[];
}

export interface ProvenanceLedgerData {
  title: string;
  scope: string;
  claims: ProvenanceClaim[];
  evidences: ProvenanceEvidence[];
  consistency: ProvenanceConsistency;
  authorship: ProvenanceAuthorship;
  reportingCoverage: ProvenanceReportingCoverage;
}

// ── Rôles CRediT (Contributor Roles Taxonomy, 14 rôles officiels) ────────────

export const CREDIT_ROLES: string[] = [
  "Conceptualisation",
  "Curation des données",
  "Analyse formelle",
  "Acquisition du financement",
  "Enquête / investigation",
  "Méthodologie",
  "Administration du projet",
  "Ressources",
  "Logiciel",
  "Supervision",
  "Validation",
  "Visualisation",
  "Rédaction — version initiale",
  "Rédaction — révision & édition",
];

// ── Extraction des marqueurs ────────────────────────────────────────────────

interface RawMarker {
  id: string;
  index: number;
  kind: "claim" | "evidence";
  payload: string;
}

/** Extrait les marqueurs [claim:C###] et [evidence:E###…] d'un texte. */
function findMarkers(text: string): RawMarker[] {
  const markers: RawMarker[] = [];
  const claimRe = /\[claim\s*:\s*(C\d+)\]/gi;
  const evidenceRe = /\[evidence\s*:\s*([E\d\s,;\-–]+)\]/gi;

  let m: RegExpExecArray | null;
  while ((m = claimRe.exec(text)) !== null) {
    markers.push({ id: m[1].toUpperCase(), index: m.index, kind: "claim", payload: m[1] });
  }
  while ((m = evidenceRe.exec(text)) !== null) {
    markers.push({ id: "", index: m.index, kind: "evidence", payload: m[1] });
  }
  markers.sort((a, b) => a.index - b.index);
  return markers;
}

/** Tronque proprement un extrait à N caractères avec ellipse. */
function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : clean.slice(0, max - 1) + "…";
}

/**
 * Parse un manuscrit balisé en registres de provenance.
 * Les claims et evidences sont collectés dans l'ordre d'apparition ;
 * un marqueur evidence suivant immédiatement un claim (même segment,
 * jusqu'au prochain claim) lui est rattaché.
 */
export function parseProvenanceMarkers(text: string): {
  claims: ProvenanceClaim[];
  evidences: ProvenanceEvidence[];
  issues: string[];
} {
  const markers = findMarkers(text);
  const claims: ProvenanceClaim[] = [];
  const evidences = new Map<string, ProvenanceEvidence>();
  const issues: string[] = [];

  let currentClaim: ProvenanceClaim | null = null;

  for (const marker of markers) {
    if (marker.kind === "claim") {
      const windowStart = Math.max(0, marker.index - 120);
      const windowEnd = Math.min(text.length, marker.index + 160);
      currentClaim = {
        id: marker.id,
        excerpt: truncate(text.slice(windowStart, windowEnd), 180),
        evidenceIds: [],
        locator: `offset ${marker.index}`,
        status: "non_verifie",
      };
      claims.push(currentClaim);
    } else {
      // Marqueur evidence : rattaché au claim courant s'il existe.
      const ids = marker.payload
        .split(/[,;\s]+/)
        .map((s) => s.trim().toUpperCase())
        .filter((s) => /^E\d+$/.test(s));
      if (ids.length === 0) continue;
      for (const id of ids) {
        if (!evidences.has(id)) {
          evidences.set(id, {
            id,
            sourceLabel: "",
            locator: "",
            verification: "non_verifie",
          });
        }
      }
      if (currentClaim) {
        const target = currentClaim;
        target.evidenceIds.push(...ids.filter((id) => !target.evidenceIds.includes(id)));
      } else {
        issues.push(
          `Marqueur d'evidence (${ids.join(", ")}) trouvé avant tout claim à l'offset ${marker.index}.`
        );
      }
    }
  }

  if (claims.length === 0) {
    issues.push(
      "Aucun marqueur [claim:C###] détecté — annotez votre texte avec [claim:C001][evidence:E001] pour construire le registre."
    );
  }

  // Doublons d'ids de claim
  const seen = new Set<string>();
  for (const c of claims) {
    if (seen.has(c.id)) issues.push(`Identifiant de claim dupliqué : ${c.id}.`);
    seen.add(c.id);
  }

  return { claims, evidences: [...evidences.values()], issues };
}

// ── Faits numériques (manifeste de cohérence) ────────────────────────────────

const NUMERIC_FACT_RE =
  /(\d+(?:[.,]\d+)?)\s?(%|mg|kg|g\b|mm|cm|km|ml|n\s*=\s*\d+|p\s*[<=]\s*0?\.\d+|€|\$|USD|EUR|ans|mois|jours|heures|minutes|points|participants|échantillon)/gi;

/** Capture jusqu'à max 40 faits numériques (valeurs + unités + contexte). */
export function extractNumericFacts(text: string, max = 40): ProvenanceNumericFact[] {
  const facts: ProvenanceNumericFact[] = [];
  const re = new RegExp(NUMERIC_FACT_RE.source, NUMERIC_FACT_RE.flags);
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null && facts.length < max) {
    const start = Math.max(0, m.index - 40);
    const end = Math.min(text.length, m.index + m[0].length + 40);
    facts.push({
      value: m[0].replace(/\s+/g, " ").trim(),
      context: truncate(text.slice(start, end), 100),
    });
  }
  return facts;
}

// ── Validation du registre ───────────────────────────────────────────────────

/** Contrôles de cohérence du registre (claims ↔ evidences ↔ vérifications). */
export function validateProvenanceLedger(data: ProvenanceLedgerData): string[] {
  const issues: string[] = [];
  const evidenceIds = new Set(data.evidences.map((e) => e.id));

  for (const claim of data.claims) {
    if (claim.evidenceIds.length === 0) {
      issues.push(`Claim ${claim.id} sans evidence rattachée — « A fluent sentence is not evidence ».`);
    }
    for (const eid of claim.evidenceIds) {
      if (!evidenceIds.has(eid)) {
        issues.push(`Claim ${claim.id} référence l'evidence ${eid} qui n'existe pas dans le registre.`);
      }
    }
    if (claim.status !== "verifie") {
      // Information de traçabilité : un claim non vérifié n'est pas une faute.
      issues.push(`Claim ${claim.id} en attente de vérification humaine.`);
    }
  }

  for (const ev of data.evidences) {
    if (!ev.sourceLabel) {
      issues.push(`Evidence ${ev.id} sans libellé de source (titre, DOI, référence).`);
    }
    if (!ev.locator) {
      issues.push(`Evidence ${ev.id} sans localisation exacte (page, section, tableau).`);
    }
  }

  return issues;
}

// ── Générateur de déclaration (CRediT + usage IA) ────────────────────────────

/**
 * Génère la déclaration d'auteur·e (CRediT) et la déclaration d'usage
 * de l'IA en Markdown — format attendu par la plupart des revues et
 * écoles doctorales (inspiration COPE / ICMJE).
 */
export function buildAuthorshipDeclaration(
  authorship: ProvenanceAuthorship,
  meta: { title: string; claimCount: number; verifiedCount: number }
): string {
  const lines: string[] = [
    "# Déclaration de contribution et d'usage de l'IA",
    "",
    `**Document :** ${meta.title || "sans titre"}`,
    `**Registre :** ${meta.claimCount} claim(s), dont ${meta.verifiedCount} vérifié(s) par un humain`,
    "",
    "## Déclaration de contribution (CRediT)",
    "",
  ];
  if (authorship.contributor) {
    lines.push(
      `- **${authorship.contributor}** : ${authorship.creditRoles.length ? authorship.creditRoles.join(", ") : "rôles non renseignés"}`
    );
  } else {
    lines.push("- Contributeur non renseigné");
  }

  lines.push("", "## Déclaration d'usage de l'intelligence artificielle", "");
  if (authorship.aiTools.length > 0) {
    lines.push(`**Outils IA déclarés :** ${authorship.aiTools.join(", ")}`, "");
  }
  if (authorship.aiUsage) {
    lines.push(authorship.aiUsage, "");
  } else {
    lines.push("Usage de l'IA non détaillé — complétez la déclaration.", "");
  }

  lines.push(
    "---",
    "Conformément aux recommandations COPE et ICMJE : l'IA ne peut pas être déclarée auteur·e ;",
    "la responsabilité scientifique de chaque affirmation (claim) reste humaine et traçable via le registre.",
  );
  return lines.join("\n");
}

// ── Exports du registre ──────────────────────────────────────────────────────

/** Export Markdown complet du registre (claims, evidences, cohérence). */
export function provenanceLedgerToMarkdown(
  data: ProvenanceLedgerData,
  verifiedCount: number
): string {
  const lines: string[] = [
    `# Registre de provenance — ${data.title || "sans titre"}`,
    "",
    `**Portée :** ${data.scope} · **Claims :** ${data.claims.length} · **Evidences :** ${data.evidences.length} · **Vérifiés :** ${verifiedCount}`,
    "",
    "## Claims (assertions)",
    "",
  ];
  for (const c of data.claims) {
    lines.push(`### ${c.id} — ${c.status === "verifie" ? "vérifié" : "non vérifié"}`);
    lines.push(`> ${c.excerpt}`);
    lines.push(`- Evidences : ${c.evidenceIds.length ? c.evidenceIds.join(", ") : "aucune"}`);
    if (c.hash) lines.push(`- Hash : \`${c.hash}\``);
    lines.push(`- Localisation : ${c.locator}`, "");
  }
  lines.push("## Evidences (preuves)", "");
  if (data.evidences.length === 0) {
    lines.push("(aucune evidence enregistrée)", "");
  }
  for (const e of data.evidences) {
    lines.push(
      `- **${e.id}** — ${e.sourceLabel || "source non renseignée"} · localisation : ${e.locator || "—"} · vérification : ${e.verification}`
    );
  }
  lines.push("", "## Manifeste de cohérence (faits numériques)", "");
  if (data.consistency.numericFacts.length === 0) {
    lines.push("(aucun fait numérique capturé)", "");
  }
  for (const f of data.consistency.numericFacts.slice(0, 20)) {
    lines.push(`- \`${f.value}\` — …${f.context}…`);
  }
  if (data.consistency.issues.length > 0) {
    lines.push("", "### Points d'attention", "");
    for (const i of data.consistency.issues) lines.push(`- ${i}`);
  }
  lines.push(
    "",
    "## Déclaration d'auteur·e et d'usage de l'IA",
    "",
    buildAuthorshipDeclaration(data.authorship, {
      title: data.title,
      claimCount: data.claims.length,
      verifiedCount,
    })
  );
  return lines.join("\n");
}
