// ═══════════════════════════════════════════════════════════════
// /api/field-analysis — Analyse de champ sur SOURCES RÉELLES (P2-8)
// ═══════════════════════════════════════════════════════════════
// POST { question, fromYear?, toYear?, maxSources?, _aiConfig? }
//   → OpenAlex (repli CrossRef+HAL) → curation déterministe →
//     une passe LLM bornée → validation des ancres en dur →
//     trois blocs (consensus / désaccords / questions ouvertes) +
//     corpus réel renvoyé tel quel. Provenance persistée.
// ═══════════════════════════════════════════════════════════════

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod/v4";
import { resolveAiConfig } from "@/lib/ai/resolve-ai-config";
import { runFieldAnalysis } from "@/lib/research/field-analysis";

export const runtime = "nodejs";

const schema = z.object({
  question: z
    .string()
    .min(10, "La question de champ doit contenir au moins 10 caractères")
    .max(2_000, "La question ne doit pas dépasser 2 000 caractères"),
  fromYear: z.number().int().min(1900).max(2100).optional(),
  toYear: z.number().int().min(1900).max(2100).optional(),
  maxSources: z.number().int().min(6).max(15).optional(),
  _aiConfig: z.unknown().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = schema.parse(body);
    const providerConfig = resolveAiConfig(request, validated._aiConfig);

    const result = await runFieldAnalysis({
      question: validated.question,
      fromYear: validated.fromYear,
      toYear: validated.toYear,
      maxSources: validated.maxSources,
      providerConfig,
    });

    return NextResponse.json({ data: result });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Données invalides", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("[POST /api/field-analysis] Error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Erreur lors de l'analyse de champ";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
