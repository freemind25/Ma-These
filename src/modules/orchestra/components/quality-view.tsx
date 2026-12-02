"use client";

// Onglet Formatage & F1 & Traçabilité : audit de conformité venue,
// métriques Citation F1 (P0 recall, orphelins, non citées) et
// traçabilité chiffrée des revendications.

import { Sigma } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { OrchestraRunResult } from "@/lib/orchestra/types";

import { ClaimRow, StatBox } from "./orchestra-badges";

function severityClass(severity: "ok" | "warning" | "error"): string {
  if (severity === "ok") return "text-emerald-600 dark:text-emerald-400";
  if (severity === "error") return "text-red-600 dark:text-red-400";
  return "text-amber-600 dark:text-amber-400";
}

export function QualityView({ result }: { result: OrchestraRunResult }) {
  const audit = result.formattingAudit;
  const f1 = result.citationF1;
  const claims = result.claimTraceability;
  const verifiedCount = claims.filter((c) => c.presentInDraft).length;
  const figureEntries = Object.entries(audit.figureAndTables);

  return (
    <div className="space-y-3">
      <div className="space-y-2 rounded-md border border-border/60 p-3">
        <p className="text-sm font-semibold">
          Audit formatage &amp; conformité venue — {audit.passScore}/100
        </p>
        <div className="grid gap-1 text-xs sm:grid-cols-3">
          <p>
            Anonymat double-aveugle :{" "}
            <span className={audit.anonymityPass ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}>
              {audit.anonymityPass ? "conforme" : "violation"}
            </span>
          </p>
          <p>
            Pages estimées : {audit.estimatedPages} / {audit.maxAllowedPages}
          </p>
          <p>
            Éléments figuratifs contrôlés : {figureEntries.length}
          </p>
        </div>
        {figureEntries.length > 0 && (
          <div className="max-h-96 space-y-1 overflow-y-auto pr-1">
            {figureEntries.map(([key, entry]) => (
              <div key={key} className="rounded-md bg-muted/50 p-2 text-xs">
                <span className="font-mono font-medium">{key}</span>{" "}
                <Badge
                  variant="outline"
                  className={
                    entry.status === "ok"
                      ? "ml-1 border-emerald-500/40 font-mono text-[10px] text-emerald-600 dark:text-emerald-400"
                      : entry.status === "fixed"
                        ? "ml-1 font-mono text-[10px]"
                        : "ml-1 border-amber-500/40 font-mono text-[10px] text-amber-600 dark:text-amber-400"
                  }
                >
                  {entry.status}
                </Badge>
                <p className="mt-0.5 text-muted-foreground">
                  {entry.detectedIssue} → {entry.suggestedFix}
                </p>
              </div>
            ))}
          </div>
        )}
        {audit.otherIssues.length > 0 && (
          <ul className="list-disc space-y-0.5 pl-5 text-xs">
            {audit.otherIssues.map((i, idx) => (
              <li key={idx} className={severityClass(i.severity)}>
                <span className="font-medium">{i.element}</span> (p. {i.page}) — {i.detectedIssue} →{" "}
                {i.suggestedFix}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-2 rounded-md border border-border/60 p-3">
        <p className="text-sm font-semibold">
          <Sigma className="mr-1 inline h-4 w-4" /> Citation F1 — rappels P0/P1 et citations orphelines
        </p>
        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          <StatBox value={`${f1.f1}%`} label="F1 global" />
          <StatBox value={`${f1.p0Recall}%`} label="P0 recall" />
          <StatBox value={`${f1.precision}%`} label="Précision" />
          <StatBox value={`${f1.recall}%`} label="Rappel" />
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          <StatBox value={`${f1.p0Cited}/${f1.p0Total}`} label="P0 citées" />
          <StatBox value={`${f1.p1Cited}/${f1.p1Total}`} label="P1 citées" />
          <StatBox value={`${f1.totalCitedInLatex}`} label="Citées dans le LaTeX" />
          <StatBox value={`${f1.totalReferencesInBib}`} label="Entrées dans le .bib" />
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-md border border-amber-500/30 bg-amber-500/5 p-2">
            <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
              Clés orphelines (citée sans entrée .bib) — {f1.orphanCitationKeys.length}
            </p>
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">
              {f1.orphanCitationKeys.join(", ") || "aucune"}
            </p>
          </div>
          <div className="rounded-md border border-amber-500/30 bg-amber-500/5 p-2">
            <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
              Entrées .bib jamais citées — {f1.uncitedBibKeys.length}
            </p>
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">
              {f1.uncitedBibKeys.join(", ") || "aucune"}
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-2 rounded-md border border-border/60 p-3">
        <p className="text-sm font-semibold">
          Traçabilité des revendications — {verifiedCount}/{claims.length} vérifiées
        </p>
        <ul className="max-h-96 list-disc space-y-0.5 overflow-y-auto pl-5 text-xs">
          {claims.map((c) => (
            <ClaimRow
              key={c.id}
              value={c.value}
              label={c.label}
              sourceTable={c.sourceTable}
              present={c.presentInDraft}
            />
          ))}
        </ul>
      </div>
    </div>
  );
}
