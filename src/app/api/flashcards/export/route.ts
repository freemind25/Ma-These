import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rowToFlashcard } from "@/lib/flashcards/store";
import {
  buildLibrarySynthesis,
  exportBulkBibTeX,
  exportBulkMarkdown,
  exportBulkRIS,
  exportLiteratureMatrixCSV,
} from "@/lib/flashcards/exports";
import {
  exportAnkiStudyDeckTsv,
  generateExcelXlsxBuffer,
  generateWordDocxBuffer,
} from "@/lib/flashcards/office-export";
import type { CitationStyle, ScholarcyFlashcard } from "@/lib/flashcards/types";

export const runtime = "nodejs";

// ═══════════════════════════════════════════════════════════════
// GET /api/flashcards/export?format=…[&ids=a,b,c][&style=apa7…]
//   [&annotated=1][&includeRefs=1][&includeFlashcards=1]
// Export 1-clic des fiches stockées (v2 : 8 formats) :
//   md   — fiche(s) Markdown (Obsidian/Notion), séparées par « --- »
//   bib  — BibTeX dédupliqué fiche(s) + références extraites
//   ris  — RIS dédupliqué (EndNote/Zotero)
//   csv  — matrice de revue de littérature UTF-8 BOM (Excel)
//   docx — Word OOXML : fiches + bibliographie formatée (style)
//   xlsx — Excel 3 onglets : matrice, bibliographie, concepts
//   anki — deck Anki .tsv (cartes Q/R révision active)
//   json — sauvegarde complète de la bibliothèque (restaurable)
// ═══════════════════════════════════════════════════════════════

const FORMATS = {
  md: { mime: "text/markdown; charset=utf-8", ext: "md" },
  bib: { mime: "application/x-bibtex; charset=utf-8", ext: "bib" },
  ris: { mime: "application/x-research-info-systems; charset=utf-8", ext: "ris" },
  csv: { mime: "text/csv; charset=utf-8", ext: "csv" },
  anki: { mime: "text/tab-separated-values; charset=utf-8", ext: "tsv" },
  json: { mime: "application/json; charset=utf-8", ext: "json" },
  docx: {
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ext: "docx",
  },
  xlsx: {
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ext: "xlsx",
  },
} as const;

type ExportFormat = keyof typeof FORMATS;

const CITATION_STYLE_VALUES = ["apa7", "mla9", "chicago", "harvard", "ieee", "vancouver"];

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const format = (searchParams.get("format") ?? "csv") as ExportFormat;
    if (!(format in FORMATS)) {
      return NextResponse.json(
        {
          error:
            "Format non supporté — utiliser format=md, bib, ris, csv, docx, xlsx, anki ou json.",
        },
        { status: 400 }
      );
    }

    const styleParam = searchParams.get("style") ?? "apa7";
    const bibStyle = (CITATION_STYLE_VALUES.includes(styleParam)
      ? styleParam
      : "apa7") as CitationStyle;
    const annotated = searchParams.get("annotated") === "1";
    const includeRefs = searchParams.get("includeRefs") !== "0";
    const includeFlashcards = searchParams.get("includeFlashcards") !== "0";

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

    const stamp = new Date().toISOString().slice(0, 10);
    const suffix = cards.length === 1 ? `-${slugify(cards[0].title)}` : `-${cards.length}-fiches`;
    const filename = `flashcards${suffix}-${stamp}.${FORMATS[format].ext}`;

    // ── Formats binaires (Office OOXML) ─────────────────────────
    if (format === "docx" || format === "xlsx") {
      const buffer =
        format === "docx"
          ? await generateWordDocxBuffer(cards, bibStyle, {
              includeFlashcards,
              annotatedBib: annotated,
              includeCitedRefs: includeRefs,
            })
          : await generateExcelXlsxBuffer(cards, bibStyle);

      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type": FORMATS[format].mime,
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
        },
      });
    }

    // ── Formats texte ───────────────────────────────────────────
    let body: string;
    switch (format) {
      case "md":
        body = exportBulkMarkdown(cards);
        break;
      case "bib":
        body = exportBulkBibTeX(cards);
        break;
      case "ris":
        body = exportBulkRIS(cards);
        break;
      case "anki":
        body = exportAnkiStudyDeckTsv(cards);
        break;
      case "json":
        body = JSON.stringify(
          {
            kind: "thesisframe-flashcards-backup",
            version: 2,
            exportedAt: new Date().toISOString(),
            count: cards.length,
            cards,
          },
          null,
          2
        );
        break;
      case "csv":
      default:
        body = exportLiteratureMatrixCSV(cards);
        break;
    }

    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": FORMATS[format].mime,
        "Content-Disposition": `attachment; filename="${filename}"`,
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
