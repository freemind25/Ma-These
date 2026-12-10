// ═══════════════════════════════════════════════════════════════
// Mémoire long terme du doctorant (pattern DeerMem).
//
// Faits DURABLES et RÉUTILISABLES extraits des conversations IA (ou saisis
// manuellement), persistés en base (model Prisma MemoryFact), injectés dans
// les prompts système des flux IA, avec une API d'oubli « doux » (jamais de
// suppression physique : on pose uniquement forgottenAt).
//
// CONTRAT ABSOLU — JAMAIS BLOQUANT : la mémoire est un enrichissement
// optionnel. Toute fonction de ce module est défensive (try/catch total) et
// ne JAMAIS interrompre un flux IA : en cas d'échec, on retourne une valeur
// neutre ([] / null) et le flux appelant fonctionne exactement comme avant.
// ═══════════════════════════════════════════════════════════════

import { db } from "@/lib/db";
import { generateCompletion } from "@/lib/ai/zai-client";
import type { MemoryFact } from "@prisma/client";

// ── Garde-fous quantitatifs ──
// Plafond de faits actifs en base (au-delà, oubli doux des plus anciens).
export const MAX_FACTS_ACTIVE = 200;
// Nb max de faits extraits par une passe d'extraction LLM.
export const MAX_FACTS_PER_RUN = 8;
// Longueur max d'un fait individuel (caractères).
export const MAX_CHARS_PER_FACT = 300;
// Nb max de faits injectés dans un prompt.
export const MAX_FACTS_INJECTED = 30;
// Plafond global de caractères du bloc mémoire injecté.
export const MAX_INJECTION_CHARS = 6000;
// Nb max de tours de conversation transmis à l'extraction.
export const MAX_TURNS_FOR_EXTRACTION = 12;
// Longueur min combinée du transcript pour qu'une extraction ait un sens.
const MIN_TRANSCRIPT_CHARS = 40;
// Timeout de l'appel LLM d'extraction (ms) — bref, la mémoire est optionnelle.
const EXTRACTION_TIMEOUT_MS = 45_000;

// ── Types ──
export interface MemoryTurn {
  role: "user" | "assistant";
  content: string;
}

// ═══════════════════════════════════════════════════════════════
// Normalisation
// ═══════════════════════════════════════════════════════════════

/**
 * Clé de déduplication d'un fait : NFD, suppression des diacritiques,
 * minuscules, non-alphanumériques remplacés par des espaces, espaces
 * collapés, trim. Deux formulations équivalentes produisent la même clé.
 */
export function normKey(content: string): string {
  return content
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // diacritiques
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Tronque proprement un fait à MAX_CHARS_PER_FACT caractères. */
function truncateFact(content: string): string {
  const trimmed = content.trim();
  if (trimmed.length <= MAX_CHARS_PER_FACT) return trimmed;
  return `${trimmed.slice(0, MAX_CHARS_PER_FACT - 1)}…`;
}

// ═══════════════════════════════════════════════════════════════
// Lecture / injection
// ═══════════════════════════════════════════════════════════════

/**
 * Faits actifs (non oubliés), les plus récents d'abord.
 * Jamais de throw : retourne [] à l'échec (la mémoire n'est jamais bloquante).
 */
export async function getActiveMemoryFacts(limit: number = MAX_FACTS_ACTIVE): Promise<MemoryFact[]> {
  try {
    return await db.memoryFact.findMany({
      where: { forgottenAt: null },
      orderBy: { createdAt: "desc" },
      take: Math.max(1, Math.min(limit, MAX_FACTS_ACTIVE)),
    });
  } catch (error) {
    console.warn("[memory] getActiveMemoryFacts indisponible (ignoré) :", error);
    return [];
  }
}

/**
 * Construit le bloc mémoire à injecter dans les prompts système.
 * Retourne null si aucun fait (le prompt reste alors strictement identique).
 * Plafonds : MAX_FACTS_INJECTED faits, MAX_CHARS_PER_FACT par fait,
 * MAX_INJECTION_CHARS au global ; faits les plus récents d'abord.
 */
export function buildMemoryBlock(facts: MemoryFact[]): string | null {
  const active = (facts ?? []).filter((f) => f && f.content && !f.forgottenAt);
  if (active.length === 0) return null;

  const lines: string[] = [];
  let total = 0;
  for (const fact of active.slice(0, MAX_FACTS_INJECTED)) {
    const line = `- ${truncateFact(fact.content)}`;
    // Plafond global : on s'arrête avant de dépasser MAX_INJECTION_CHARS.
    if (total + line.length + 1 > MAX_INJECTION_CHARS) break;
    lines.push(line);
    total += line.length + 1;
  }
  if (lines.length === 0) return null;

  return [
    "<memoire_doctorant>",
    "Mémoire long terme du doctorant (faits persistés d'échanges précédents, à respecter) :",
    ...lines,
    "</memoire_doctorant>",
  ].join("\n");
}

// ═══════════════════════════════════════════════════════════════
// Écriture (manuel + extraction)
// ═══════════════════════════════════════════════════════════════

/**
 * Oubli doux au-delà du plafond : les faits actifs excédentaires (les plus
 * anciens) passent en forgottenAt. Silencieux en cas d'échec.
 */
async function enforceActiveFactsCap(): Promise<void> {
  try {
    const count = await db.memoryFact.count({ where: { forgottenAt: null } });
    if (count <= MAX_FACTS_ACTIVE) return;
    const overflow = count - MAX_FACTS_ACTIVE;
    const oldest = await db.memoryFact.findMany({
      where: { forgottenAt: null },
      orderBy: { createdAt: "asc" },
      take: overflow,
      select: { id: true },
    });
    const now = new Date();
    for (const fact of oldest) {
      await db.memoryFact.update({
        where: { id: fact.id },
        data: { forgottenAt: now },
      });
    }
  } catch (error) {
    console.warn("[memory] enforceActiveFactsCap ignoré :", error);
  }
}

/**
 * Création d'un fait manuel (depuis le panneau UI).
 * - Collision de normKey (P2002) : retourne l'extrait existant avec
 *   duplicate = true plutôt qu'une erreur.
 * - Au-delà de MAX_FACTS_ACTIVE : oubli doux des plus anciens actifs.
 * Retourne null en cas d'échec (jamais de throw).
 */
export async function persistManualFact(
  content: string,
  scope: string = "projet"
): Promise<{ fact: MemoryFact; duplicate: boolean } | null> {
  try {
    const clean = truncateFact(content);
    const key = normKey(clean);
    if (!key) return null;
    const safeScope = scope === "user" ? "user" : "projet";

    let fact: MemoryFact;
    try {
      fact = await db.memoryFact.create({
        data: { content: clean, normKey: key, scope: safeScope, source: "manuel" },
      });
    } catch (error) {
      // Collision d'unicité (P2002).
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: string }).code === "P2002"
      ) {
        const existing = await db.memoryFact.findUnique({ where: { normKey: key } });
        if (existing) {
          if (existing.forgottenAt) {
            // Réactivation explicite : l'intention MANUELLE ressuscite un fait
            // oublié (mise à jour du contenu avec la formulation fraîche).
            // L'extraction automatique, elle, ne ressuscite jamais.
            const revived = await db.memoryFact.update({
              where: { id: existing.id },
              data: { forgottenAt: null, content: clean },
            });
            return { fact: revived, duplicate: false };
          }
          return { fact: existing, duplicate: true };
        }
      }
      throw error;
    }

    await enforceActiveFactsCap();
    return { fact, duplicate: false };
  } catch (error) {
    console.warn("[memory] persistManualFact échoué (ignoré) :", error);
    return null;
  }
}

/** Oubli doux d'un fait par id → forgottenAt = now. Retourne 0/1. */
export async function forgetFact(id: string): Promise<number> {
  try {
    await db.memoryFact.update({
      where: { id },
      data: { forgottenAt: new Date() },
    });
    return 1;
  } catch (error) {
    console.warn("[memory] forgetFact ignoré :", error);
    return 0;
  }
}

/** Oubli doux de TOUS les faits actifs. Retourne le nb de faits oubliés. */
export async function forgetAllFacts(): Promise<number> {
  try {
    const result = await db.memoryFact.updateMany({
      where: { forgottenAt: null },
      data: { forgottenAt: new Date() },
    });
    return result.count;
  } catch (error) {
    console.warn("[memory] forgetAllFacts ignoré :", error);
    return 0;
  }
}

// ═══════════════════════════════════════════════════════════════
// Extraction LLM
// ═══════════════════════════════════════════════════════════════

const EXTRACTION_SYSTEM_PROMPT = [
  "Tu analysés un échange entre un doctorant et son assistant IA afin d'alimenter la mémoire long terme du doctorant.",
  "Extrais UNIQUEMENT des faits DURABLES et RÉUTILISABLES sur le doctorant et son projet de thèse :",
  "- sujet et discipline de la thèse,",
  "- contraintes institutionnelles (université, laboratoire, normes, langue, calendrier),",
  "- méthodologie retenue, corpus ou terrain d'étude,",
  "- préférences de style et de rédaction,",
  "- objectifs et état d'avancement.",
  "",
  "INTERDICTIONS ABSOLUES :",
  "- AUCUN contenu spécifique à un tour précis de la conversation (questions ponctuelles, tâches en cours, détails volatils),",
  "- AUCUNE donnée volatile (dates du jour, IDs, chiffres d'une réponse, contenus de fichiers ponctuels),",
  "- AUCUNE invention : n'extrais que ce qui est explicitement présent dans l'échange.",
  "",
  "FORMAT DE SORTIE STRICT : un tableau JSON de chaînes de caractères, RIEN d'autre.",
  "- Maximum 8 faits.",
  "- Chaque fait : une phrase autonome en français, de 300 caractères maximum, compréhensible hors contexte.",
  "- Si rien n'est digne de mémoire, retourne exactement : []",
].join("\n");

/**
 * Parse défensif de la réponse LLM : extrait le premier tableau JSON (entre
 * le premier « [ » et le dernier « ] »), filtre les entrées non-chaînes/vides,
 * tronque à MAX_CHARS_PER_FACT, limite à MAX_FACTS_PER_RUN. Échec → [].
 */
function parseExtractionResponse(raw: string): string[] {
  try {
    const start = raw.indexOf("[");
    const end = raw.lastIndexOf("]");
    if (start === -1 || end === -1 || end <= start) return [];
    const parsed: unknown = JSON.parse(raw.slice(start, end + 1));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      .map((item) => truncateFact(item))
      .slice(0, MAX_FACTS_PER_RUN);
  } catch {
    return [];
  }
}

/**
 * Extrait des faits durables d'un transcript de conversation et les
 * persiste (déduplication mécanique par normKey).
 *
 * @param existingContents contenus des faits déjà connus (actifs) — servent
 *        à exclure tout ce qui est déjà en mémoire.
 * @param turns tours user/assistant de la conversation.
 * @returns les contenus des faits nouvellement créés. Ne throw JAMAIS :
 *          tout échec (garde-fous, LLM, parse, base) retourne [].
 */
export async function extractMemoryFacts(
  existingContents: string[],
  turns: MemoryTurn[]
): Promise<string[]> {
  try {
    // 1) Garde-fous : pas d'extraction sans un transcript exploitable.
    const usableTurns = (turns ?? [])
      .filter(
        (t): t is MemoryTurn =>
          !!t &&
          (t.role === "user" || t.role === "assistant") &&
          typeof t.content === "string" &&
          t.content.trim().length > 0
      )
      .slice(-MAX_TURNS_FOR_EXTRACTION);
    const totalChars = usableTurns.reduce((sum, t) => sum + t.content.length, 0);
    if (usableTurns.length < 2 || totalChars < MIN_TRANSCRIPT_CHARS) return [];

    // 2) Appel LLM (température 0, budget token modeste, timeout court).
    const knownBlock =
      existingContents.filter((c) => typeof c === "string" && c.trim().length > 0).length > 0
        ? `\n\nFAITS DÉJÀ CONNUS (à NE PAS réextraire, même reformulés) :\n${existingContents
            .slice(0, MAX_FACTS_INJECTED)
            .map((c) => `- ${truncateFact(c)}`)
            .join("\n")}`
        : "";
    const transcript = usableTurns
      .map((t) => `${t.role === "user" ? "DOCTORANT" : "ASSISTANT"} : ${t.content.slice(0, 4_000)}`)
      .join("\n\n");

    const result = await generateCompletion({
      messages: [
        { role: "system", content: EXTRACTION_SYSTEM_PROMPT },
        {
          role: "user",
          content: `TRANSCRIPT À ANALYSER :\n\n${transcript}${knownBlock}`,
        },
      ],
      temperature: 0,
      maxTokens: 800,
      timeoutMs: EXTRACTION_TIMEOUT_MS,
      maxRetriesPerProvider: 0,
    });

    // 3) Parse défensif de la sortie JSON.
    const candidates = parseExtractionResponse(result?.content ?? "");
    if (candidates.length === 0) return [];

    // 4) Déduplication mécanique par normKey : déjà connus + doublons internes
    //    + faits oubliés (l'oubli doux est respecté : pas de résurrection).
    const knownKeys = new Set(
      existingContents.map((c) => normKey(c)).filter((k) => k.length > 0)
    );
    let forgottenKeys = new Set<string>();
    try {
      const forgotten = await db.memoryFact.findMany({
        where: { forgottenAt: { not: null } },
        select: { normKey: true },
        take: MAX_FACTS_ACTIVE,
      });
      forgottenKeys = new Set(forgotten.map((f) => f.normKey));
    } catch {
      // Lecture des oubliés impossible : la déduplication principale suffit.
    }

    const created: string[] = [];
    const seen = new Set<string>();
    for (const candidate of candidates) {
      const key = normKey(candidate);
      if (!key || seen.has(key) || knownKeys.has(key) || forgottenKeys.has(key)) continue;
      seen.add(key);
      // Upsert par normKey : création, ou mise à jour du contenu si déjà
      // présent et actif (formulation la plus récente conservée).
      const fact = await db.memoryFact.upsert({
        where: { normKey: key },
        create: { content: candidate, normKey: key, scope: "projet", source: "extraction" },
        update: { content: candidate },
      });
      created.push(fact.content);
      if (created.length >= MAX_FACTS_PER_RUN) break;
    }

    if (created.length > 0) await enforceActiveFactsCap();
    return created;
  } catch (error) {
    console.warn("[memory] extractMemoryFacts échoué (ignoré) :", error);
    return [];
  }
}

/**
 * Wrapper haut niveau : charge les faits actifs puis lance l'extraction.
 * Ne throw JAMAIS — destiné à un appel en arrière-plan non bloquant.
 */
export async function extractAndPersistFromTurns(turns: MemoryTurn[]): Promise<void> {
  try {
    const existing = await getActiveMemoryFacts(MAX_FACTS_INJECTED);
    await extractMemoryFacts(
      existing.map((f) => f.content),
      turns
    );
  } catch {
    // Silencieux total : la mémoire est un enrichissement optionnel.
  }
}
