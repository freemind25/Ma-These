// ═══════════════════════════════════════════════════════════════
// Flashcards Scholarcy — Couche de persistance (mapping row ↔ card)
// Le champ `analysis` stocke le payload moteur complet SANS les
// champs tabulaires (sourceText, notes, folder, métadonnées) pour
// éviter toute duplication ; `rowToFlashcard` reconstitue la carte.
// ═══════════════════════════════════════════════════════════════

import { z } from "zod/v4";
import type { ScholarcyAnalyzeOptions, ScholarcyFlashcard } from "./types";
import { SCHOLARCY_DEFAULT_OPTIONS } from "./samples";

/** Schéma de sauvegarde d'une flashcard (POST /api/flashcards). */
export const flashcardSaveSchema = z.object({
  title: z.string().min(1, "Titre requis").max(400),
  authors: z.string().max(600).optional().default(""),
  year: z.string().max(12).optional().default(""),
  language: z.enum(["fr", "en"]).optional().default("fr"),
  folder: z.string().max(120).optional().default("Général"),
  notes: z.string().max(20_000).optional().default(""),
  importedDocId: z.string().max(64).optional(),
  sourceText: z.string().max(2_000_000).optional().default(""),
  wordCount: z.number().int().min(0).max(2_000_000),
  qualityScore: z.number().int().min(0).max(100),
  engineUsed: z.enum(["local", "llm"]).optional().default("local"),
  options: z.object({
    readingStyle: z.enum([
      "one_liner",
      "bulleted",
      "school",
      "general",
      "undergrad",
      "researcher",
    ]),
    highlightCount: z.number().int().min(3).max(10),
    focusTopics: z.array(z.string().max(80)).max(5),
    thirdPerson: z.boolean(),
    extractTablesAndFigures: z.boolean(),
  }),
  analysis: z.object({}).passthrough(),
});

export type FlashcardSaveInput = z.infer<typeof flashcardSaveSchema>;

/** Champs exclus du JSON `analysis` (stockés en colonnes tabulaires). */
const COLUMN_BACKED_FIELDS = new Set([
  "id",
  "createdAt",
  "title",
  "authors",
  "year",
  "language",
  "sourceText",
  "notes",
  "folder",
  "engineUsed",
  "wordCount",
  "qualityScore",
]);

function stripColumnBacked(analysis: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(analysis)) {
    if (!COLUMN_BACKED_FIELDS.has(key)) {
      out[key] = value;
    }
  }
  return out;
}

/** Données Prisma dérivées d'un payload de sauvegarde validé. */
export function saveInputToRowData(input: FlashcardSaveInput) {
  return {
    thesisId: null,
    importedDocId: input.importedDocId ?? null,
    title: input.title,
    authors: input.authors,
    year: input.year,
    language: input.language,
    folder: input.folder,
    notes: input.notes,
    sourceText: input.sourceText,
    wordCount: input.wordCount,
    qualityScore: input.qualityScore,
    options: JSON.stringify(input.options),
    analysis: JSON.stringify(stripColumnBacked(input.analysis)),
    engineUsed: input.engineUsed,
  };
}

/** Ligne Prisma minimale pour reconstitution. */
export interface FlashcardRow {
  id: string;
  thesisId: string | null;
  importedDocId: string | null;
  title: string;
  authors: string;
  year: string;
  language: string;
  folder: string;
  notes: string;
  sourceText: string;
  wordCount: number;
  qualityScore: number;
  options: string;
  analysis: string;
  engineUsed: string;
  createdAt: Date;
  updatedAt: Date;
}

/** Reconstitue une carte complète depuis une ligne Prisma. */
export function rowToFlashcard(row: FlashcardRow): ScholarcyFlashcard {
  let analysis: Record<string, unknown> = {};
  try {
    analysis = JSON.parse(row.analysis || "{}") as Record<string, unknown>;
  } catch {
    analysis = {};
  }

  return {
    ...(analysis as unknown as ScholarcyFlashcard),
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    title: row.title,
    authors: row.authors,
    year: row.year,
    language: row.language === "en" ? "en" : "fr",
    sourceText: row.sourceText,
    notes: row.notes,
    folder: row.folder,
    wordCount: row.wordCount,
    qualityScore: row.qualityScore,
    engineUsed: row.engineUsed === "llm" ? "llm" : "local",
    readingStyle:
      (analysis.readingStyle as ScholarcyFlashcard["readingStyle"]) ??
      SCHOLARCY_DEFAULT_OPTIONS.readingStyle,
    focusTopics:
      (analysis.focusTopics as string[]) ?? SCHOLARCY_DEFAULT_OPTIONS.focusTopics,
  };
}

/** Options fusionnées avec les défauts du moteur. */
export function mergeOptions(
  partial?: Partial<ScholarcyAnalyzeOptions>
): ScholarcyAnalyzeOptions {
  return { ...SCHOLARCY_DEFAULT_OPTIONS, ...partial };
}
