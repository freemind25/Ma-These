import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod/v4";
import { z } from "zod/v4";
import { db } from "@/lib/db";
import { generateScholarcyFlashcard } from "@/lib/flashcards/engine";
import { compileScholarcyLlmPrompt } from "@/lib/flashcards/exports";
import { mergeOptions, saveInputToRowData } from "@/lib/flashcards/store";
import { resolveAiConfig } from "@/lib/ai/resolve-ai-config";
import { generateCompletion } from "@/lib/ai/zai-client";

export const runtime = "nodejs";

// ═══════════════════════════════════════════════════════════════
// POST /api/flashcards/analyze — analyse déterministe d'un article
//   · moteur NLP local (zéro appel IA par défaut, < 1 s)
//   · source : texte collé OU importedDocId (document déjà importé)
//   · enrich: true → remplace le résumé calibré par la sortie LLM
//     via la config IA résolue (cookie httpOnly) — repli local si échec
//   · save: true → persiste la fiche dans la bibliothèque
// ═══════════════════════════════════════════════════════════════

const analyzeSchema = z.object({
  text: z.string().max(2_000_000).optional(),
  importedDocId: z.string().max(64).optional(),
  folder: z.string().max(120).optional(),
  save: z.boolean().optional().default(false),
  enrich: z.boolean().optional().default(false),
  sourceFormat: z.string().max(24).optional(), // pdf, docx, pptx, tex, html, md, txt, url, bib, ris…
  sourceUrl: z.string().max(2_048).optional(),
  options: z
    .object({
      readingStyle: z
        .enum(["one_liner", "bulleted", "school", "general", "undergrad", "researcher"])
        .optional(),
      highlightCount: z.number().int().min(3).max(10).optional(),
      focusTopics: z.array(z.string().max(80)).max(5).optional(),
      thirdPerson: z.boolean().optional(),
      extractTablesAndFigures: z.boolean().optional(),
    })
    .optional(),
  _aiConfig: z.unknown().optional(),
});

const MIN_TEXT_LENGTH = 200;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = analyzeSchema.parse(body);
    const options = mergeOptions(validated.options);
    const folder = validated.folder?.trim() || "Général";
    const startedAt = Date.now();

    // ── Résolution du texte source ──────────────────────────────
    let sourceText = validated.text?.trim() ?? "";
    let importedDocId: string | undefined;
    let sourceLabel = "texte collé";

    if (validated.importedDocId) {
      const doc = await db.importedDoc.findUnique({
        where: { id: validated.importedDocId },
        select: { id: true, filename: true, text: true },
      });
      if (!doc) {
        return NextResponse.json(
          { error: "Document importé introuvable." },
          { status: 404 }
        );
      }
      sourceText = doc.text.trim();
      importedDocId = doc.id;
      sourceLabel = doc.filename;
    }

    if (sourceText.length < MIN_TEXT_LENGTH) {
      return NextResponse.json(
        {
          error: `Le texte est trop court pour une analyse exploitable (min ${MIN_TEXT_LENGTH} caractères). Collez un article ou sélectionnez un document importé.`,
        },
        { status: 422 }
      );
    }

    // ── Moteur local déterministe ───────────────────────────────
    const flashcard = generateScholarcyFlashcard(sourceText, options, folder, {
      sourceFormat: validated.sourceFormat ?? (validated.importedDocId ? "imported" : "md"),
      sourceUrl: validated.sourceUrl,
    });
    const compiledPrompt = compileScholarcyLlmPrompt(sourceText, options);

    // ── Enrichissement LLM optionnel (résumé calibré) ───────────
    let aiWarning: string | undefined;
    if (validated.enrich) {
      const providerConfig = resolveAiConfig(request, validated._aiConfig);
      if (!providerConfig) {
        aiWarning =
          "Aucune configuration IA active (réglez votre fournisseur dans Outils IA) — résumé local conservé.";
      } else {
        try {
          const result = await generateCompletion({
            messages: [
              {
                role: "system",
                content:
                  "Tu es un assistant d'analyse scientifique structurée (architecture Scholarcy Flashcards). Tu synthétises rigoureusement les articles sans jamais inventer de citation, statistique ou référence absente du texte source.",
              },
              { role: "user", content: compiledPrompt },
            ],
            temperature: 0.4,
            providerConfig,
          });
          flashcard.enhancedSummary = result.content;
          flashcard.engineUsed = "llm";
        } catch (aiError) {
          aiWarning =
            aiError instanceof Error
              ? `Enrichissement IA indisponible — résumé local conservé. (${aiError.message.slice(0, 180)})`
              : "Enrichissement IA indisponible — résumé local conservé.";
        }
      }
    }

    // ── Sauvegarde optionnelle ──────────────────────────────────
    if (validated.save) {
      const saved = await db.flashcard.create({
        data: saveInputToRowData({
          title: flashcard.title,
          authors: flashcard.authors,
          year: flashcard.year,
          language: flashcard.language,
          folder,
          notes: "",
          importedDocId,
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

    return NextResponse.json({
      data: {
        flashcard,
        compiledPrompt,
        durationMs: Date.now() - startedAt,
        sourceLabel,
        aiWarning,
      },
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Données d'analyse invalides.", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("[POST /api/flashcards/analyze] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de l'analyse de l'article." },
      { status: 500 }
    );
  }
}
