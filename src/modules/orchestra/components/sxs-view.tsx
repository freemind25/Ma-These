"use client";

// Onglet comparaison SxS : tableau des dimensions baseline (v0) vs final (vN)
// avec deltas, vainqueur et verdict éditorial.

import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { SxsComparisonReport } from "@/lib/orchestra/types";

export function SxsView({ sxs }: { sxs: SxsComparisonReport }) {
  const winnerLabel =
    sxs.winner === "final" ? "vN gagnant" : sxs.winner === "tie" ? "égalité" : "v0 gagnant";
  return (
    <div className="space-y-2 rounded-md border border-border/60 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-semibold">
          Comparateur côte-à-côte — {sxs.baselineVersion} vs {sxs.finalVersion}
        </p>
        <Badge
          variant={sxs.winner === "final" ? "default" : sxs.winner === "tie" ? "secondary" : "destructive"}
          className="font-mono text-[10px]"
        >
          {winnerLabel}
        </Badge>
        <Badge variant="outline" className="font-mono text-[10px]">
          Δ overall {sxs.overallDelta >= 0 ? "+" : ""}
          {sxs.overallDelta}
        </Badge>
      </div>

      <div className="max-h-96 overflow-y-auto rounded-md border border-border/60">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Dimension</TableHead>
              <TableHead className="text-right">Baseline</TableHead>
              <TableHead className="text-right">Final</TableHead>
              <TableHead className="text-right">Delta</TableHead>
              <TableHead>Justification</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sxs.dimensions.map((d) => (
              <TableRow key={d.dimension}>
                <TableCell className="text-xs font-medium">{d.dimension}</TableCell>
                <TableCell className="text-right font-mono text-xs">{d.baselineScore}</TableCell>
                <TableCell className="text-right font-mono text-xs">{d.finalScore}</TableCell>
                <TableCell
                  className={`text-right font-mono text-xs ${
                    d.delta > 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : d.delta < 0
                        ? "text-red-600 dark:text-red-400"
                        : ""
                  }`}
                >
                  {d.delta > 0 ? "+" : ""}
                  {d.delta}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">{d.rationale}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <p className="text-xs text-muted-foreground">{sxs.summaryVerdict}</p>
    </div>
  );
}
