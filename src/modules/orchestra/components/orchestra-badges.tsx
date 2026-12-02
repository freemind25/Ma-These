"use client";

// Composants partagés du module Paper Orchestra : badges P0/P1, sources,
// décision AgentReview et petites boîtes de statistiques.

import { BadgeCheck, XCircle } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { LiteraturePaper } from "@/lib/orchestra/types";

/** Libellé narratif d'un score overall /10. */
export function scoreLabel(score: number): string {
  if (score >= 8) return "Clear accept";
  if (score >= 6.5) return "Accept";
  if (score >= 5) return "Borderline";
  if (score >= 3) return "Marginal";
  return "Reject";
}

export function PriorityBadge({ priority }: { priority: LiteraturePaper["priority"] }) {
  return (
    <Badge variant={priority === "P0" ? "default" : "secondary"} className="font-mono text-[10px]">
      {priority}
    </Badge>
  );
}

const SOURCE_LABELS: Record<LiteraturePaper["source"], string> = {
  semantic_scholar: "Semantic Scholar",
  arxiv: "arXiv",
  curated: "pool curated",
};

export function SourceBadge({ source }: { source: LiteraturePaper["source"] }) {
  return (
    <Badge variant="outline" className="font-mono text-[10px]">
      {SOURCE_LABELS[source]}
    </Badge>
  );
}

export function DecisionBadge({ decision }: { decision: string }) {
  return (
    <Badge variant={decision === "Accept" ? "default" : "destructive"} className="font-mono text-[10px]">
      {decision}
    </Badge>
  );
}

/** Boîte statistique compacte (valeur en gros + libellé). */
export function StatBox({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-md bg-muted p-2 text-center">
      <p className="font-mono text-lg font-bold leading-tight">{value}</p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}

/** Ligne de revendication traçable : vérifiée ou manquante. */
export function ClaimRow({
  value,
  label,
  sourceTable,
  present,
}: {
  value: string;
  label: string;
  sourceTable: string;
  present: boolean;
}) {
  return (
    <li
      className={present ? "" : "text-red-600 dark:text-red-400"}
      aria-label={present ? "Revendication vérifiée" : "Revendication manquante"}
    >
      {present ? (
        <BadgeCheck className="mr-1 inline h-3 w-3 text-emerald-500" />
      ) : (
        <XCircle className="mr-1 inline h-3 w-3 text-red-500" />
      )}
      <span className="font-mono">{value}</span> — {label} ({sourceTable})
    </li>
  );
}
