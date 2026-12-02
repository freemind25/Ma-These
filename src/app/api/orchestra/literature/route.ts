import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod/v4";
import { z } from "zod/v4";
import { searchLiveLiterature } from "@/lib/orchestra/literature-api";

export const runtime = "nodejs";

// ═══════════════════════════════════════════════════════════════
// POST /api/orchestra/literature — aperçu de recherche live
//   Semantic Scholar Graph API (clé optionnelle) avec repli
//   automatique arXiv Atom API, filtrage strict par cutoff.
//   limite plafonnée à 10 papiers.
// ═══════════════════════════════════════════════════════════════

const literatureSchema = z.object({
  query: z.string().min(2, "Requête trop courte (min 2 caractères).").max(200),
  cutoffDate: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "cutoffDate doit être au format YYYY-MM")
    .optional(),
  limit: z.number().int().min(1).max(10).optional(),
  semanticScholarApiKey: z.string().max(200).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const validated = literatureSchema.parse(await request.json());

    const { papers, sourceUsed } = await searchLiveLiterature({
      query: validated.query,
      cutoffDate: validated.cutoffDate,
      limit: validated.limit,
      semanticScholarApiKey: validated.semanticScholarApiKey,
    });

    return NextResponse.json({ data: { papers, sourceUsed } });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Requête de recherche invalide.", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("[POST /api/orchestra/literature] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la recherche bibliographique live." },
      { status: 500 }
    );
  }
}
