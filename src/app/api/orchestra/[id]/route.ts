import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import type { OrchestraRunResult } from "@/lib/orchestra/types";

export const runtime = "nodejs";

// ═══════════════════════════════════════════════════════════════
// GET    /api/orchestra/[id] — exécution complète (result JSON parsé)
// DELETE /api/orchestra/[id] — suppression du run
// ═══════════════════════════════════════════════════════════════

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const row = await db.orchestraRun.findUnique({ where: { id } });
    if (!row) {
      return NextResponse.json(
        { error: "Exécution Paper Orchestra introuvable." },
        { status: 404 }
      );
    }

    let result: OrchestraRunResult | null = null;
    try {
      result = JSON.parse(row.result || "{}") as OrchestraRunResult;
    } catch {
      result = null;
    }

    return NextResponse.json({
      data: {
        id: row.id,
        thesisId: row.thesisId,
        title: row.title,
        templateId: row.templateId,
        language: row.language,
        engineUsed: row.engineUsed,
        modelUsed: row.modelUsed,
        config: row.config,
        overallScore: row.overallScore,
        decision: row.decision,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        result,
      },
    });
  } catch (error) {
    console.error("[GET /api/orchestra/[id]] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors du chargement de l'exécution Paper Orchestra." },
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
    const existing = await db.orchestraRun.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Exécution Paper Orchestra introuvable (ou déjà supprimée)." },
        { status: 404 }
      );
    }
    await db.orchestraRun.delete({ where: { id } });
    return NextResponse.json({ data: { id } });
  } catch (error) {
    console.error("[DELETE /api/orchestra/[id]] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la suppression de l'exécution Paper Orchestra." },
      { status: 500 }
    );
  }
}
