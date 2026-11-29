"use client";

// ═══════════════════════════════════════════════════════════════
// Flashcards Scholarcy — Deck de révision active (v2, S11)
// Cartes Q/R retournables générées par le moteur + export Anki.
// Port clean-room du StudyRecallDeck source, restylé ThesisFrame.
// ═══════════════════════════════════════════════════════════════

import React, { useState } from "react";
import { BrainCircuit, ChevronLeft, ChevronRight, Download, RotateCw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { exportAnkiStudyDeckTsv } from "@/lib/flashcards/office-export";
import type { ScholarcyFlashcard } from "@/lib/flashcards/types";

interface StudyRecallDeckProps {
  card: ScholarcyFlashcard;
}

export function StudyRecallDeck({ card }: StudyRecallDeckProps) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const qaList = card.studyCards ?? [];
  if (qaList.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        Aucune carte de révision générée pour ce document.
      </p>
    );
  }

  const safeIdx = Math.min(index, qaList.length - 1);
  const current = qaList[safeIdx];

  const handleExportAnki = () => {
    const tsv = exportAnkiStudyDeckTsv([card]);
    const blob = new Blob([tsv], { type: "text/tab-separated-values;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `anki-deck-${(card.year || "sans-annee").replace(/\s+/g, "")}.tsv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Deck Anki (.tsv) téléchargé — importable dans Anki (Fichier → Importer).");
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold">
          <BrainCircuit className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          <span>
            Révision active ({safeIdx + 1} / {qaList.length})
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 gap-1 text-[11px]"
          onClick={handleExportAnki}
        >
          <Download className="h-3 w-3" />
          Exporter vers Anki (.tsv)
        </Button>
      </div>

      {/* Carte retournable */}
      <div
        role="button"
        tabIndex={0}
        aria-label={flipped ? "Afficher la question" : "Afficher la réponse"}
        onClick={() => setFlipped((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setFlipped((v) => !v);
          }
        }}
        className={`cursor-pointer rounded-2xl border p-6 transition ${
          flipped
            ? "border-teal-400 bg-teal-50/50 dark:border-teal-600 dark:bg-teal-950/40"
            : "bg-muted/30 hover:border-teal-400/60"
        }`}
      >
        <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
          <Badge variant="outline" className="text-[10px] font-semibold">
            {current.category}
          </Badge>
          <span className="flex items-center gap-1 text-muted-foreground">
            <RotateCw className="h-3 w-3" />
            {flipped ? "Réponse (cliquer pour question)" : "Question (cliquer pour retourner)"}
          </span>
        </div>

        <p className="mt-3 text-sm leading-relaxed">
          {flipped ? current.answer : current.question}
        </p>
      </div>

      <div className="flex items-center justify-between">
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 gap-1 text-[11px]"
          onClick={() => {
            setFlipped(false);
            setIndex((i) => (i - 1 + qaList.length) % qaList.length);
          }}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Précédente
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 gap-1 text-[11px]"
          onClick={() => {
            setFlipped(false);
            setIndex((i) => (i + 1) % qaList.length);
          }}
        >
          Suivante
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
