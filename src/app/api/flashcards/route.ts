import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod/v4";
import { db } from "@/lib/db";
import { flashcardSaveSchema, saveInputToRowData } from "@/lib/flashcards/store";

export const runtime = "nodejs";

// ═══════════════════════════════════════════════════════════════
// GET /api/flashcards — liste de la bibliothèque de flashcards
//   ?search=  — filtre plein champ (titre, auteurs, notes)
//   ?folder=  — filtre par dossier (valeur exacte)
// Le texte source (lourd) et le JSON d'analyse (chargé à l'ouverture
// d'une carte) sont exclus de la liste.
// POST /api/flashcards — enregistre une fiche analysée
// ═══════════════════════════════════════════════════════════════

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() ?? "";
    const folder = searchParams.get("folder")?.trim() ?? "";

    const rows = await db.flashcard.findMany({
      where: {
        ...(folder && folder !== "Tous" ? { folder } : {}),
        ...(search
          ? {
              OR: [
                { title: { contains: search } },
                { authors: { contains: search } },
                { notes: { contains: search } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        title: true,
        authors: true,
        year: true,
        language: true,
        folder: true,
        notes: true,
        wordCount: true,
        qualityScore: true,
        engineUsed: true,
        importedDocId: true,
        analysis: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    // Champs dérivés pour la matrice de revue (extraits du JSON d'analyse,
    // sans renvoyer le payload complet ni le texte source).
    const cards = rows.map(({ analysis, ...rest }) => {
      let matrix = { methodsSummary: "", findingsSummary: "", limitationsSummary: "" };
      try {
        const a = JSON.parse(analysis || "{}") as Record<string, unknown>;
        matrix = {
          methodsSummary: typeof a.methodsSummary === "string" ? a.methodsSummary : "",
          findingsSummary: typeof a.findingsSummary === "string" ? a.findingsSummary : "",
          limitationsSummary: typeof a.limitationsSummary === "string" ? a.limitationsSummary : "",
        };
      } catch {
        // JSON d'analyse illisible → matrice vide pour cette fiche
      }
      return { ...rest, matrix };
    });

    return NextResponse.json({ data: cards });
  } catch (error) {
    console.error("[GET /api/flashcards] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors du chargement de la bibliothèque de flashcards." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = flashcardSaveSchema.parse(body);

    const created = await db.flashcard.create({
      data: saveInputToRowData(validated),
      select: { id: true, title: true, folder: true, createdAt: true },
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Données de flashcard invalides.", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("[POST /api/flashcards] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de l'enregistrement de la flashcard." },
      { status: 500 }
    );
  }
}
