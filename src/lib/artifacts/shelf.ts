// ═══════════════════════════════════════════════════════════════
// Étagère d'artefacts du doctorant (candidat P4, trace AO
// DEERFLOW-ANALYSIS-20261210).
//
// Documents produits par les sessions de travail — compte-rendus
// d'agent, notes manuelles, bibliographies — persistés en base
// (model Prisma AgentArtifact), listés/consultés/exportés depuis
// APInex. Le compte-rendu d'agent est construit de façon
// DÉTERMINISTE (markdown, sans LLM) à partir du transcript réel de
// la boucle : demande, réponse finale, outils consultés.
//
// CONTRAT — DÉFENSIF, JAMAIS BLOQUANT (aligné sur src/lib/ai/memory.ts) :
// toute fonction tolère l'échec (try/catch total, valeur neutre ou
// null) ; l'enregistrement TRONQUE (jamais de rejet pour taille) ;
// l'agent à outils ne doit JAMAIS échouer à cause de l'étagère.
//
// Éviction : au-delà de MAX_ARTIFACTS_ACTIVE, les artefacts les plus
// anciens sont retirés physiquement (une étagère n'est pas la mémoire
// du doctorant : les comptes-rendus sont régénérables et la suppression
// manuelle reste toujours explicite dans l'UI).
// ═══════════════════════════════════════════════════════════════

import { db } from "@/lib/db";
import type { AgentArtifact } from "@prisma/client";

// ── Garde-fous quantitatifs ──
// Plafond d'artefacts conservés (au-delà, éviction des plus anciens).
export const MAX_ARTIFACTS_ACTIVE = 100;
// Longueur max d'un titre (caractères).
export const MAX_TITLE_CHARS = 120;
// Longueur max d'un contenu (caractères) — tronqué au-delà, jamais rejeté.
export const MAX_CONTENT_CHARS = 60_000;
// Contenu minimal pour qu'un enregistrement ait un sens.
export const MIN_CONTENT_CHARS = 1;
// Seuil de taille du texte final d'un run agent pour qu'un compte-rendu
// soit construit (en dessous, la réponse tient déjà dans la bulle de chat).
export const MIN_COMPTE_RENDU_CHARS = 120;

// Types d'artefact (whitelist — toute valeur hors liste retombe sur « note »).
export const ARTIFACT_KINDS = ["compte-rendu", "note", "bibliographie"] as const;
export type ArtifactKind = (typeof ARTIFACT_KINDS)[number];
const DEFAULT_KIND: ArtifactKind = "note";

// Artefact listé (sans le contenu — la liste reste légère).
export type ArtifactListItem = Omit<AgentArtifact, "content">;

// ═══════════════════════════════════════════════════════════════
// Normalisation
// ═══════════════════════════════════════════════════════════════

/** Type valide (whitelist), repli « note ». */
export function normalizeKind(raw: unknown): ArtifactKind {
  if (typeof raw === "string") {
    const candidate = raw.trim().toLowerCase();
    if ((ARTIFACT_KINDS as readonly string[]).includes(candidate)) {
      return candidate as ArtifactKind;
    }
  }
  return DEFAULT_KIND;
}

/** Titre stocké : espaces collapés, plafonné à MAX_TITLE_CHARS, repli dérivé. */
function normalizeTitle(raw: unknown, fallback: string): string {
  const cleaned =
    typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, MAX_TITLE_CHARS) : "";
  return cleaned.length > 0 ? cleaned : fallback.replace(/\s+/g, " ").trim().slice(0, MAX_TITLE_CHARS);
}

/** Contenu stocké : tronqué proprement à MAX_CONTENT_CHARS (jamais rejeté). */
function normalizeContent(raw: unknown): string {
  const cleaned = typeof raw === "string" ? raw.trim() : "";
  if (cleaned.length <= MAX_CONTENT_CHARS) return cleaned;
  return `${cleaned.slice(0, MAX_CONTENT_CHARS - 1)}…`;
}

/**
 * Titre dérivé d'un contenu : première ligne non vide, espaces collapés,
 * plafonnée. Repli « Artefact » si rien d'exploitable.
 */
export function deriveTitle(content: string): string {
  const firstLine = content
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l.length > 0);
  const stripped = firstLine ? firstLine.replace(/^#{1,6}\s*/, "").replace(/[*_`>]/g, "") : "";
  return normalizeTitle(stripped, "Artefact");
}

// ═══════════════════════════════════════════════════════════════
// Éviction (plafond d'étagère)
// ═══════════════════════════════════════════════════════════════

/** Retire les artefacts les plus anciens au-delà du plafond. Jamais de throw. */
async function pruneOverCap(): Promise<void> {
  try {
    const over = await db.agentArtifact.count();
    if (over <= MAX_ARTIFACTS_ACTIVE) return;
    const oldest = await db.agentArtifact.findMany({
      orderBy: { createdAt: "asc" },
      take: over - MAX_ARTIFACTS_ACTIVE,
      select: { id: true },
    });
    if (oldest.length > 0) {
      await db.agentArtifact.deleteMany({
        where: { id: { in: oldest.map((a) => a.id) } },
      });
    }
  } catch (error) {
    console.warn("[artifacts] pruneOverCap ignoré :", error);
  }
}

// ═══════════════════════════════════════════════════════════════
// Écriture
// ═══════════════════════════════════════════════════════════════

/**
 * Enregistre un artefact (titre/contenu/type/source normalisés, contenu
 * tronqué au plafond, éviction des plus anciens si dépassement).
 * Jamais de throw : null à l'échec (l'appelant continue sans étagère).
 */
export async function saveArtifact(input: {
  title?: unknown;
  content: unknown;
  kind?: unknown;
  source?: unknown;
}): Promise<AgentArtifact | null> {
  const content = normalizeContent(input.content);
  if (content.length < MIN_CONTENT_CHARS) return null;
  try {
    const saved = await db.agentArtifact.create({
      data: {
        title: normalizeTitle(input.title, deriveTitle(content)),
        kind: normalizeKind(input.kind),
        content,
        charCount: content.length,
        source: input.source === "agent" ? "agent" : "manuel",
      },
    });
    await pruneOverCap();
    return saved;
  } catch (error) {
    console.warn("[artifacts] saveArtifact indisponible (ignoré) :", error);
    return null;
  }
}

// ═══════════════════════════════════════════════════════════════
// Lecture
// ═══════════════════════════════════════════════════════════════

/**
 * Liste des artefacts (métadonnées SANS contenu), les plus récents
 * d'abord, plafonnés. Jamais de throw : [] à l'échec.
 */
export async function listArtifacts(limit: number = MAX_ARTIFACTS_ACTIVE): Promise<ArtifactListItem[]> {
  try {
    return await db.agentArtifact.findMany({
      orderBy: { createdAt: "desc" },
      take: Math.max(1, Math.min(limit, MAX_ARTIFACTS_ACTIVE)),
      select: {
        id: true,
        title: true,
        kind: true,
        charCount: true,
        source: true,
        createdAt: true,
      },
    });
  } catch (error) {
    console.warn("[artifacts] listArtifacts indisponible (ignoré) :", error);
    return [];
  }
}

/** Artefact complet par id (contenu inclus). Jamais de throw : null. */
export async function getArtifact(id: string): Promise<AgentArtifact | null> {
  if (!id || typeof id !== "string") return null;
  try {
    return await db.agentArtifact.findUnique({ where: { id } });
  } catch (error) {
    console.warn("[artifacts] getArtifact indisponible (ignoré) :", error);
    return null;
  }
}

// ═══════════════════════════════════════════════════════════════
// Suppression (explicite — l'UI confirme avant chaque appel)
// ═══════════════════════════════════════════════════════════════

/** Supprime un artefact. Jamais de throw : false à l'échec. */
export async function deleteArtifact(id: string): Promise<boolean> {
  if (!id || typeof id !== "string") return false;
  try {
    await db.agentArtifact.delete({ where: { id } });
    return true;
  } catch {
    return false;
  }
}

/** Supprime tous les artefacts. Jamais de throw : 0 à l'échec. */
export async function deleteAllArtifacts(): Promise<number> {
  try {
    const result = await db.agentArtifact.deleteMany({});
    return result.count;
  } catch (error) {
    console.warn("[artifacts] deleteAllArtifacts indisponible (ignoré) :", error);
    return 0;
  }
}

// ═══════════════════════════════════════════════════════════════
// Compte-rendu d'agent (construction DÉTERMINISTE, sans LLM)
// ═══════════════════════════════════════════════════════════════

export interface CompteRenduInput {
  prompt: string;
  /** Textes de jambes relayés (blocs tool déjà strippés). */
  assistantTexts: string[];
  /** Ids d'outils appelés (répétitions comprises, ordre d'appel). */
  toolsUsed: string[];
  iterations: number;
  bilan: boolean;
}

/** Récapitulatif « outil × N » dans l'ordre de premier appel. */
function summarizeToolsUsed(toolsUsed: string[]): string[] {
  const counts = new Map<string, number>();
  for (const id of toolsUsed) {
    if (typeof id === "string" && id.trim()) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  return [...counts.entries()].map(([id, n]) => (n > 1 ? `- \`${id}\` × ${n}` : `- \`${id}\``));
}

/**
 * Construit le markdown du compte-rendu d'agent à partir du transcript
 * réel de la boucle (aucun texte généré au-delà des libellés fixes).
 */
export function buildAgentCompteRendu(input: CompteRenduInput): { title: string; content: string } {
  const prompt = (input.prompt ?? "").trim().slice(0, 4_000);
  const finalAnswer = input.assistantTexts
    .filter((t) => typeof t === "string" && t.trim().length > 0)
    .join("\n\n")
    .trim();
  const toolLines = summarizeToolsUsed(input.toolsUsed);
  const when = new Date().toLocaleString("fr-FR");
  const outcome = input.bilan
    ? `bilan final rédigé après atteinte de la borne d'itérations`
    : `réponse directe`;

  const content = [
    `# Compte-rendu d'agent`,
    "",
    `> Généré le ${when} par l'agent à outils de Ma Thèse — ${input.iterations} ${input.iterations > 1 ? "itérations" : "itération"}, ${input.toolsUsed.length} ${input.toolsUsed.length > 1 ? "appels d'outils" : "appel d'outil"}, ${outcome}.`,
    "",
    "## Demande du doctorant",
    "",
    prompt,
    "",
    "## Réponse de l'agent",
    "",
    finalAnswer,
    "",
    "## Outils consultés",
    "",
    toolLines.length > 0 ? toolLines.join("\n") : "- aucun",
    "",
    "## Sources et limites",
    "",
    "- Les références citées proviennent des outils académiques réels de l'application (OpenAlex, arXiv, HAL, vérification DOI sur 9 registres, analyse de champ, thèse du doctorant) ; le protocole de l'agent interdit toute référence inventée.",
    input.bilan
      ? "- La borne d'itérations a été atteinte : ce bilan s'appuie uniquement sur les résultats déjà obtenus — relancer l'agent pour poursuivre la recherche."
      : "- Ce compte-rendu reflète la boucle bornée complète (aucune limite atteinte).",
    "",
  ].join("\n");

  const title = normalizeTitle(
    `Compte-rendu d'agent — ${(prompt.split("\n").find((l) => l.trim()) ?? "").replace(/\s+/g, " ")}`,
    "Compte-rendu d'agent"
  );
  return { title, content };
}

/**
 * Construit puis enregistre le compte-rendu d'un run agent (source
 * « agent », type « compte-rendu »). Conditions : au moins un appel
 * d'outil et une réponse finale exploitable — les réponses sans outil
 * restent de simples messages de chat. Jamais de throw : null sinon.
 */
export async function saveAgentCompteRenduIfWorthy(input: CompteRenduInput): Promise<AgentArtifact | null> {
  const finalAnswerLength = input.assistantTexts
    .filter((t) => typeof t === "string")
    .join("\n\n").trim().length;
  if (input.toolsUsed.length === 0 || finalAnswerLength < MIN_COMPTE_RENDU_CHARS) {
    return null;
  }
  const { title, content } = buildAgentCompteRendu(input);
  return saveArtifact({ title, content, kind: "compte-rendu", source: "agent" });
}
