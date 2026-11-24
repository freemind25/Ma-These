// ═══════════════════════════════════════════════════════════════
// Ma Thèse — Provenance de recherche (sidecar persisté)
// (inspiration : agent Feynman, MIT — outputs/<slug>.provenance.md)
// ═══════════════════════════════════════════════════════════════
// Chez Feynman, chaque sortie de /deepresearch et /lit s'accompagne d'un
// sidecar .provenance.md : date, sources consultées / acceptées /
// rejetées, statut de vérification (PASS / PASS WITH NOTES / BLOCKED),
// artefacts intermédiaires. Ici le sidecar est PERSISTÉ EN BASE
// (ResearchProvenance) — pattern « never end with chat-only output » :
// un run bloqué laisse quand même une trace BLOCKED.
// Vocabulaire d'honnêteté (règle AGENTS.md de Feynman) : les statuts
// verified / unverified / blocked / inferred ne sont utilisés que s'ils
// correspondent à l'état réel des contrôles ; le tableau `checks` de
// l'audit enregistre QUOI a été contrôlé et COMMENT.
// Serveur uniquement.
// ═══════════════════════════════════════════════════════════════

import { db } from "@/lib/db";

// ── Types ────────────────────────────────────────────────────────

export type ProvenanceStatus = "PASS" | "PASS_WITH_NOTES" | "BLOCKED";

export interface ProvenanceSource {
  id?: string;
  label: string;
  url?: string;
  doi?: string;
  reason?: string;
  score?: number;
}

export interface WriteProvenanceInput {
  topic: string;
  slug?: string;
  jobId?: string;
  sourceMode: "web" | "academic";
  provider?: string;
  rounds?: number;
  status: ProvenanceStatus;
  sourcesConsulted?: ProvenanceSource[];
  sourcesAccepted?: ProvenanceSource[];
  sourcesRejected?: ProvenanceSource[];
  verification?: Record<string, unknown>;
  meta?: Record<string, unknown>;
}

export interface WriteProvenanceOutcome {
  ok: boolean;
  id?: string;
  error?: string;
}

// ── Slug (conventions Feynman : AGENTS.md « File naming ») ───────

const FILLER_WORDS = new Set([
  "the", "a", "an", "of", "de", "du", "des", "la", "le", "les", "et",
  "pour", "sur", "dans", "en", "au", "aux", "à", "vers", "etude", "analyse",
]);

/**
 * Slug court dérivé du sujet : minuscule, traits d'union, mots vides
 * retirés, ≤ 5 mots — ex. « cloud-sandbox-pricing ». Utilisé pour grouper
 * les artefacts d'un même run (provenance, rapports, exports).
 */
export function deriveSlug(topic: string): string {
  const slug = topic
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !FILLER_WORDS.has(t))
    .slice(0, 5)
    .join("-");
  return slug || "recherche";
}

// ── Écriture du sidecar ──────────────────────────────────────────

/**
 * Persiste la provenance d'un run de recherche. Ne JAMAIS faire échouer
 * le pipeline : un problème DB est consigné et renvoyé — le rapport reste
 * utilisable, la provenance est simplement perdue (et signalée).
 */
export async function writeResearchProvenance(
  input: WriteProvenanceInput
): Promise<WriteProvenanceOutcome> {
  try {
    const record = await db.researchProvenance.create({
      data: {
        topic: input.topic.slice(0, 5_000),
        slug: input.slug ?? deriveSlug(input.topic),
        jobId: input.jobId,
        sourceMode: input.sourceMode,
        provider: input.provider,
        rounds: input.rounds ?? 0,
        status: input.status,
        sourcesConsulted: JSON.stringify(input.sourcesConsulted ?? []),
        sourcesAccepted: JSON.stringify(input.sourcesAccepted ?? []),
        sourcesRejected: JSON.stringify(input.sourcesRejected ?? []),
        verification: JSON.stringify(input.verification ?? {}),
        meta: JSON.stringify(input.meta ?? {}),
      },
      select: { id: true },
    });
    return { ok: true, id: record.id };
  } catch (err) {
    console.error("[provenance] Échec de persistance :", err);
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

// ── Lecture (API / debug) ────────────────────────────────────────

export async function getResearchProvenance(id: string) {
  const record = await db.researchProvenance.findUnique({ where: { id } });
  if (!record) return null;
  return {
    ...record,
    sourcesConsulted: JSON.parse(record.sourcesConsulted || "[]"),
    sourcesAccepted: JSON.parse(record.sourcesAccepted || "[]"),
    sourcesRejected: JSON.parse(record.sourcesRejected || "[]"),
    verification: JSON.parse(record.verification || "{}"),
    meta: JSON.parse(record.meta || "{}"),
  };
}
