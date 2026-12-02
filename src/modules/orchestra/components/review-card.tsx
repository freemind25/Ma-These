"use client";

// Carte de rapport AgentReview : 7 axes (1-4), overall /10, confiance /5,
// décision, résumé, forces / faiblesses / limites et scores d'ensemble.

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { AgentReviewReport } from "@/lib/orchestra/types";

import { DecisionBadge, scoreLabel } from "./orchestra-badges";

export function ReviewCard({ review, label }: { review: AgentReviewReport; label: string }) {
  const axes: [string, number][] = [
    ["Originalité", review.scores.originality],
    ["Qualité", review.scores.quality],
    ["Clarté", review.scores.clarity],
    ["Signification", review.scores.significance],
    ["Solidité", review.scores.soundness],
    ["Présentation", review.scores.presentation],
    ["Contribution", review.scores.contribution],
  ];
  return (
    <Card className="border-border/60">
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">{label}</p>
          <div className="flex flex-wrap items-center gap-2">
            <DecisionBadge decision={review.decision} />
            <Badge variant="outline" className="font-mono text-[10px]">
              {review.scores.overall}/10 · {scoreLabel(review.scores.overall)}
            </Badge>
            <Badge variant="outline" className="font-mono text-[10px]">
              Confiance {review.scores.confidence}/5
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4">
          {axes.map(([name, val]) => (
            <div key={name} className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">{name}</span>
              <span className="font-mono font-medium">{val}/4</span>
            </div>
          ))}
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Overall</span>
            <span className="font-mono font-medium">{review.scores.overall}/10</span>
          </div>
        </div>

        {review.summary && (
          <p className="text-xs text-muted-foreground">{review.summary}</p>
        )}

        {review.ensembleOverallScores.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Ensemble 3 reviewers :{" "}
            {review.ensembleOverallScores.map((s, i) => `R${i + 1}=${s}/10`).join(" · ")} (méta-revue)
          </p>
        )}

        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-2">
            <p className="mb-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">Forces</p>
            <ul className="list-disc space-y-0.5 pl-4 text-xs">
              {review.strengths.slice(0, 5).map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-md border border-amber-500/30 bg-amber-500/5 p-2">
            <p className="mb-1 text-xs font-semibold text-amber-600 dark:text-amber-400">Faiblesses</p>
            <ul className="list-disc space-y-0.5 pl-4 text-xs">
              {review.weaknesses.slice(0, 5).map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        </div>

        {review.limitations.length > 0 && (
          <div className="rounded-md border border-border/60 p-2">
            <p className="mb-1 text-xs font-semibold">Limites relevées par la revue</p>
            <ul className="list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">
              {review.limitations.slice(0, 5).map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        )}

        {review.rubricLabel && (
          <p className="text-[11px] text-muted-foreground">Rubrique : {review.rubricLabel}</p>
        )}
      </CardContent>
    </Card>
  );
}
