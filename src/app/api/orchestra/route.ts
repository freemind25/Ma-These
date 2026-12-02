import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod/v4";
import { z } from "zod/v4";
import { db } from "@/lib/db";
import { resolveAiConfig } from "@/lib/ai/resolve-ai-config";
import { generateCompletion } from "@/lib/ai/zai-client";
import { runPaperOrchestraPipeline } from "@/lib/orchestra/pipeline";
import { parseExperimentalTables } from "@/lib/orchestra/table-plot-agent";
import { runOutlineAgentLocal } from "@/lib/orchestra/outline-agent";
import { searchLiveLiterature } from "@/lib/orchestra/literature-api";
import type { LiteraturePaper, OrchestraRunResult } from "@/lib/orchestra/types";

export const runtime = "nodejs";

// ═══════════════════════════════════════════════════════════════
// GET  /api/orchestra — liste des exécutions Paper Orchestra
//   ?thesisId= — filtre par thèse associée (optionnel)
//   Métadonnées uniquement (le JSON de résultat complet est servi
//   par /api/orchestra/[id]). Tri createdAt desc, limite 30.
// POST /api/orchestra — exécute le pipeline multi-agents déterministe
//   outline → littérature → figures → rédaction v0 → raffinements
//   v1..vN (autoraters) → comparaison SxS, puis persiste le run.
//   liveLiterature: true → requêtes Semantic Scholar / arXiv sur les
//   directions de recherche de l'outline (max 3 requêtes, 6 papiers
//   chacune, dédupliquées par citationKey).
//   enrichAi: true → réécrit abstractText + sxsComparison.summaryVerdict
//   via la config IA résolue (cookie httpOnly) ; tout échec retombe
//   silencieusement sur le résultat déterministe (engineUsed 'local').
// ═══════════════════════════════════════════════════════════════

const orchestraConfigSchema = z.object({
  templateId: z
    .enum(["cvpr2025", "iclr2025", "neurips2025", "ieee_tpami", "acl2025"])
    .default("cvpr2025"),
  researchCutoff: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "researchCutoff doit être au format YYYY-MM")
    .default("2025-06"),
  usePlotting: z.boolean().default(true),
  plottingMaxCriticRounds: z.number().int().min(1).max(3).default(2),
  maxRefinements: z.number().int().min(1).max(3).default(2),
  language: z.enum(["fr", "en"]).default("fr"),
  anonymize: z.boolean().default(true),
  liveLiteratureSearch: z.boolean().default(false),
  authorLine: z.string().max(200).default(""),
});

const postSchema = z.object({
  ideaMd: z.string().min(40, "idea.md trop court (min 40 caractères).").max(200_000),
  experimentalLogMd: z
    .string()
    .min(40, "experimental_log.md trop court (min 40 caractères).")
    .max(400_000),
  config: orchestraConfigSchema,
  liveLiterature: z.boolean().optional().default(false),
  semanticScholarApiKey: z.string().max(200).optional(),
  enrichAi: z.boolean().optional().default(false),
  thesisId: z.string().max(64).optional(),
  _aiConfig: z.unknown().optional(),
});

const MAX_LIVE_QUERIES = 3;
const MAX_PAPERS_PER_QUERY = 6;

/** Extraction tolérante du premier objet JSON d'une réponse LLM. */
function extractJsonBlock(content: string): Record<string, unknown> | null {
  const trimmed = content.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // repli : première séquence {...} équilibrée
  }
  const match = trimmed.match(/\{[\s\S]*\}/);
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

/** Prompt d'enrichissement IA (réécriture du résumé + verdict SxS). */
function buildEnrichUserPrompt(result: OrchestraRunResult): string {
  const isFr = result.config.language === "fr";
  if (isFr) {
    return `Tu réécris deux courts textes d'un manuscrit scientifique (${result.template.name}, cutoff ${result.config.researchCutoff}).

TITRE : ${result.outline.title}

RÉSUMÉ ACTUEL :
${result.abstractText}

VERDICT SXS ACTUEL :
${result.sxsComparison.summaryVerdict}

CONTRAINTES :
- Conserve toutes les métriques chiffrées et revendications à l'identique (aucune invention).
- Style académique fluide et précis, en français.
- summaryVerdict : 1 à 2 phrases synthétiques sur la progression v0 → version finale.

Réponds UNIQUEMENT avec un JSON strict :
{"abstract": "...", "summaryVerdict": "..."}`;
  }
  return `You are rewriting two short texts of a scientific manuscript (${result.template.name}, cutoff ${result.config.researchCutoff}).

TITLE: ${result.outline.title}

CURRENT ABSTRACT:
${result.abstractText}

CURRENT SXS VERDICT:
${result.sxsComparison.summaryVerdict}

CONSTRAINTS:
- Keep every numerical metric and claim strictly identical (no invention).
- Fluent, precise academic register, in English.
- summaryVerdict: 1-2 concise sentences on the v0 → final version progression.

Reply with STRICT JSON only:
{"abstract": "...", "summaryVerdict": "..."}`;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const thesisId = searchParams.get("thesisId")?.trim() ?? "";

    const runs = await db.orchestraRun.findMany({
      where: thesisId ? { thesisId } : {},
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        title: true,
        templateId: true,
        language: true,
        engineUsed: true,
        overallScore: true,
        decision: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ data: runs });
  } catch (error) {
    console.error("[GET /api/orchestra] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors du chargement des exécutions Paper Orchestra." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = postSchema.parse(body);
    const startedAt = Date.now();

    // ── 1. Littérature live optionnelle (Semantic Scholar / arXiv) ──
    const liveExternalPapers: LiteraturePaper[] = [];
    if (validated.liveLiterature) {
      const tables = parseExperimentalTables(validated.experimentalLogMd);
      const outline = runOutlineAgentLocal({
        ideaMd: validated.ideaMd,
        experimentalLogMd: validated.experimentalLogMd,
        tables,
        config: validated.config,
      });
      const directions = outline.introRelatedWorkPlan.introductionStrategy.searchDirections.slice(
        0,
        MAX_LIVE_QUERIES
      );
      const seenKeys = new Set<string>();
      for (const query of directions) {
        const { papers } = await searchLiveLiterature({
          query,
          cutoffDate: validated.config.researchCutoff,
          limit: MAX_PAPERS_PER_QUERY,
          semanticScholarApiKey: validated.semanticScholarApiKey,
        });
        for (const paper of papers) {
          if (!seenKeys.has(paper.citationKey)) {
            seenKeys.add(paper.citationKey);
            liveExternalPapers.push(paper);
          }
        }
      }
    }

    // ── 2. Pipeline multi-agents déterministe ─────────────────────
    const result: OrchestraRunResult = runPaperOrchestraPipeline({
      ideaMd: validated.ideaMd,
      experimentalLogMd: validated.experimentalLogMd,
      config: validated.config,
      liveExternalPapers,
    });

    // ── 3. Enrichissement IA optionnel (résumé + verdict SxS) ─────
    let engineUsed: "local" | "llm" = "local";
    let modelUsed = "PaperOrchestra Local Multi-Agent Engine";
    let aiWarning: string | undefined;

    if (validated.enrichAi) {
      const providerConfig = resolveAiConfig(request, validated._aiConfig);
      if (!providerConfig) {
        aiWarning =
          "Aucune configuration IA active (réglez votre fournisseur dans Outils IA) — moteur local conservé.";
      } else {
        try {
          const completion = await generateCompletion({
            messages: [
              {
                role: "system",
                content:
                  "Tu es un éditeur scientifique rigoureux. Tu réécris des textes académiques sans jamais inventer de citation, métrique ou référence absente du contenu fourni. Tu réponds exclusivement en JSON valide.",
              },
              { role: "user", content: buildEnrichUserPrompt(result) },
            ],
            temperature: 0.4,
            providerConfig,
          });
          const parsed = extractJsonBlock(completion.content);
          const abstract = typeof parsed?.abstract === "string" ? parsed.abstract : null;
          const verdict = typeof parsed?.summaryVerdict === "string" ? parsed.summaryVerdict : null;
          if (abstract && verdict) {
            result.abstractText = abstract;
            result.sxsComparison = { ...result.sxsComparison, summaryVerdict: verdict };
            engineUsed = "llm";
            modelUsed = completion.model;
          } else {
            aiWarning =
              "Sortie IA illisible (JSON attendu) — résultats déterministes conservés.";
          }
        } catch (aiError) {
          aiWarning =
            aiError instanceof Error
              ? `Enrichissement IA indisponible — résultats déterministes conservés. (${aiError.message.slice(0, 180)})`
              : "Enrichissement IA indisponible — résultats déterministes conservés.";
        }
      }
    }

    result.engineUsed = engineUsed;
    result.modelUsed = modelUsed;

    // ── 4. Persistance Prisma (result JSON complet + dénormalisés) ─
    const runId = crypto.randomUUID();
    result.runId = runId;

    const created = await db.orchestraRun.create({
      data: {
        id: runId,
        thesisId: validated.thesisId,
        title: result.outline.title.slice(0, 400),
        templateId: validated.config.templateId,
        language: validated.config.language,
        engineUsed,
        modelUsed,
        config: JSON.stringify(validated.config),
        result: JSON.stringify(result),
        overallScore: Math.round(result.finalReview.scores.overall),
        decision: result.finalReview.decision,
      },
      select: { id: true, createdAt: true },
    });

    return NextResponse.json(
      {
        data: {
          ...result,
          runId: created.id,
          durationMs: Date.now() - startedAt,
          aiWarning,
          livePapersFetched: liveExternalPapers.length,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Données Paper Orchestra invalides.", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("[POST /api/orchestra] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de l'exécution du pipeline Paper Orchestra." },
      { status: 500 }
    );
  }
}
