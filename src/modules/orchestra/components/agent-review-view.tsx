"use client";

// Onglet AgentReview : revues initiale (v0) et finale (vN), historique des
// itérations de raffinement avec scores d'autoraters.

import { ClipboardList } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { OrchestraRunResult } from "@/lib/orchestra/types";

import { ReviewCard } from "./review-card";

export function AgentReviewView({ result }: { result: OrchestraRunResult }) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 lg:grid-cols-2">
        <ReviewCard review={result.initialReview} label="AgentReview — v0 (brouillon brut)" />
        <ReviewCard review={result.finalReview} label="AgentReview — vN (raffiné)" />
      </div>

      <div className="rounded-md border border-border/60 p-3">
        <p className="text-sm font-semibold">
          <ClipboardList className="mr-1 inline h-4 w-4" /> Historique des raffinements (
          {result.refinementHistory.length} itérations)
        </p>
        {result.refinementHistory.length === 0 ? (
          <p className="mt-1 text-xs text-muted-foreground">
            Aucun tour de raffinement supplémentaire (maxRefinements = 1).
          </p>
        ) : (
          <div className="mt-2 max-h-96 space-y-2 overflow-y-auto pr-1">
            {result.refinementHistory.map((r) => (
              <div key={r.version} className="rounded-md bg-muted/50 p-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {r.version}
                  </Badge>
                  <span className="font-mono font-medium">{r.overallScore}/10</span>
                  <span className="font-mono text-muted-foreground">
                    Formatage {r.formattingPassScore}/100 · F1 {r.citationF1}%
                  </span>
                </div>
                {r.changesApplied.length > 0 && (
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted-foreground">
                    {r.changesApplied.slice(0, 3).map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
