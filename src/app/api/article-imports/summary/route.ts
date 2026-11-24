import { NextRequest, NextResponse } from "next/server";
import { z } from "zod/v4";
import { db } from "@/lib/db";
import { enqueueJob } from "@/lib/jobs/queue";

export const runtime = "nodejs";

// ═══════════════════════════════════════════════════════════════
// POST /api/article-imports/summary — lancer un résumé fenêtré
// (pattern RLM) sur un document importé. Asynchrone via la file de
// tâches : N fenêtres × passe LLM + consolidation.
//   · garde anti-empilement : un seul job de résumé actif PAR document
//   · progression par fenêtre visible via GET
// GET ?importedDocId= — état du dernier job de résumé du document
//   (statut, progression par fenêtre, résultat ou erreur lisible)
// ═══════════════════════════════════════════════════════════════

const createSchema = z.object({
  importedDocId: z.string().min(1, "importedDocId requis"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = createSchema.parse(body);

    const doc = await db.importedDoc.findUnique({
      where: { id: validated.importedDocId },
      select: { id: true, filename: true, text: true },
    });
    if (!doc) {
      return NextResponse.json({ error: "Document importé introuvable." }, { status: 404 });
    }
    if (doc.text.trim().length < 400) {
      return NextResponse.json(
        { error: "Le document ne contient pas assez de texte à résumer (extraction vide ou trop courte)." },
        { status: 422 }
      );
    }

    // Garde anti-empilement PAR document : un seul résumé actif par doc
    // (les documents différents peuvent être résumés en parallèle — le
    // worker est séquentiel de toute façon).
    const inFlight = await db.job.findFirst({
      where: {
        type: "article-import-summary",
        status: { in: ["pending", "running"] },
        payload: { contains: doc.id },
      },
      select: { id: true },
    });
    if (inFlight) {
      return NextResponse.json(
        {
          error: "Un résumé est déjà en cours pour ce document — attendez sa fin ou consultez sa progression.",
          jobId: inFlight.id,
        },
        { status: 409 }
      );
    }

    const job = await enqueueJob("article-import-summary", {
      importedDocId: doc.id,
    });

    return NextResponse.json(
      {
        data: {
          jobId: job.id,
          status: job.status,
          note: "Résumé fenêtré lancé — progression visible dans la carte du document (une passe LLM par fenêtre de ~6 000 caractères, puis consolidation).",
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Données invalides", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("[POST /api/article-imports/summary] Error:", error);
    return NextResponse.json({ error: "Erreur lors du lancement du résumé fenêtré." }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const importedDocId = searchParams.get("importedDocId");
    if (!importedDocId) {
      return NextResponse.json({ error: "Fournissez ?importedDocId=xxx" }, { status: 400 });
    }
    const job = await db.job.findFirst({
      where: {
        type: "article-import-summary",
        payload: { contains: importedDocId },
      },
      orderBy: { createdAt: "desc" },
    });
    if (!job) {
      return NextResponse.json({ data: null });
    }
    let result: unknown = null;
    if (job.result) {
      try {
        result = JSON.parse(job.result);
      } catch {
        result = job.result;
      }
    }
    return NextResponse.json({
      data: {
        id: job.id,
        type: job.type,
        status: job.status,
        progress: job.progress,
        progressNote: job.progressNote,
        error: job.error,
        attempts: job.attempts,
        createdAt: job.createdAt,
        startedAt: job.startedAt,
        finishedAt: job.finishedAt,
        result,
      },
    });
  } catch (error) {
    console.error("[GET /api/article-imports/summary] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la lecture de l'état du résumé." },
      { status: 500 }
    );
  }
}
