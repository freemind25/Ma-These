import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod/v4";
import { z } from "zod/v4";
import { db } from "@/lib/db";
import { generateManuscriptDocx, generateOverleafZip, exportManuscriptMarkdown } from "@/lib/orchestra/exports";
import type { OrchestraRunResult } from "@/lib/orchestra/types";

export const runtime = "nodejs";

// ═══════════════════════════════════════════════════════════════
// POST /api/orchestra/export — téléchargement d'un run
//   { runId, format: 'overleaf' | 'tex' | 'bib' | 'docx' | 'md' }
//   overleaf → .zip Overleaf (main.tex + references.bib + figures…)
//   tex      → LaTeX final (result.finalLatex)
//   bib      → BibTeX (result.bibtex)
//   docx     → Word OOXML généré depuis le résultat
//   md       → Markdown éditorial
// ═══════════════════════════════════════════════════════════════

const exportSchema = z.object({
  runId: z.string().min(1).max(64),
  format: z.enum(["overleaf", "tex", "bib", "docx", "md"]),
});

/** Nom de fichier sûr, ASCII, dérivé du titre du manuscrit. */
function buildFileStem(title: string): string {
  const ascii = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 60)
    .replace(/-+$/g, "");
  return ascii || "paper-orchestra-run";
}

function buildTimestamp(): string {
  return new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
}

function attachmentResponse(
  body: BodyInit,
  contentType: string,
  filename: string
): Response {
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const validated = exportSchema.parse(await request.json());

    const row = await db.orchestraRun.findUnique({
      where: { id: validated.runId },
      select: { id: true, title: true, result: true },
    });
    if (!row) {
      return NextResponse.json(
        { error: "Exécution Paper Orchestra introuvable." },
        { status: 404 }
      );
    }

    let result: OrchestraRunResult;
    try {
      result = JSON.parse(row.result || "{}") as OrchestraRunResult;
    } catch {
      return NextResponse.json(
        { error: "Résultat du run illisible (JSON corrompu)." },
        { status: 422 }
      );
    }

    const stem = buildFileStem(row.title || result.outline.title);
    const timestamp = buildTimestamp();

    switch (validated.format) {
      case "overleaf": {
        const zipBuffer = await generateOverleafZip(result);
        return attachmentResponse(
          new Uint8Array(zipBuffer),
          "application/zip",
          `${stem}-overleaf-${timestamp}.zip`
        );
      }
      case "tex": {
        return attachmentResponse(
          result.finalLatex,
          "application/x-tex",
          `${stem}-${timestamp}.tex`
        );
      }
      case "bib": {
        return attachmentResponse(
          result.bibtex,
          "application/x-bibtex",
          `references-${stem}-${timestamp}.bib`
        );
      }
      case "docx": {
        const docxBuffer = await generateManuscriptDocx(result);
        return attachmentResponse(
          new Uint8Array(docxBuffer),
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          `${stem}-${timestamp}.docx`
        );
      }
      case "md": {
        return attachmentResponse(
          exportManuscriptMarkdown(result),
          "text/markdown",
          `${stem}-${timestamp}.md`
        );
      }
      // zod garantit l'exhaustivité de l'union — cas impossible
    }
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Paramètres d'export invalides.", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("[POST /api/orchestra/export] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la génération de l'export." },
      { status: 500 }
    );
  }
}
