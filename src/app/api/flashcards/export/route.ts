import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rowToFlashcard } from "@/lib/flashcards/store";
import {
  buildLibrarySynthesis,
  exportFlashcardMarkdown,
  exportLiteratureMatrixCSV,
  exportReferencesBibTeX,
  exportReferencesRIS,
} from "@/lib/flashcards/exports";
import type { ScholarcyFlashcard } from "@/lib/flashcards/types";

export const runtime = "nodejs";

// ═══════════════════════════════════════════════════════════════
// GET /api/flashcards/export?format=md|bib|ris|csv[&ids=a,b,c]
// Export 1-clic des fiches stockées :
//   md  — fiche(s) Markdown (Obsidian/Notion), séparées par « --- »
//   bib — BibTeX de la fiche + références extraites
//   ris — RIS (EndNote/Zotero)
//   csv — matrice de revue de littérature UTF-8 BOM (Excel)
// ═══════════════════════════════════════════════════════════════

const FORMATS = {
  md: { mime: "text/markdown; charset=utf-8", ext: "md" },
  bib: { mime: "application/x-bibtex; charset=utf-8", ext: "bib" },
  ris: { mime: "application/x-research-info-systems; charset=utf-8", ext: "ris" },
  csv: { mime: "text/csv; charset=utf-8", ext: "csv" },
} as const;

type ExportFormat = keyof typeof FORMATS;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const format = (searchParams.get("format") ?? "csv") as ExportFormat;
    if (!(format in FORMATS)) {
      return NextResponse.json(
        { error: "Format non supporté — utiliser format=md, bib, ris ou csv." },
        { status: 400 }
      );
    }

    const idsParam = searchParams.get("ids")?.trim() ?? "";
    const ids = idsParam
      ? idsParam.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 200)
      : [];

    const rows = await db.flashcard.findMany({
      where: ids.length > 0 ? { id: { in: ids } } : {},
      orderBy: { createdAt: "desc" },
      take: 200,
    });

    if (rows.length === 0) {
      return NextResponse.json(
        { error: "Aucune flashcard à exporter (bibliothèque vide ou identifiants inconnus)." },
        { status: 404 }
      );
    }

    const cards: ScholarcyFlashcard[] = rows.map(rowToFlashcard);

    let body: string;
    switch (format) {
      case "md":
        body = cards.map(exportFlashcardMarkdown).join("\n\n---\n\n");
        break;
      case "bib":
        body = cards.map(exportReferencesBibTeX).join("\n");
        break;
      case "ris":
        body = cards.map(exportReferencesRIS).join("\n");
        break;
      case "csv":
      default:
        body = exportLiteratureMatrixCSV(cards);
        break;
    }

    const stamp = new Date().toISOString().slice(0, 10);
    const suffix = cards.length === 1 ? `-${slugify(cards[0].title)}` : `-${cards.length}-fiches`;

    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": FORMATS[format].mime,
        "Content-Disposition": `attachment; filename="flashcards${suffix}-${stamp}.${FORMATS[format].ext}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[GET /api/flashcards/export] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la génération de l'export." },
      { status: 500 }
    );
  }
}

/** Export texte brut de la synthèse de revue (inline, pour copie dans l'app). */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { ids?: string[] };
    const ids = Array.isArray(body.ids) ? body.ids.slice(0, 200) : [];

    const rows = await db.flashcard.findMany({
      where: ids.length > 0 ? { id: { in: ids } } : {},
      orderBy: { createdAt: "desc" },
      take: 200,
      select: { id: true },
    });

    if (rows.length === 0) {
      return NextResponse.json(
        { error: "Aucune flashcard disponible pour la synthèse." },
        { status: 404 }
      );
    }

    const cards = await db.flashcard
      .findMany({ where: { id: { in: rows.map((r) => r.id) } } })
      .then((found) => found.map(rowToFlashcard));

    return NextResponse.json({
      data: { synthesis: buildLibrarySynthesis(cards), count: cards.length },
    });
  } catch (error) {
    console.error("[POST /api/flashcards/export] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la synthèse de la revue." },
      { status: 500 }
    );
  }
}

function slugify(title: string): string {
  return (
    title
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 42) || "fiche"
  );
}
