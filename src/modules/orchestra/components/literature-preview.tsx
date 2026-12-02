"use client";

// Aperçu de littérature live : requête éditable (dérivée par défaut du titre
// idea.md), clé Semantic Scholar optionnelle, résultats S2/arXiv avec badges
// P0/P1, citations et source. N'affecte pas le run : simple prévisualisation.

import { useMemo, useState } from "react";
import { Globe, Loader2, Search } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  deriveLiteratureQuery,
  type LiteraturePreviewData,
  type LiteratureSourceUsed,
} from "../api";
import { PriorityBadge, SourceBadge } from "./orchestra-badges";

const SOURCE_USED_LABELS: Record<LiteratureSourceUsed, string> = {
  semantic_scholar: "via Semantic Scholar",
  arxiv: "via arXiv (repli S2)",
  none: "aucune source joignable",
};

export function LiteraturePreview({
  ideaMd,
  cutoffDate,
  semanticScholarApiKey,
}: {
  ideaMd: string;
  cutoffDate: string;
  semanticScholarApiKey: string;
}) {
  const derivedQuery = useMemo(() => deriveLiteratureQuery(ideaMd), [ideaMd]);
  const [queryInput, setQueryInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<LiteraturePreviewData | null>(null);

  const effectiveQuery = (queryInput.trim() || derivedQuery).slice(0, 200);

  const runPreview = async () => {
    if (effectiveQuery.trim().length < 2) {
      toast.error("Requête trop courte (min 2 caractères).");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/orchestra/literature", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: effectiveQuery,
          cutoffDate: /^\d{4}-\d{2}$/.test(cutoffDate) ? cutoffDate : undefined,
          limit: 8,
          semanticScholarApiKey: semanticScholarApiKey.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        data?: LiteraturePreviewData;
        error?: string;
      };
      if (!res.ok || !data.data) {
        toast.error(data.error ?? "Recherche live indisponible.");
        return;
      }
      setPreview(data.data);
      if (data.data.papers.length === 0) {
        toast.warning("Aucun papier trouvé pour cette requête (cutoff appliqué).");
      } else {
        toast.success(
          `${data.data.papers.length} papier(s) trouvé(s) ${SOURCE_USED_LABELS[data.data.sourceUsed]}.`
        );
      }
    } catch {
      toast.error("Erreur réseau pendant la recherche live.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3 rounded-md border border-border/60 p-3">
      <div className="flex items-center gap-2">
        <Globe className="h-4 w-4 text-primary" />
        <p className="text-sm font-semibold">Aperçu littérature live</p>
        {preview && (
          <Badge variant="outline" className="font-mono text-[10px]">
            {SOURCE_USED_LABELS[preview.sourceUsed]}
          </Badge>
        )}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="flex-1 space-y-1">
          <Label className="text-xs text-muted-foreground">
            Requête (défaut : titre idea.md)
          </Label>
          <Input
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder={derivedQuery || "Requête Semantic Scholar / arXiv"}
            aria-label="Requête de littérature live"
            className="h-8 text-xs"
          />
        </div>
        <div className="flex items-end">
          <Button size="sm" onClick={runPreview} disabled={loading} className="w-full sm:w-auto">
            {loading ? (
              <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Search className="mr-1 h-3.5 w-3.5" />
            )}
            Aperçu
          </Button>
        </div>
      </div>

      {preview && (
        <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
          {preview.papers.map((p) => (
            <div key={p.citationKey} className="rounded-md bg-muted/50 p-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <PriorityBadge priority={p.priority} />
                <SourceBadge source={p.source} />
                <Badge variant="outline" className="font-mono text-[10px]">
                  {p.venue} · {p.year}
                </Badge>
                <Badge variant="outline" className="font-mono text-[10px]">
                  {p.citationCount} citations
                </Badge>
              </div>
              <p className="mt-1 text-xs font-medium">{p.title}</p>
              <p className="text-[11px] text-muted-foreground">{p.authors.join(", ")}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
