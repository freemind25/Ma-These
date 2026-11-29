"use client";

// ═══════════════════════════════════════════════════════════════
// Flashcards Scholarcy — Comparateur d'études côte-à-côte (v2, S12)
// Port clean-room du StudyComparisonPanel : comparaison transversale
// de 2..N fiches (concepts communs/uniques, barres de qualité,
// tableau critère par critère, synthèse narrative copiable).
// Distinct de la matrice de bibliothèque (listing CSV) : analyse
// croisée interactive via compareStudies() du moteur.
// ═══════════════════════════════════════════════════════════════

import React, { useMemo, useState } from "react";
import { BrainCircuit, CheckCircle2, Copy, GitCompareArrows } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { compareStudies } from "@/lib/flashcards/engine";
import type { ScholarcyFlashcard } from "@/lib/flashcards/types";

interface StudyComparisonPanelProps {
  cards: ScholarcyFlashcard[];
}

const CRITERIA_LABELS: { key: string; label: string; pick: (c: ScholarcyFlashcard) => string }[] = [
  { key: "design", label: "Plan d'étude", pick: (c) => c.studyDesign ?? "—" },
  { key: "sample", label: "Échantillon", pick: (c) => c.sampleSizeDetected ?? "—" },
  { key: "methods", label: "Méthodologie", pick: (c) => c.methodsSummary || "—" },
  { key: "findings", label: "Résultats majeurs", pick: (c) => c.findingsSummary || "—" },
  { key: "limitations", label: "Limites", pick: (c) => c.limitationsSummary || "—" },
  {
    key: "claims",
    label: "Analyse comparative",
    pick: (c) =>
      c.comparativeClaims.length > 0
        ? c.comparativeClaims.map((x) => `[${x.relation}] ${x.sentence.slice(0, 90)}`).join(" | ")
        : "—",
  },
];

export function StudyComparisonPanel({ cards }: StudyComparisonPanelProps) {
  const [copied, setCopied] = useState(false);

  const report = useMemo(() => compareStudies(cards), [cards]);

  if (cards.length < 2) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-xs text-muted-foreground">
          Sélectionnez au moins 2 fiches dans la bibliothèque pour lancer la comparaison.
        </CardContent>
      </Card>
    );
  }

  const highest = cards.find((c) => c.id === report.highestQualityCardId);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(report.synthesisNarrative);
    setCopied(true);
    toast.success("Synthèse comparative copiée dans le presse-papiers.");
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-4" aria-label="Comparateur d'études">
      {/* Bandeau statistiques */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="gap-1 border-teal-300 bg-teal-50 text-teal-800 dark:border-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                <GitCompareArrows className="h-3 w-3" />
                Comparateur transversal · {report.cards.length} études
              </Badge>
              <Badge variant="outline" className="font-mono text-[11px]">
                Qualité moyenne : {report.avgQualityScore}/100
              </Badge>
              {highest && (
                <Badge variant="outline" className="gap-1 text-[11px]">
                  <BrainCircuit className="h-3 w-3 text-teal-600 dark:text-teal-400" />
                  Plus rigoureuse : {highest.title.slice(0, 42)}
                  {highest.title.length > 42 ? "…" : ""} ({highest.qualityScore}/100)
                </Badge>
              )}
            </div>
            <Button type="button" size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={() => void handleCopy()}>
              <Copy className="h-3.5 w-3.5" />
              {copied ? "Copiée !" : "Copier la synthèse"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Concepts communs vs uniques */}
      <Card>
        <CardContent className="space-y-3 p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Concepts communs aux études ({report.sharedConcepts.length})
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {report.sharedConcepts.length > 0 ? (
              report.sharedConcepts.map((term) => (
                <span
                  key={term}
                  className="inline-flex items-center gap-1 rounded-full border border-teal-300 bg-teal-50/70 px-2.5 py-0.5 text-[11px] font-medium text-teal-900 dark:border-teal-700 dark:bg-teal-950/60 dark:text-teal-300"
                >
                  <CheckCircle2 className="h-2.5 w-2.5" />
                  {term}
                </span>
              ))
            ) : (
              <p className="text-xs text-muted-foreground">
                Aucun concept partagé — les études couvrent des axes thématiques distincts.
              </p>
            )}
          </div>

          <h3 className="pt-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Concepts spécifiques à chaque étude
          </h3>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {report.cards.map((c) => (
              <div key={c.id} className="rounded-xl border bg-muted/30 p-3">
                <div className="truncate text-xs font-semibold" title={c.title}>
                  {c.title.slice(0, 60)}
                  {c.title.length > 60 ? "…" : ""}
                </div>
                <div className="mt-0.5 text-[10px] text-muted-foreground">
                  {c.authors} ({c.year})
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {(report.uniqueConceptsByCard[c.id] ?? []).map((term) => (
                    <span key={term} className="rounded-full border bg-card px-2 py-0.5 text-[10px]">
                      {term}
                    </span>
                  ))}
                  {(report.uniqueConceptsByCard[c.id] ?? []).length === 0 && (
                    <span className="text-[10px] text-muted-foreground">Tout le vocabulaire est partagé.</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Barres de qualité */}
      <Card>
        <CardContent className="space-y-2.5 p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Rigueur méthodologique comparée
          </h3>
          {report.cards.map((c) => (
            <div key={c.id} className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] font-medium" title={c.title}>
                    {c.title.slice(0, 70)}
                    {c.title.length > 70 ? "…" : ""}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] font-bold text-teal-700 dark:text-teal-300">
                    {c.qualityScore}/100
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full ${
                      c.id === report.highestQualityCardId ? "bg-emerald-500" : "bg-teal-500/80"
                    }`}
                    style={{ width: `${c.qualityScore}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Tableau critère par critère */}
      <Card>
        <CardContent className="p-0">
          <div className="border-b bg-muted/30 px-4 py-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Tableau comparatif critère par critère
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-3 py-2 font-semibold">Critère</th>
                  {report.cards.map((c) => (
                    <th key={c.id} className="min-w-[180px] px-3 py-2 font-semibold">
                      {c.title.slice(0, 32)}
                      {c.title.length > 32 ? "…" : ""}
                      <span className="ml-1 font-mono text-[10px] font-normal text-muted-foreground">
                        ({c.year})
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {CRITERIA_LABELS.map((crit) => (
                  <tr key={crit.key} className="align-top">
                    <td className="px-3 py-2 font-semibold whitespace-nowrap">{crit.label}</td>
                    {report.cards.map((c) => (
                      <td key={c.id} className="px-3 py-2 leading-relaxed text-muted-foreground">
                        {crit.pick(c).slice(0, 220)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Synthèse narrative */}
      <Card>
        <CardContent className="p-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Synthèse transversale (prête pour une revue de littérature)
          </h3>
          <ScrollArea className="max-h-72">
            <p className="whitespace-pre-wrap text-xs leading-relaxed">{report.synthesisNarrative}</p>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}
