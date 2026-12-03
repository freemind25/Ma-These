"use client";

// ═══════════════════════════════════════════════════════════════
// Gate de complétion — checklist finale avant clôture d'un run
// Paper Orchestra (cycle completion-gate). Évaluation 100 %
// déterministe du résultat du pipeline : citations résolues,
// figures minimales, audit de formatage, traçabilité des claims,
// revue finale, sections complètes + notes de révision v0→vN.
// ═══════════════════════════════════════════════════════════════

import { useMemo } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Download,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  buildRevisionNotes,
  evaluateCompletionGate,
  type GateCheck,
} from "@/lib/orchestra/completion-gate";
import type { OrchestraRunResult } from "@/lib/orchestra/types";

function StatusIcon({ status }: { status: GateCheck["status"] }) {
  if (status === "pass") return <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />;
  if (status === "warn") return <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />;
  return <XCircle className="h-4 w-4 text-red-500 shrink-0" />;
}

function statusBadgeClass(status: GateCheck["status"]): string {
  if (status === "pass") return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-0";
  if (status === "warn") return "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-0";
  return "bg-red-500/15 text-red-700 dark:text-red-400 border-0";
}

const STATUS_LABEL: Record<GateCheck["status"], string> = {
  pass: "OK",
  warn: "Avertissement",
  fail: "Bloquant",
};

export function CompletionGateView({ result }: { result: OrchestraRunResult }) {
  const gate = useMemo(() => evaluateCompletionGate(result), [result]);
  const revisionNotes = useMemo(() => buildRevisionNotes(result), [result]);

  const handleDownloadNotes = () => {
    const blob = new Blob([revisionNotes], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `revision-notes-${result.runId.slice(0, 12)}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Notes de révision téléchargées");
  };

  return (
    <div className="space-y-4">
      {/* Verdict global */}
      <div
        className={`rounded-lg border p-4 ${
          gate.ready
            ? "bg-emerald-500/10 border-emerald-500/20"
            : "bg-red-500/10 border-red-500/20"
        }`}
      >
        <div className="flex flex-wrap items-center gap-3">
          {gate.ready ? (
            <CheckCircle2 className="h-6 w-6 text-emerald-500 shrink-0" />
          ) : (
            <XCircle className="h-6 w-6 text-red-500 shrink-0" />
          )}
          <div className="min-w-0">
            <p className="font-semibold">
              {gate.ready
                ? "Gate de complétion franchi — manuscrit prêt pour livraison"
                : `Gate non franchi — ${gate.blockers.length} bloqueur(s) restant(s)`}
            </p>
            <p className="text-xs text-muted-foreground">
              {gate.checks.filter((c) => c.status === "pass").length}/{gate.checks.length} contrôles OK ·{" "}
              {gate.warnings.length} avertissement(s) · évaluation déterministe locale
            </p>
          </div>
        </div>
      </div>

      {/* Checklist */}
      <div className="space-y-2">
        {gate.checks.map((check) => (
          <div key={check.id} className="rounded-lg border p-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusIcon status={check.status} />
              <span className="text-sm font-semibold">{check.label}</span>
              <Badge variant="secondary" className={`text-[10px] ${statusBadgeClass(check.status)}`}>
                {STATUS_LABEL[check.status]}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{check.detail}</p>
          </div>
        ))}
      </div>

      {/* Notes de révision */}
      <div className="rounded-lg border p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-primary shrink-0" />
            <span className="text-sm font-semibold">Notes de révision (v0 → vN)</span>
            <Badge variant="outline" className="font-mono text-[10px]">
              {(result.refinementHistory?.length ?? 0) + 1} état(s)
            </Badge>
          </div>
          <Button variant="outline" size="sm" className="gap-1.5 min-h-9" onClick={handleDownloadNotes}>
            <Download className="h-3.5 w-3.5" />
            revision_notes.md
          </Button>
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          Versioning sans écrasement : chaque itération de raffinement conserve son instantané LaTeX
          complet (refinementHistory[].latexSnapshot) — aucun état n&apos;est perdu.
        </p>
      </div>
    </div>
  );
}
