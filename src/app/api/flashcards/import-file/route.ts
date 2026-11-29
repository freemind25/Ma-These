import { NextRequest, NextResponse } from "next/server";
import { z } from "zod/v4";
import { db } from "@/lib/db";
import { generateScholarcyFlashcard } from "@/lib/flashcards/engine";
import { mergeOptions, saveInputToRowData } from "@/lib/flashcards/store";
import {
  DIRECT_PARSE_EXTENSIONS,
  parseDirectFile,
  type ParsedDocumentItem,
} from "@/lib/flashcards/document-parser";
import { extractDocx, extractPdf } from "@/lib/articles/extraction";
import type { ScholarcyFlashcard } from "@/lib/flashcards/types";

export const runtime = "nodejs";

// ═══════════════════════════════════════════════════════════════
// POST /api/flashcards/import-file — import direct multi-formats
// (v2, S16) : pptx, tex, html/xml, md, txt, bib (Zotero), ris
// (EndNote) parsés localement ; pdf et docx réutilisent la chaîne
// article-imports (src/lib/articles/extraction.ts) — zéro
// duplication. Un .bib/.ris peut produire PLUSIEURS fiches.
// Corps : multipart/form-data { file, folder?, save?, options? }
// ═══════════════════════════════════════════════════════════════

const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 Mo
const MAX_ITEMS = 50;
const MIN_TEXT_LENGTH = 200;

const optionsSchema = z.object({
  readingStyle: z
    .enum(["one_liner", "bulleted", "school", "general", "undergrad", "researcher"])
    .optional(),
  highlightCount: z.number().int().min(3).max(10).optional(),
  focusTopics: z.array(z.string().max(80)).max(5).optional(),
  thirdPerson: z.boolean().optional(),
  extractTablesAndFigures: z.boolean().optional(),
});

/** Découpe un buffer en items analysables selon l'extension. */
async function parseUploadedFile(
  filename: string,
  buffer: Buffer
): Promise<ParsedDocumentItem[]> {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "txt";

  // PDF / DOCX : chaîne article-imports (réutilisation, spec S16)
  if (ext === "pdf") {
    const { pages } = await extractPdf(buffer);
    const text = pages
      .join("\n\n")
      .replace(/-\n(?=[a-zà-öø-ÿ])/g, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    return [{ filename, format: "pdf", text }];
  }

  if (ext === "docx") {
    const { text } = await extractDocx(buffer);
    return [{ filename, format: "docx", text }];
  }

  // Formats directs du parseur v2
  if (DIRECT_PARSE_EXTENSIONS.includes(ext)) {
    const isBinary = ext === "pptx";
    const rawText = isBinary ? "" : buffer.toString("utf-8");
    const arrayBuffer: ArrayBuffer | null = isBinary
      ? new Uint8Array(buffer).buffer
      : null;
    return parseDirectFile(filename, arrayBuffer, rawText);
  }

  throw new Error(
    `Format non pris en charge (${ext || "?"}) — formats acceptés : pdf, docx, pptx, tex, html, xml, md, txt, bib, ris.`
  );
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Aucun fichier reçu." }, { status: 400 });
    }
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "Fichier trop volumineux (max 20 Mo)." },
        { status: 413 }
      );
    }

    const folder = String(formData.get("folder") ?? "").trim().slice(0, 120) || "Général";
    const save = ["1", "true", "yes"].includes(
      String(formData.get("save") ?? "").toLowerCase()
    );

    let parsedOptions: z.infer<typeof optionsSchema> | undefined;
    const optionsRaw = String(formData.get("options") ?? "");
    if (optionsRaw) {
      try {
        parsedOptions = optionsSchema.parse(JSON.parse(optionsRaw));
      } catch {
        return NextResponse.json(
          { error: "Options d'analyse invalides." },
          { status: 400 }
        );
      }
    }
    const options = mergeOptions(parsedOptions);

    const buffer = Buffer.from(await file.arrayBuffer());
    let items: ParsedDocumentItem[];
    try {
      items = await parseUploadedFile(file.name, buffer);
    } catch (parseError) {
      const message =
        parseError instanceof Error ? parseError.message : "Fichier illisible.";
      return NextResponse.json({ error: message }, { status: 422 });
    }

    if (items.length === 0) {
      return NextResponse.json(
        { error: "Aucune entrée analysable dans ce fichier." },
        { status: 422 }
      );
    }
    if (items.length > MAX_ITEMS) {
      items = items.slice(0, MAX_ITEMS);
    }

    const flashcards: ScholarcyFlashcard[] = [];
    const skipped: string[] = [];

    for (const item of items) {
      const text = item.text.trim();
      if (text.length < MIN_TEXT_LENGTH) {
        skipped.push(item.filename);
        continue;
      }

      const flashcard = generateScholarcyFlashcard(text, options, folder, {
        sourceFormat: item.format,
        sourceUrl: item.sourceUrl,
      });

      if (save) {
        const saved = await db.flashcard.create({
          data: saveInputToRowData({
            title: flashcard.title,
            authors: flashcard.authors,
            year: flashcard.year,
            language: flashcard.language,
            folder,
            notes: "",
            sourceText: flashcard.sourceText,
            wordCount: flashcard.wordCount,
            qualityScore: flashcard.qualityScore,
            engineUsed: flashcard.engineUsed,
            options,
            analysis: flashcard as unknown as Record<string, unknown>,
          }),
          select: { id: true },
        });
        flashcard.id = saved.id;
      }

      flashcards.push(flashcard);
    }

    if (flashcards.length === 0) {
      return NextResponse.json(
        {
          error: `Textes trop courts pour une analyse exploitable (min ${MIN_TEXT_LENGTH} caractères).${skipped.length > 0 ? ` Entrées sautées : ${skipped.join(", ").slice(0, 200)}` : ""}`,
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      data: {
        flashcards,
        items: flashcards.length,
        totalParsed: items.length,
        skipped: skipped.length,
        sourceFilename: file.name,
        saved: save,
      },
    });
  } catch (error) {
    console.error("[POST /api/flashcards/import-file] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de l'import du fichier." },
      { status: 500 }
    );
  }
}
