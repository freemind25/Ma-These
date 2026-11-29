import { NextRequest, NextResponse } from "next/server";
import { z } from "zod/v4";
import { db } from "@/lib/db";
import { mergeOptions, saveInputToRowData } from "@/lib/flashcards/store";

export const runtime = "nodejs";

// ═══════════════════════════════════════════════════════════════
// POST /api/flashcards/restore — restauration d'une sauvegarde
// JSON de la bibliothèque (v2, S15 — pendant du format=json de
// /api/flashcards/export). Corps : { cards: FlashcardBackup[] }.
// Chaque fiche est recréée avec un nouvel identifiant ; les
// métadonnées d'analyse (passthrough) sont préservées telles
// quelles. Zéro migration Prisma (colonne analysis libre).
// ═══════════════════════════════════════════════════════════════

const MAX_RESTORE = 300;

const backupCardSchema = z.object({
  title: z.string().min(1).max(400),
  authors: z.string().max(600).optional().default(""),
  year: z.string().max(12).optional().default(""),
  language: z.string().max(2).optional().default("fr"),
  folder: z.string().max(120).optional().default("Général"),
  notes: z.string().max(20_000).optional().default(""),
  sourceText: z.string().max(2_000_000).optional().default(""),
  wordCount: z.number().int().min(0).max(2_000_000).optional().default(0),
  qualityScore: z.number().int().min(0).max(100).optional().default(0),
  engineUsed: z.string().max(8).optional().default("local"),
  createdAt: z.string().max(64).optional(),
  // Tout le reste de la fiche (synopsis, highlights, spotlight,
  // studyCards, studyDesign, references, options…) est préservé
  // via passthrough et re-stocké dans la colonne analysis.
});

const restoreSchema = z.object({
  cards: z.array(backupCardSchema.passthrough()).max(MAX_RESTORE),
});

export async function POST(request: NextRequest) {
  try {
    const validated = restoreSchema.parse(await request.json());

    if (validated.cards.length === 0) {
      return NextResponse.json(
        { error: "Aucune fiche dans la sauvegarde." },
        { status: 400 }
      );
    }

    let restored = 0;
    const titles: string[] = [];

    for (const card of validated.cards) {
      const analysis = { ...card } as Record<string, unknown>;
      delete analysis.id;
      delete analysis.createdAt;

      const options = mergeOptions({
        readingStyle: (analysis.readingStyle as never) ?? undefined,
        highlightCount: (analysis.highlightCount as number) ?? undefined,
        focusTopics: (analysis.focusTopics as string[]) ?? undefined,
        thirdPerson: (analysis.thirdPerson as boolean) ?? undefined,
        extractTablesAndFigures: (analysis.extractTablesAndFigures as boolean) ?? undefined,
      });

      await db.flashcard.create({
        data: saveInputToRowData({
          title: card.title,
          authors: card.authors,
          year: card.year,
          language: card.language === "en" ? "en" : "fr",
          folder: card.folder,
          notes: card.notes,
          sourceText: card.sourceText,
          wordCount: card.wordCount,
          qualityScore: card.qualityScore,
          engineUsed: card.engineUsed === "llm" ? "llm" : "local",
          options,
          analysis,
        }),
        select: { id: true },
      });

      restored += 1;
      titles.push(card.title);
    }

    return NextResponse.json({
      data: { restored, count: validated.cards.length, titles: titles.slice(0, 20) },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Sauvegarde invalide — format JSON flashcards attendu.", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("[POST /api/flashcards/restore] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la restauration de la bibliothèque." },
      { status: 500 }
    );
  }
}
