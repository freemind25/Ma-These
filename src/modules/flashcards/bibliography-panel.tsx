"use client";

// ═══════════════════════════════════════════════════════════════
// Flashcards Scholarcy — Bibliographie 1-clic (v2, S13)
// Port clean-room du BibliographyPanel : 6 styles de citation
// (APA 7 / MLA 9 / Chicago 17 / Harvard / IEEE / Vancouver),
// bibliographie annotée, copie presse-papiers et exports
// Word / BibTeX / RIS via la route /api/flashcards/export.
// Voie distincte de src/lib/apa-format.ts (export thèse, modèle
// Reference) : ici les références EXTRAITES des fiches analysées.
// ═══════════════════════════════════════════════════════════════

import React, { useMemo, useState } from "react";
import { BookMarked, Copy, Download, ExternalLink } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CITATION_STYLES } from "@/lib/flashcards/bibliography-formatter";
import { buildFormattedBibliography } from "@/lib/flashcards/bibliography-formatter";
import type { CitationStyle, ScholarcyFlashcard } from "@/lib/flashcards/types";

interface BibliographyPanelProps {
  activeCard: ScholarcyFlashcard | null;
  /** Identifiant en base de la fiche active (null si non enregistrée). */
  savedCardId: string | null;
  selectionCards: ScholarcyFlashcard[];
  selectedCount: number;
  /** Télécharge une URL d'export construite par le panel. */
  onDownload: (url: string) => void;
}

type BibScope = "active" | "selected" | "all";

export function BibliographyPanel({
  activeCard,
  savedCardId,
  selectionCards,
  selectedCount,
  onDownload,
}: BibliographyPanelProps) {
  const [style, setStyle] = useState<CitationStyle>("apa7");
  const [scope, setScope] = useState<BibScope>(
    activeCard ? "active" : selectionCards.length > 0 ? "selected" : "all"
  );
  const [includeCited, setIncludeCited] = useState(true);
  const [annotated, setAnnotated] = useState(false);
  const [copied, setCopied] = useState(false);

  const styleLabel = CITATION_STYLES.find((s) => s.value === style)?.label ?? style;

  const targetCards = useMemo(() => {
    if (scope === "active") return activeCard ? [activeCard] : [];
    if (scope === "selected") return selectionCards;
    return []; // scope « all » : résolu côté serveur à l'export
  }, [scope, activeCard, selectionCards]);

  const copyAvailable = scope !== "all" && targetCards.length > 0;

  const formatted = useMemo(
    () =>
      copyAvailable
        ? buildFormattedBibliography(targetCards, style, {
            includeCitedReferences: includeCited,
            annotated,
          })
        : null,
    [copyAvailable, targetCards, style, includeCited, annotated]
  );

  const exportQuery = (fmt: "docx" | "bib" | "ris") => {
    const params = new URLSearchParams({ format: fmt, style });
    if (annotated) params.set("annotated", "1");
    if (!includeCited) params.set("includeRefs", "0");
    if (scope === "active") {
      if (!savedCardId) return null; // fiche active non enregistrée
      params.set("ids", savedCardId);
      return `/api/flashcards/export?${params.toString()}`;
    }
    if (scope === "selected") {
      if (selectionCards.length === 0) return null;
      params.set("ids", selectionCards.map((c) => c.id).join(","));
      return `/api/flashcards/export?${params.toString()}`;
    }
    return `/api/flashcards/export?${params.toString()}`; // toute la bibliothèque
  };

  const handleCopy = async () => {
    if (!formatted) return;
    try {
      await navigator.clipboard.writeText(formatted.plainText);
      setCopied(true);
      toast.success("Bibliographie copiée dans le presse-papiers.");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Copie impossible dans ce navigateur.");
    }
  };

  return (
    <div className="space-y-4" aria-label="Bibliographie 1-clic">
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="gap-1 border-teal-300 bg-teal-50 text-teal-800 dark:border-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                <BookMarked className="h-3 w-3" />
                Bibliographie 1-clic · {styleLabel}
              </Badge>
              <Badge variant="outline" className="text-[11px]">
                {scope === "active"
                  ? "Portée : fiche active"
                  : scope === "selected"
                    ? `Portée : sélection (${selectedCount})`
                    : "Portée : toute la bibliothèque"}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 gap-1 text-[11px]"
                disabled={!copyAvailable}
                onClick={() => void handleCopy()}
              >
                <Copy className="h-3 w-3" />
                {copied ? "Copiée !" : "Copier"}
              </Button>
              {([
                { fmt: "docx" as const, label: "Word (.docx)" },
                { fmt: "bib" as const, label: "BibTeX (.bib)" },
                { fmt: "ris" as const, label: "RIS (.ris)" },
              ]).map(({ fmt, label }) => {
                const url = exportQuery(fmt);
                return (
                  <Button
                    key={fmt}
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 gap-1 text-[11px]"
                    disabled={!url}
                    onClick={() => {
                      if (!url) {
                        toast.info("Enregistrez la fiche active dans la bibliothèque pour l'export serveur.");
                        return;
                      }
                      onDownload(url);
                    }}
                  >
                    <Download className="h-3 w-3" />
                    {label}
                  </Button>
                );
              })}
            </div>
          </div>

          {/* Réglages */}
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Style de citation
              </Label>
              <Select value={style} onValueChange={(v) => setStyle(v as CitationStyle)}>
                <SelectTrigger className="h-8 text-xs" aria-label="Style de citation">
                  <SelectValue placeholder="Choisir un style" />
                </SelectTrigger>
                <SelectContent>
                  {CITATION_STYLES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      <span className="font-medium">{s.label}</span>
                      <span className="ml-1.5 text-[10px] text-muted-foreground">— {s.desc}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Portée
              </Label>
              <Select value={scope} onValueChange={(v) => setScope(v as BibScope)}>
                <SelectTrigger className="h-8 text-xs" aria-label="Portée de la bibliographie">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active" disabled={!activeCard}>
                    Fiche active
                  </SelectItem>
                  <SelectItem value="selected" disabled={selectionCards.length === 0}>
                    Sélection ({selectedCount})
                  </SelectItem>
                  <SelectItem value="all">Toute la bibliothèque</SelectItem>
                </SelectContent>
              </Select>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="flex items-center gap-1.5 text-[11px]">
                  <Checkbox
                    checked={annotated}
                    onCheckedChange={(v) => setAnnotated(v === true)}
                    aria-label="Bibliographie annotée"
                  />
                  Bibliographie annotée
                </label>
                <label className="flex items-center gap-1.5 text-[11px]">
                  <Checkbox
                    checked={includeCited}
                    onCheckedChange={(v) => setIncludeCited(v === true)}
                    aria-label="Inclure les références citées"
                  />
                  Inclure les références citées
                </label>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Aperçu formaté */}
      <Card>
        <CardContent className="p-0">
          <div className="border-b bg-muted/30 px-4 py-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Aperçu — {styleLabel}
              {annotated ? " · annotée" : ""}
              {formatted ? ` · ${formatted.entries.length} entrée(s)` : ""}
            </h3>
          </div>
          <ScrollArea className="max-h-[420px]">
            <div className="space-y-2 p-4">
              {formatted && formatted.entries.length > 0 ? (
                formatted.entries.map((e, i) => (
                  <div key={i} className="rounded-xl border bg-muted/20 p-3 text-xs leading-relaxed">
                    {e.citation}
                    {e.annotation && (
                      <p className="mt-1.5 border-l-2 border-teal-400 pl-2 text-[11px] italic text-muted-foreground">
                        Annotation : {e.annotation}
                      </p>
                    )}
                  </div>
                ))
              ) : copyAvailable ? (
                <p className="text-xs text-muted-foreground">Aucune entrée bibliographique dans cette portée.</p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Portée « toute la bibliothèque » : utilisez les boutons de téléchargement ci-dessus
                  (la copie presse-papiers est disponible pour la fiche active et la sélection).
                  <ExternalLink className="ml-1 inline h-3 w-3" />
                </p>
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}
