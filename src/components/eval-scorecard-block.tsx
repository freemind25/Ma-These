"use client";

// ═══════════════════════════════════════════════════════════════
// Ma Thèse — Bloc « Évaluation déterministe » (P2-7)
// (inspiration : agent Feynman, MIT — evals)
// Affiche la fiche de score produite par /api/eval-harness :
// note A-D, quatre dimensions, verdicts par entrée, contrôles.
// Zéro juge LLM — le score est reproductible (fractions de comptages).
// Affichage seul — la source de vérité est la table EvalRun.
// ═══════════════════════════════════════════════════════════════

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ChevronDown, ChevronUp, Gauge, TriangleAlert } from "lucide-react";

export interface EvalBlockEntry {
  index: number;
  label: string;
  kind: "doi" | "arxiv" | "url" | "none";
  target: string;
  verdict: string;
  resolvedTitle?: string;
}

export interface EvalBlockData {
  status: "SCORED" | "BLOCKED";
  score: number | null;
  grade: string | null;
  metrics?: {
    totalEntries?: number;
    inlineCitations?: number;
    orphanCitations?: number;
    orphanSources?: number;
    registryIdentifiers?: number;
    urlOnly?: number;
    noTarget?: number;
    resolved?: number;
    titleMismatches?: number;
    unresolvable?: number;
  };
  dimensions?: {
    anchor: number | null;
    verifiability: number | null;
    resolution: number | null;
    agreement: number | null;
  };
  entries?: EvalBlockEntry[];
  checks?: string[];
  summary?: string;
  latencyMs?: number;
  evalRunId?: string | null;
}

interface EvalScorecardBlockProps {
  evalData: EvalBlockData;
}

const GRADE_COLORS: Record<string, string> = {
  A: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
  B: "bg-teal-500/15 text-teal-700 dark:text-teal-400 border-teal-500/30",
  C: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
  D: "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30",
};

const VERDICT_COLORS: Record<string, string> = {
  identifiant_résolu: "text-emerald-600 dark:text-emerald-400",
  url_vivante: "text-emerald-600 dark:text-emerald-400",
  titre_en_désaccord: "text-red-600 dark:text-red-400",
  identifiant_non_résolu: "text-amber-600 dark:text-amber-400",
  url_morte: "text-amber-600 dark:text-amber-400",
  non_vérifiable: "text-muted-foreground",
};

const DIMENSION_LABELS: Record<string, string> = {
  anchor: "Ancrage inline ↔ liste",
  verifiability: "Vérifiabilité (identifiants de registre)",
  resolution: "Résolution en ligne",
  agreement: "Concordance des titres (≥ 60 %)",
};

const pct = (v: number | null | undefined) =>
  typeof v === "number" ? Math.round(v * 100) : null;

export function EvalScorecardBlock({ evalData }: EvalScorecardBlockProps) {
  const [open, setOpen] = useState(false);
  const isBlocked = evalData.status === "BLOCKED";
  const gradeColor = evalData.grade ? GRADE_COLORS[evalData.grade] : GRADE_COLORS.C;

  return (
    <Card className="border-primary/20">
      <CardHeader className="pb-2 pt-4 px-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Gauge className="h-4 w-4 text-primary" aria-hidden />
            Évaluation déterministe (sans juge IA)
          </CardTitle>
          <div className="flex items-center gap-2">
            {isBlocked ? (
              <Badge
                variant="outline"
                className="text-[11px] gap-1 bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30"
              >
                <TriangleAlert className="h-3 w-3" aria-hidden />
                Non scorée — registres injoignables ou section Sources absente
              </Badge>
            ) : (
              <>
                <Badge variant="outline" className={`text-sm font-bold px-2.5 ${gradeColor}`}>
                  {evalData.grade}
                </Badge>
                <Badge variant="outline" className="text-[11px] font-mono">
                  {evalData.score}/1
                </Badge>
              </>
            )}
            {typeof evalData.latencyMs === "number" && (
              <span className="text-[10px] text-muted-foreground">
                {(evalData.latencyMs / 1000).toFixed(1)} s
              </span>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-4 pt-0 space-y-3">
        <p className="text-xs text-muted-foreground">{evalData.summary}</p>

        {/* Quatre dimensions */}
        {!isBlocked && evalData.dimensions && (
          <div className="grid gap-2 sm:grid-cols-2">
            {Object.entries(evalData.dimensions).map(([key, value]) => {
              const p = pct(value);
              return (
                <div key={key} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">
                      {DIMENSION_LABELS[key] ?? key}
                    </span>
                    <span className="font-mono">{p === null ? "n/a" : `${p} %`}</span>
                  </div>
                  {p === null ? (
                    <div className="h-1.5 rounded-full bg-muted/60" />
                  ) : (
                    <Progress value={p} className="h-1.5" aria-label={DIMENSION_LABELS[key] ?? key} />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Comptages bruts */}
        {!isBlocked && evalData.metrics && (
          <p className="text-[11px] text-muted-foreground">
            {evalData.metrics.totalEntries ?? 0} source(s) listée(s) ·{" "}
            {evalData.metrics.inlineCitations ?? 0} citation(s) inline ·{" "}
            {evalData.metrics.registryIdentifiers ?? 0} DOI/arXiv ·{" "}
            {evalData.metrics.urlOnly ?? 0} URL seule(s) ·{" "}
            {evalData.metrics.resolved ?? 0} résolue(s) ·{" "}
            {evalData.metrics.titleMismatches ?? 0} désaccord(s) de titre ·{" "}
            {evalData.metrics.unresolvable ?? 0} non résolue(s) ·{" "}
            {evalData.metrics.noTarget ?? 0} sans cible
          </p>
        )}

        {evalData.evalRunId && (
          <p className="text-[11px] text-muted-foreground">
            Fiche de score enregistrée (<span className="font-mono">{evalData.evalRunId.slice(0, 10)}…</span>)
          </p>
        )}

        {/* Détail : verdicts par entrée + contrôles */}
        <Button
          variant="ghost"
          size="sm"
          className="h-7 gap-1 px-2 text-xs text-muted-foreground"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          {open ? "Masquer le détail" : "Détail des métriques et contrôles"}
        </Button>
        {open && (
          <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
            <ul className="space-y-1.5 text-xs text-muted-foreground">
              {(evalData.checks ?? []).map((c, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span aria-hidden className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-muted-foreground/60" />
                  {c}
                </li>
              ))}
            </ul>

            {(evalData.entries ?? []).length > 0 && (
              <div className="text-xs">
                <p className="font-medium text-foreground mb-1.5">Verdict par source</p>
                <ul className="space-y-1.5">
                  {(evalData.entries ?? []).map((e) => (
                    <li key={e.index} className="leading-snug">
                      <span className="font-mono text-[11px]">[{e.index}]</span>{" "}
                      <span className={`font-medium ${VERDICT_COLORS[e.verdict] ?? ""}`}>
                        {e.verdict.replace(/_/g, " ")}
                      </span>
                      <span className="text-muted-foreground">
                        {" "}— {e.label.slice(0, 110)}
                        {e.kind !== "none" && e.target ? ` (${e.kind})` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
