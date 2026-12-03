// ═══════════════════════════════════════════════════════════════
// Ma Thèse — Figure Quality API (boucle qualité à seuil)
//
// POST /api/figure-quality
//
// Boucle qualité des figures : générer → évaluer (juge IA, score
// 0 à 10) → régénérer ou améliorer la description si le score est
// inférieur au seuil du contexte documentaire.
//
// Seuils par contexte (FIGURE_QUALITY_THRESHOLDS) :
//   poster 7.0 · thesis 7.0 · preprint 7.5 · journal 8.0 · default 7.5
//
// Principe d'intégrité : un score non exploitable (sortie IA
// illisible, score absent, non fini ou hors bornes [0, 10]) est
// renvoyé `null` — JAMAIS de score inventé. `passed` est alors
// null lui aussi, et le candidat est signalé « non exploitable »
// côté UI (badge ambre) pour relancer l'évaluation.
//
// Réponse :
//   evaluations : [{ index, score|null, verdict, suggestions, passed }]
//   best        : index du meilleur score non-null (sinon null)
//   threshold   : seuil appliqué pour le contexte demandé
//   allBelowThreshold : au moins un score non-null et tous < seuil
// ═══════════════════════════════════════════════════════════════

import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod/v4";
import { z } from "zod/v4";
import { generateText } from "@/lib/ai/zai-client";
import { FIGURE_QUALITY_THRESHOLDS } from "@/lib/figures/publication-specs";

export const runtime = "nodejs";

// ── Schéma de validation (zod) ──────────────────────────────────

const figureQualitySchema = z.object({
  description: z
    .string()
    .min(20, "La description de la figure doit contenir au moins 20 caractères.")
    .max(8000, "La description de la figure ne peut pas dépasser 8000 caractères."),
  kind: z
    .enum(["poster", "thesis", "preprint", "journal", "default"])
    .default("default"),
  candidates: z
    .array(z.string().max(8000))
    .max(3, "Au maximum 3 descriptions alternatives.")
    .optional(),
  _aiConfig: z.unknown().optional(),
});

type FigureQualityBody = z.infer<typeof figureQualitySchema>;

// ── Types de réponse ────────────────────────────────────────────

interface FigureEvaluation {
  index: number;
  score: number | null;
  verdict: string;
  suggestions: string[];
  passed: boolean | null;
}

const KIND_LABELS: Record<string, string> = {
  poster: "Poster scientifique",
  thesis: "Thèse / mémoire",
  preprint: "Prépublication (preprint)",
  journal: "Article de journal",
  default: "Générique",
};

// ── Prompts du juge IA ──────────────────────────────────────────

const JUDGE_SYSTEM_PROMPT =
  "Tu es un juge de qualité de figures scientifiques. Tu évalues la lisibilité, " +
  "l'exactitude des éléments visuels, la lisibilité des labels à taille d'impression, " +
  "l'usage de la couleur et la conformité aux normes de publication. " +
  "Tu réponds UNIQUEMENT avec un JSON valide, sans texte autour.";

function buildJudgeUserPrompt(
  kind: string,
  descriptions: string[]
): string {
  const kindLabel = KIND_LABELS[kind] ?? kind;
  const list = descriptions.map((d, i) => `[${i}] ${d}`).join("\n");
  return (
    `Contexte du document : ${kindLabel} (${kind}). Évalue chaque figure candidate sur 0 à 10 ` +
    `(7 = bonne, 8 = très bonne, publication-ready). Description(s) :\n${list}\n\n` +
    `Réponds exactement : {"evaluations":[{"index":0,"score":7.5,"verdict":"...","suggestions":["..."]}]}`
  );
}

// ── Parsing défensif de la sortie IA ────────────────────────────

interface RawEvaluation {
  index: number | null;
  score: number | null;
  verdict: string;
  suggestions: string[];
}

/** Extrait un objet JSON éventuellement noyé dans du texte/markdown. */
function extractJsonBlock(content: string): Record<string, unknown> | null {
  const match = content.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    return null;
  }
  return null;
}

/** Normalise une entrée brute du juge : score null si absent/non fini/hors [0,10]. */
function normalizeRawEvaluation(raw: unknown): RawEvaluation {
  if (!raw || typeof raw !== "object") {
    return { index: null, score: null, verdict: "", suggestions: [] };
  }
  const obj = raw as Record<string, unknown>;

  // index : null si absent ou invalide (le repli positionnel est géré par l'appelant)
  const rawIndex = Number(obj.index);
  const index =
    obj.index !== undefined && obj.index !== null && Number.isInteger(rawIndex)
      ? rawIndex
      : null;

  // score : JAMAIS de score inventé — null si illisible ou hors bornes
  const rawScore = Number(obj.score);
  const score =
    obj.score !== undefined &&
    obj.score !== null &&
    obj.score !== "" &&
    Number.isFinite(rawScore) &&
    rawScore >= 0 &&
    rawScore <= 10
      ? rawScore
      : null;

  const verdict = typeof obj.verdict === "string" ? obj.verdict : "";

  const suggestions = Array.isArray(obj.suggestions)
    ? obj.suggestions
        .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
        .slice(0, 8)
    : [];

  return { index, score, verdict, suggestions };
}

// ── POST ────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const validated: FigureQualityBody = figureQualitySchema.parse(body);

    const descriptions = [validated.description, ...(validated.candidates ?? [])];
    const threshold = FIGURE_QUALITY_THRESHOLDS[validated.kind];

    // ── 1. Appel du juge IA (côté serveur uniquement) ───────────
    let rawResponse: string;
    try {
      rawResponse = await generateText(
        buildJudgeUserPrompt(validated.kind, descriptions),
        JUDGE_SYSTEM_PROMPT
      );
    } catch (aiError) {
      const detail =
        aiError instanceof Error ? ` (${aiError.message.slice(0, 180)})` : "";
      console.error("[POST /api/figure-quality] AI error:", aiError);
      return NextResponse.json(
        { error: `Le juge IA n'a pas pu évaluer la figure. Réessayez dans quelques instants.${detail}` },
        { status: 502 }
      );
    }

    // ── 2. Parsing défensif ─────────────────────────────────────
    const parsed = extractJsonBlock(rawResponse);
    const rawEvaluations: unknown[] = Array.isArray(parsed?.evaluations)
      ? (parsed.evaluations as unknown[])
      : [];

    const normalized = rawEvaluations.map(normalizeRawEvaluation);

    // ── 3. Alignement index ↔ candidat (score null si non exploitable) ──
    const evaluations: FigureEvaluation[] = descriptions.map((_, i) => {
      const byIndex = normalized.find((e) => e.index === i);
      const byPosition = normalized[i]?.index === null ? normalized[i] : undefined;
      const chosen = byIndex ?? byPosition ?? null;
      const score = chosen ? chosen.score : null;
      const passed = score === null ? null : score >= threshold;
      return {
        index: i,
        score,
        verdict: chosen?.verdict ?? "",
        suggestions: chosen?.suggestions ?? [],
        passed,
      };
    });

    // ── 4. Agrégats : meilleur candidat + diagnostic de seuil ───
    const scored = evaluations.filter((e): e is FigureEvaluation & { score: number } =>
      e.score !== null
    );
    const best =
      scored.length > 0
        ? scored.reduce((acc, cur) => (cur.score > acc.score ? cur : acc)).index
        : null;
    const allBelowThreshold =
      scored.length > 0 && scored.every((e) => e.score < threshold);

    return NextResponse.json({
      evaluations,
      best,
      threshold,
      allBelowThreshold,
      thresholdMap: FIGURE_QUALITY_THRESHOLDS,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Requête d'évaluation de figure invalide.", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("[POST /api/figure-quality] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de l'évaluation de la qualité de la figure." },
      { status: 500 }
    );
  }
}
