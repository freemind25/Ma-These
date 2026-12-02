"use client";

// Onglet Figures : rendu SVG local (dangerouslySetInnerHTML, contenu généré
// par le moteur — aucune sanitisation supplémentaire requise), historique des
// tours de critique visuel et script matplotlib reproductible.

import { Image as ImageIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { GeneratedFigure } from "@/lib/orchestra/types";

function FigureCard({ fig }: { fig: GeneratedFigure }) {
  return (
    <div className="rounded-md border border-border/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">
          {fig.title}
          <Badge variant="outline" className="ml-1 font-mono text-[10px]">
            {fig.taskName}
          </Badge>
          <Badge variant="outline" className="ml-1 font-mono text-[10px]">
            {fig.aspectRatio}
          </Badge>
        </p>
        <Badge variant="outline" className="font-mono text-[10px]">
          {fig.criticHistory.length} tours critique
        </Badge>
      </div>
      <p className="mt-1 font-mono text-[11px] text-muted-foreground">{fig.filename}</p>
      <p className="mt-1 text-xs text-muted-foreground">{fig.caption}</p>

      <div
        className="mt-2 rounded-md bg-white p-2 dark:bg-white/90 [&_svg]:h-auto [&_svg]:max-h-72 [&_svg]:w-full"
        dangerouslySetInnerHTML={{ __html: fig.svgContent }}
        role="img"
        aria-label={`Figure : ${fig.title}`}
      />

      {fig.criticHistory.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs font-medium">
            Historique du critique visuel ({fig.criticHistory.length} tours)
          </summary>
          <div className="mt-2 max-h-96 space-y-2 overflow-y-auto pr-1">
            {fig.criticHistory.map((round) => (
              <div key={round.round} className="rounded-md bg-muted/50 p-2 text-xs">
                <p className="font-medium">
                  Tour {round.round}{" "}
                  <Badge
                    variant={round.status === "approved" ? "default" : "secondary"}
                    className="ml-1 font-mono text-[10px]"
                  >
                    {round.status}
                  </Badge>
                </p>
                <p className="mt-1 text-muted-foreground">{round.suggestions}</p>
                {round.revisedDescription && (
                  <p className="mt-1">
                    <span className="font-medium">Description révisée :</span>{" "}
                    {round.revisedDescription}
                  </p>
                )}
              </div>
            ))}
          </div>
        </details>
      )}

      <details className="mt-2">
        <summary className="cursor-pointer text-xs font-medium">
          Script Python matplotlib reproductible ({fig.filename.replace(/\.svg$/i, ".py")})
        </summary>
        <pre className="mt-1 max-h-56 overflow-auto rounded-md bg-muted p-2 text-xs">
          {fig.pythonCode}
        </pre>
      </details>
    </div>
  );
}

export function FiguresView({ figures }: { figures: GeneratedFigure[] }) {
  if (figures.length === 0) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <ImageIcon className="h-4 w-4" />
        PlottingAgent désactivé : aucune figure générée pour ce run.
      </p>
    );
  }
  return (
    <div className="space-y-3">
      {figures.map((fig) => (
        <FigureCard key={fig.figureId} fig={fig} />
      ))}
    </div>
  );
}
