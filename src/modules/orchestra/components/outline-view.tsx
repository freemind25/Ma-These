"use client";

// Onglet Plan : stratégie d'abstract, introduction, sous-sections related work,
// sections budgétées, tableaux et plan de figures.

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import type { PaperOutline } from "@/lib/orchestra/types";

export function OutlineView({ outline }: { outline: PaperOutline }) {
  const intro = outline.introRelatedWorkPlan.introductionStrategy;
  const related = outline.introRelatedWorkPlan.relatedWorkStrategy;

  return (
    <div className="space-y-3">
      <div className="rounded-md border border-border/60 p-3">
        <p className="text-sm font-semibold">{outline.title}</p>
        <p className="text-xs text-muted-foreground">
          Titre court : {outline.shortTitle} · cutoff {outline.researchCutoff}
        </p>
        <div className="mt-2 grid gap-1 text-xs sm:grid-cols-2">
          <p>
            <span className="font-medium">Contexte :</span> {outline.abstractStrategy.context}
          </p>
          <p>
            <span className="font-medium">Vide (gap) :</span> {outline.abstractStrategy.gap}
          </p>
          <p>
            <span className="font-medium">Méthode :</span> {outline.abstractStrategy.method}
          </p>
          <p>
            <span className="font-medium">Résultat vedette :</span>{" "}
            {outline.abstractStrategy.headlineResult}
          </p>
        </div>
        <p className="mt-2 text-xs">
          <span className="font-medium">Hypothèse d&apos;accroche :</span> {intro.hookHypothesis}
        </p>
        {intro.contributions.length > 0 && (
          <div className="mt-2">
            <p className="text-xs font-medium">Contributions annoncées</p>
            <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
              {intro.contributions.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>
        )}
        {intro.searchDirections.length > 0 && (
          <p className="mt-2 text-xs text-muted-foreground">
            <span className="font-medium">Directions de recherche :</span>{" "}
            {intro.searchDirections.join(" · ")}
          </p>
        )}
      </div>

      {related.subsections.length > 0 && (
        <div className="rounded-md border border-border/60 p-3">
          <p className="text-sm font-semibold">Related Work — sous-sections planifiées</p>
          <div className="mt-2 max-h-96 space-y-2 overflow-y-auto pr-1">
            {related.subsections.map((sub, i) => (
              <div key={i} className="rounded-md bg-muted/50 p-2 text-xs">
                <p className="font-medium">
                  {sub.subsectionTitle}{" "}
                  <Badge variant="outline" className="ml-1 font-mono text-[10px]">
                    {sub.methodologyCluster}
                  </Badge>
                </p>
                <p className="mt-1 text-muted-foreground">
                  Requêtes limites : {sub.limitationSearchQueries.join(" · ") || "—"}
                </p>
                <p className="text-muted-foreground">
                  Citations affectées : {sub.assignedCitations.join(", ") || "—"}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="max-h-96 overflow-y-auto rounded-md border border-border/60">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Section</TableHead>
              <TableHead className="text-right">Budget mots</TableHead>
              <TableHead>Points clés</TableHead>
              <TableHead>Preuves requises</TableHead>
              <TableHead>Figures / tableaux affectés</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {outline.sections.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="font-medium">{s.heading}</TableCell>
                <TableCell className="text-right font-mono">{s.targetWords}</TableCell>
                <TableCell className="text-xs">{s.keyPoints.slice(0, 2).join(" · ")}</TableCell>
                <TableCell className="text-xs">{s.evidenceNeeded.join(" · ")}</TableCell>
                <TableCell className="text-xs">
                  {[...s.assignedFigures, ...s.assignedTables].join(", ") || "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {outline.tablesPlan.length > 0 && (
          <div className="rounded-md border border-border/60 p-3">
            <p className="text-xs font-semibold">Tableaux planifiés</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">
              {outline.tablesPlan.map((t) => (
                <li key={t.tableId}>
                  <span className="font-mono">{t.tableId}</span> — {t.caption} ({t.sourceSection})
                </li>
              ))}
            </ul>
          </div>
        )}
        {outline.plottingPlan.length > 0 && (
          <div className="rounded-md border border-border/60 p-3">
            <p className="text-xs font-semibold">Plan de figures</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">
              {outline.plottingPlan.map((p) => (
                <li key={p.figureId}>
                  <span className="font-mono">{p.figureId}</span> — {p.title} ({p.plotType},{" "}
                  {p.aspectRatio})
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
