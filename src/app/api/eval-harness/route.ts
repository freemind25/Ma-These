// ═══════════════════════════════════════════════════════════════
// /api/eval-harness — Harnais d'éval DÉTERMINISTE (P2-7)
// ═══════════════════════════════════════════════════════════════
// POST { report, topic?, provenanceId?, sourceMode?, persist? }
//   → re-scoring déterministe du rapport (aucun juge LLM) :
//     résolution en ligne des sources (CrossRef / arXiv / GET) +
//     quatre dimensions fixes (ancrage, vérifiabilité, résolution,
//     concordance) + note A-D. Persisté dans EvalRun par défaut.
// GET sans param → 20 dernières évals (liste légère)
// GET ?id=        → fiche complète d'une éval
// DELETE ?id=     → retire une éval du registre
// ═══════════════════════════════════════════════════════════════

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod/v4";
import { db } from "@/lib/db";
import { dbErrorResponse } from "@/lib/api/db-errors";
import { evaluateReportDeterministic } from "@/lib/research/eval-harness";

export const runtime = "nodejs";

const postSchema = z.object({
  report: z
    .string()
    .min(80, "Le rapport à évaluer doit contenir au moins 80 caractères")
    .max(200_000, "Le rapport ne doit pas dépasser 200 000 caractères"),
  topic: z.string().max(500).optional(),
  provenanceId: z.string().max(64).optional(),
  sourceMode: z.enum(["web", "academic", "manual"]).optional().default("manual"),
  persist: z.boolean().optional().default(true),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = postSchema.parse(body);

    const scorecard = await evaluateReportDeterministic(validated.report);

    // Persistance — la fiche de score est l'artefact durable (pattern
    // « never end with chat-only output ») ; un échec DB n'invalide
    // pas le score renvoyé au client.
    let evalRunId: string | null = null;
    if (validated.persist) {
      try {
        const record = await db.evalRun.create({
          data: {
            provenanceId: validated.provenanceId ?? null,
            topic: (validated.topic ?? "rapport sans titre").slice(0, 500),
            sourceMode: validated.sourceMode,
            reportChars: validated.report.length,
            status: scorecard.status,
            score: scorecard.score,
            grade: scorecard.grade,
            metrics: JSON.stringify(scorecard.metrics),
            dimensions: JSON.stringify(scorecard.dimensions),
            entries: JSON.stringify(scorecard.entries),
            checks: JSON.stringify(scorecard.checks),
            summary: scorecard.summary,
          },
          select: { id: true },
        });
        evalRunId = record.id;
      } catch (err) {
        console.error("[POST /api/eval-harness] Persistance échouée :", err);
      }
    }

    return NextResponse.json({
      data: { ...scorecard, evalRunId },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Données invalides", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("[POST /api/eval-harness] Error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Erreur lors de l'évaluation déterministe";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (id) {
      const record = await db.evalRun.findUnique({ where: { id } });
      if (!record) {
        return NextResponse.json({ error: "Évaluation introuvable." }, { status: 404 });
      }
      return NextResponse.json({
        data: {
          ...record,
          metrics: JSON.parse(record.metrics || "{}"),
          dimensions: JSON.parse(record.dimensions || "{}"),
          entries: JSON.parse(record.entries || "[]"),
          checks: JSON.parse(record.checks || "[]"),
        },
      });
    }

    const runs = await db.evalRun.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        topic: true,
        sourceMode: true,
        reportChars: true,
        status: true,
        score: true,
        grade: true,
        summary: true,
        provenanceId: true,
        createdAt: true,
      },
    });
    return NextResponse.json({ data: runs });
  } catch (error) {
    console.error("[GET /api/eval-harness] Error:", error);
    return dbErrorResponse(error, "Erreur lors de la lecture des évaluations.");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Fournissez ?id=xxx" }, { status: 400 });
    }
    await db.evalRun.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE /api/eval-harness] Error:", error);
    return dbErrorResponse(error, "Erreur lors de la suppression de l'évaluation.");
  }
}
