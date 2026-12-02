"use client";

// Onglet Littérature & BibTeX : tableau P0/P1 des papiers (source,
// citations) et bloc references.bib complet.

import { BookMarked } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { LiteraturePaper } from "@/lib/orchestra/types";

import { PriorityBadge, SourceBadge } from "./orchestra-badges";

export function LiteratureView({
  literature,
  bibtex,
}: {
  literature: LiteraturePaper[];
  bibtex: string;
}) {
  return (
    <div className="space-y-3">
      <div className="max-h-96 overflow-y-auto rounded-md border border-border/60">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Priorité</TableHead>
              <TableHead>Clé BibTeX</TableHead>
              <TableHead>Référence</TableHead>
              <TableHead>Source</TableHead>
              <TableHead className="text-right">Citations</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {literature.map((p) => (
              <TableRow key={p.citationKey}>
                <TableCell>
                  <PriorityBadge priority={p.priority} />
                </TableCell>
                <TableCell className="font-mono text-xs">{p.citationKey}</TableCell>
                <TableCell className="text-xs">
                  {p.authors.join(", ")} ({p.year}). <span className="font-medium">{p.title}</span>.{" "}
                  {p.venue}.
                  {p.reason && (
                    <span className="block text-[11px] text-muted-foreground">{p.reason}</span>
                  )}
                </TableCell>
                <TableCell>
                  <SourceBadge source={p.source} />
                </TableCell>
                <TableCell className="text-right font-mono text-xs">{p.citationCount}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <details>
        <summary className="cursor-pointer text-sm font-medium">
          <BookMarked className="mr-1 inline h-4 w-4" />
          references.bib généré ({bibtex.split("\n").length} lignes,{" "}
          {literature.length} entrées)
        </summary>
        <pre className="mt-2 max-h-96 overflow-auto rounded-md bg-muted p-3 text-xs">
          {bibtex}
        </pre>
      </details>

      <p className="text-[11px] text-muted-foreground">
        <Badge variant="outline" className="mr-1 font-mono text-[10px]">
          P0
        </Badge>
        = référence indispensable (pivots, forte citation) ·{" "}
        <Badge variant="secondary" className="mr-1 font-mono text-[10px]">
          P1
        </Badge>
        = référence secondaire de soutien.
      </p>
    </div>
  );
}
