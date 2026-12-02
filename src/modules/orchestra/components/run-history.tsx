"use client";

// Historique des runs Paper Orchestra : métadonnées GET /api/orchestra,
// chargement complet via /api/orchestra/[id] et suppression.

import { History, Loader2, RefreshCw, Sparkles, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

import { formatRunDate, type RunSummary } from "../api";
import { DecisionBadge } from "./orchestra-badges";

export function RunHistory({
  runs,
  loading,
  busyRunId,
  currentRunId,
  onLoad,
  onDelete,
  onRefresh,
}: {
  runs: RunSummary[];
  loading: boolean;
  busyRunId: string | null;
  currentRunId: string | null;
  onLoad: (id: string) => void;
  onDelete: (id: string) => void;
  onRefresh: () => void;
}) {
  return (
    <div className="space-y-2 p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">
          <History className="mr-1 inline h-4 w-4" /> Historique des runs ({runs.length})
        </p>
        <Button
          size="sm"
          variant="ghost"
          onClick={onRefresh}
          disabled={loading}
          aria-label="Rafraîchir l'historique"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </div>
      {runs.length === 0 && (
        <p className="text-xs text-muted-foreground">
          Aucun run enregistré. Lancez le pipeline pour archiver votre premier manuscrit.
        </p>
      )}
      <ScrollArea className="max-h-96">
        <div className="max-h-96 space-y-2 overflow-y-auto pr-2">
          {runs.map((r) => (
            <div
              key={r.id}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 ${
                currentRunId === r.id ? "border-primary/50 bg-primary/5" : "border-border/50"
              }`}
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{r.title || "Sans titre"}</p>
                <p className="text-[11px] text-muted-foreground">
                  {r.templateId} · {r.language.toUpperCase()} · {r.engineUsed} ·{" "}
                  {formatRunDate(r.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <Badge variant="outline" className="font-mono text-[10px]">
                  {r.overallScore}/10
                </Badge>
                <DecisionBadge decision={r.decision || "—"} />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onLoad(r.id)}
                  disabled={busyRunId === r.id}
                  aria-label={`Charger le run ${r.title || r.id}`}
                >
                  {busyRunId === r.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onDelete(r.id)}
                  disabled={busyRunId === r.id}
                  aria-label={`Supprimer le run ${r.title || r.id}`}
                >
                  <Trash2 className="h-3.5 w-3.5 text-red-500" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
