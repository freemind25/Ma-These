import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod/v4";
import { z } from "zod/v4";
import { db } from "@/lib/db";
import { rowToFlashcard } from "@/lib/flashcards/store";

export const runtime = "nodejs";

// ═══════════════════════════════════════════════════════════════
// GET    /api/flashcards/[id] — fiche complète (sourceText inclus)
// PATCH  /api/flashcards/[id] — notes / dossier / titre
// DELETE /api/flashcards/[id] — suppression
// ═══════════════════════════════════════════════════════════════

const patchSchema = z.object({
  notes: z.string().max(20_000).optional(),
  folder: z.string().max(120).optional(),
  title: z.string().min(1).max(400).optional(),
});

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const row = await db.flashcard.findUnique({ where: { id } });
    if (!row) {
      return NextResponse.json({ error: "Flashcard introuvable." }, { status: 404 });
    }
    return NextResponse.json({ data: rowToFlashcard(row) });
  } catch (error) {
    console.error("[GET /api/flashcards/[id]] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors du chargement de la flashcard." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const validated = patchSchema.parse(await request.json());

    const updated = await db.flashcard.update({
      where: { id },
      data: {
        ...(validated.notes !== undefined ? { notes: validated.notes } : {}),
        ...(validated.folder !== undefined ? { folder: validated.folder } : {}),
        ...(validated.title !== undefined ? { title: validated.title } : {}),
      },
    });

    return NextResponse.json({
      data: { id: updated.id, notes: updated.notes, folder: updated.folder, title: updated.title },
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Données invalides.", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("[PATCH /api/flashcards/[id]] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour de la flashcard." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await db.flashcard.delete({ where: { id } });
    return NextResponse.json({ data: { id } });
  } catch (error) {
    console.error("[DELETE /api/flashcards/[id]] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la suppression de la flashcard (ou fiche déjà absente)." },
      { status: 500 }
    );
  }
}
