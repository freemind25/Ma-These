import { NextRequest, NextResponse } from "next/server";
import { z } from "zod/v4";
import { evaluateStatisticalAssumptions } from "@/lib/stats/assumptions";

export const runtime = "nodejs";

// ═══════════════════════════════════════════════════════════════
// POST /api/stats-assumptions — vérification des hypothèses
// statistiques (TÂCHE 2-e) : normalité par groupe (Anderson-Darling
// en moteur principal, D'Agostino K² en repli pour n < 8),
// homogénéité des variances (Levene / Brown-Forsythe) et arbre de
// décision du test recommandé (Student / Welch / Mann-Whitney U /
// ANOVA / ANOVA de Welch / Kruskal-Wallis).
// 100 % déterministe : calcul local pur, aucun appel IA ni réseau.
// ═══════════════════════════════════════════════════════════════

const bodySchema = z.object({
  groups: z
    .array(
      z.object({
        label: z
          .string({ error: "Le libellé du groupe doit être une chaîne de caractères." })
          .min(1, "Chaque groupe doit avoir un libellé.")
          .max(60, "Le libellé du groupe ne peut pas dépasser 60 caractères."),
        values: z
          .array(
            z.number({ error: "Chaque valeur doit être un nombre valide." }),
            { error: "Les valeurs du groupe doivent être un tableau de nombres." }
          )
          .min(3, "Chaque groupe doit contenir au moins 3 valeurs.")
          .max(5000, "Chaque groupe peut contenir au maximum 5000 valeurs."),
      }, { error: "Chaque groupe doit être un objet { label, values }." })
    )
    .min(2, "Au moins 2 groupes sont requis.")
    .max(8, "Au maximum 8 groupes peuvent être comparés."),
  alpha: z
    .union([z.literal(0.01), z.literal(0.05), z.literal(0.1)], {
      error: "alpha doit être 0.01, 0.05 ou 0.1.",
    })
    .default(0.05),
});

// POST /api/stats-assumptions — rapport complet des hypothèses
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Corps de requête JSON invalide." },
      { status: 400 }
    );
  }
  try {
    const parsed = bodySchema.parse(body);
    const report = evaluateStatisticalAssumptions(parsed.groups, parsed.alpha);
    return NextResponse.json({ data: report });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const first = error.issues[0];
      return NextResponse.json(
        {
          error: first
            ? `Données invalides : ${first.message}`
            : "Données invalides : schéma non conforme.",
        },
        { status: 400 }
      );
    }
    // Erreurs métier jetées par evaluateStatisticalAssumptions (FR)
    const message =
      error instanceof Error
        ? error.message
        : "Erreur inattendue lors du calcul des hypothèses statistiques.";
    console.error("[POST /api/stats-assumptions] Error:", error);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
