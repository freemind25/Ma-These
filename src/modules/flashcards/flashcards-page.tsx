"use client";

// ═══════════════════════════════════════════════════════════════
// Flashcards Scholarcy — Module de synthèse scientifique
// Port de l'app externe flashcards-scholarcy (clean-room Scholarcy)
// dans ThesisFrame : flashcards IMRaD, Robo-Highlighter Spotlight,
// analyse comparative, qualité /100, bibliothèque & matrice.
// v2 (FLASHCARD-V2-20261129-AB) : plan d'étude + 8 signaux, cartes
// Q/R révision active, comparateur d'études, bibliographie 1-clic
// (6 styles), exports Office/Anki/JSON, import lot multi-formats
// + URL/arXiv, Localiser, confort de lecture.
// Moteur local déterministe ; enrichissement IA optionnel via la
// config IA existante (cookie httpOnly).
// cf. specs/flashcards-scholarcy/spec.md
// ═══════════════════════════════════════════════════════════════

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Copy,
  Check,
  Cpu,
  Crosshair,
  Download,
  ExternalLink,
  FileText,
  FileUp,
  GitCompareArrows,
  Highlighter as HighlighterIcon,
  Layers,
  Library,
  Link2,
  Loader2,
  Quote,
  Sparkles,
  StickyNote,
  Table2,
  Terminal,
  Trash2,
  Type,
  Upload,
  Wand2,
  BookmarkPlus,
  Search,
} from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAiConfig } from "@/hooks/use-ai-config";
import { SCHOLARCY_SAMPLE_PAPERS } from "@/lib/flashcards/samples";
import type {
  CitationStyle,
  ComparativeRelation,
  HighlightCategory,
  ScholarcyAnalyzeOptions,
  ScholarcyFlashcard,
} from "@/lib/flashcards/types";
import { StudyRecallDeck } from "./study-recall-deck";
import { StudyComparisonPanel } from "./study-comparison-panel";
import { BibliographyPanel } from "./bibliography-panel";

// ── Constantes d'affichage ──────────────────────────────────────

const READING_STYLES: { value: ScholarcyAnalyzeOptions["readingStyle"]; label: string; desc: string }[] = [
  { value: "one_liner", label: "En 1 phrase", desc: "Condensé ultra-rapide" },
  { value: "bulleted", label: "Points à puces", desc: "Scan express" },
  { value: "school", label: "Vulgarisé (Lycée)", desc: "Langage simple" },
  { value: "general", label: "Grand public", desc: "Synthèse fluide" },
  { value: "undergrad", label: "Licence / Master", desc: "Structure IMRaD" },
  { value: "researcher", label: "Chercheur (Expert)", desc: "Détail méthodologique" },
];

const HIGHLIGHT_META: Record<
  HighlightCategory,
  { label: string; badge: string; mark: string }
> = {
  contribution: {
    label: "Contribution",
    badge:
      "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
    mark: "rounded bg-emerald-100/90 px-0.5 border-b-2 border-emerald-500 text-emerald-950 dark:bg-emerald-500/25 dark:text-emerald-100",
  },
  finding: {
    label: "Résultat clé",
    badge:
      "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
    mark: "rounded bg-amber-100/90 px-0.5 border-b-2 border-amber-500 text-amber-950 dark:bg-amber-500/25 dark:text-amber-100",
  },
  method: {
    label: "Méthodologie",
    badge:
      "border-teal-300 bg-teal-50 text-teal-900 dark:border-teal-700 dark:bg-teal-950/60 dark:text-teal-300",
    mark: "rounded bg-teal-100/85 px-0.5 border-b-2 border-teal-500 text-teal-950 dark:bg-teal-500/25 dark:text-teal-100",
  },
  comparison: {
    label: "Comparaison",
    badge:
      "border-violet-300 bg-violet-50 text-violet-900 dark:border-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
    mark: "rounded bg-violet-100/85 px-0.5 border-b-2 border-violet-500 text-violet-950 dark:bg-violet-500/25 dark:text-violet-100",
  },
  limitation: {
    label: "Limite",
    badge:
      "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
    mark: "rounded bg-rose-100/85 px-0.5 border-b-2 border-rose-500 text-rose-950 dark:bg-rose-500/25 dark:text-rose-100",
  },
};

const RELATION_META: Record<ComparativeRelation, { label: string; cls: string }> = {
  confirms: {
    label: "Confirme",
    cls: "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  contrasts: {
    label: "Contraste / Dépasse",
    cls: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  },
  extends: {
    label: "Prolonge / Étend",
    cls: "border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
  },
  replicates: {
    label: "Réplique / Adapte",
    cls: "border-teal-300 bg-teal-50 text-teal-800 dark:border-teal-700 dark:bg-teal-950/60 dark:text-teal-300",
  },
};

const DEFAULT_OPTIONS: ScholarcyAnalyzeOptions = {
  readingStyle: "undergrad",
  highlightCount: 5,
  focusTopics: [],
  thirdPerson: true,
  extractTablesAndFigures: true,
};

// ── Types locaux ────────────────────────────────────────────────

interface LibraryCard {
  id: string;
  title: string;
  authors: string;
  year: string;
  language: string;
  folder: string;
  notes: string;
  wordCount: number;
  qualityScore: number;
  engineUsed: string;
  importedDocId: string | null;
  createdAt: string;
  matrix: {
    methodsSummary: string;
    findingsSummary: string;
    limitationsSummary: string;
  };
}

interface ImportedDocLight {
  id: string;
  filename: string;
  fileType: string;
  textLength: number;
  scanned: boolean;
  createdAt: string;
}

// ── Aides ───────────────────────────────────────────────────────

function downloadUrl(url: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = "";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    return true;
  }
}

// ═══════════════════════════════════════════════════════════════
// Composant principal
// ═══════════════════════════════════════════════════════════════

export function FlashcardsPage() {
  const { hasApiKey } = useAiConfig();

  const [subView, setSubView] = useState<
    "flashcard" | "spotlight" | "compare" | "bibliography" | "library"
  >("flashcard");
  const [library, setLibrary] = useState<LibraryCard[]>([]);
  const [importedDocs, setImportedDocs] = useState<ImportedDocLight[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(true);

  const [inputText, setInputText] = useState<string>("");
  const [selectedDocId, setSelectedDocId] = useState<string>("");
  const [folder, setFolder] = useState<string>("Général");
  const [options, setOptions] = useState<ScholarcyAnalyzeOptions>(DEFAULT_OPTIONS);
  const [topicsInput, setTopicsInput] = useState<string>("");
  const [enrich, setEnrich] = useState<boolean>(false);

  const [activeCard, setActiveCard] = useState<ScholarcyFlashcard | null>(null);
  const [savedCardId, setSavedCardId] = useState<string | null>(null);
  const [compiledPrompt, setCompiledPrompt] = useState<string>("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [cardTab, setCardTab] = useState("overview");
  const [spotlightFilter, setSpotlightFilter] = useState<HighlightCategory | "all">("all");
  const [activeSpotId, setActiveSpotId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFolder, setSelectedFolder] = useState<string>("Tous");

  const [synthesisOpen, setSynthesisOpen] = useState(false);
  const [synthesisText, setSynthesisText] = useState("");
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  // ── État v2 (FLASHCARD-V2-20261129-AB) ──────────────
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectionCards, setSelectionCards] = useState<ScholarcyFlashcard[]>([]);
  const [selectionLoading, setSelectionLoading] = useState(false);
  const [readerTheme, setReaderTheme] = useState<"paper" | "sepia" | "dark">("paper");
  const [readerFontPct, setReaderFontPct] = useState(100);
  const [dyslexiaMode, setDyslexiaMode] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number; current: string } | null>(
    null
  );
  const [urlsInput, setUrlsInput] = useState("");
  const [isBatching, setIsBatching] = useState(false);
  const [bibStyle] = useState<CitationStyle>("apa7");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const batchInputRef = useRef<HTMLInputElement>(null);
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const spotRefs = useRef<Record<string, HTMLSpanElement | null>>({});

  // ── Chargements initiaux ──────────────────────────────────────

  const loadLibrary = React.useCallback(async () => {
    try {
      const res = await fetch("/api/flashcards");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erreur de chargement");
      setLibrary((json.data ?? []) as LibraryCard[]);
    } catch (e) {
      console.error(e);
    } finally {
      setLibraryLoading(false);
    }
  }, []);

  const loadImportedDocs = React.useCallback(async () => {
    try {
      const res = await fetch("/api/article-imports");
      const json = await res.json();
      if (!res.ok) return;
      const docs = ((json.data ?? []) as ImportedDocLight[]).filter(
        (d) => (d.textLength ?? 0) >= 200
      );
      setImportedDocs(docs);
    } catch {
      // liste optionnelle — silencieux
    }
  }, []);

  useEffect(() => {
    void loadLibrary();
    void loadImportedDocs();
  }, [loadLibrary, loadImportedDocs]);

  // ── Analyse ───────────────────────────────────────────────────

  const handleAnalyze = async (overrideText?: string, overrideOptions?: ScholarcyAnalyzeOptions, overrideFolder?: string) => {
    const textToUse = (overrideText ?? inputText).trim();
    const docIdToUse = overrideText ? "" : selectedDocId;
    if (!textToUse && !docIdToUse) {
      setErrorMsg("Collez un article, importez un fichier texte ou sélectionnez un document importé.");
      return;
    }
    const optsToUse = overrideOptions ?? options;
    const folderToUse = overrideFolder ?? folder;

    setErrorMsg(null);
    setIsAnalyzing(true);
    try {
      const res = await fetch("/api/flashcards/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(docIdToUse ? { importedDocId: docIdToUse } : { text: textToUse }),
          options: optsToUse,
          folder: folderToUse,
          enrich,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `Erreur serveur (${res.status})`);

      const card = json.data.flashcard as ScholarcyFlashcard;
      setActiveCard(card);
      setSavedCardId(null);
      setCompiledPrompt(json.data.compiledPrompt ?? "");
      setActiveSpotId(card.spotlight[0]?.id ?? null);
      if (json.data.aiWarning) {
        toast.warning(json.data.aiWarning);
      } else {
        toast.success(
          `Flashcard générée en ${json.data.durationMs ?? 0} ms (moteur local${card.engineUsed === "llm" ? " + IA" : ""}).`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur lors de la génération.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleEnhanceChange = (nextStyle: ScholarcyAnalyzeOptions["readingStyle"]) => {
    const nextOpts = { ...options, readingStyle: nextStyle };
    setOptions(nextOpts);
    if ((inputText.trim() || selectedDocId) && !isAnalyzing) {
      void handleAnalyze(undefined, nextOpts);
    }
  };

  const handleApplyTopics = () => {
    const topics = topicsInput
      .split(/[,;\n]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 5);
    const nextOpts = { ...options, focusTopics: topics };
    setOptions(nextOpts);
    if (inputText.trim() || selectedDocId) {
      void handleAnalyze(undefined, nextOpts);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      if (text.trim()) {
        setInputText(text);
        setSelectedDocId("");
        void handleAnalyze(text, options, folder);
        toast.success(`Document « ${file.name} » analysé en Flashcard.`);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleSelectDoc = (docId: string) => {
    const resolved = docId === "__none__" ? "" : docId;
    setSelectedDocId(resolved);
    if (resolved) {
      void handleAnalyze(undefined, options, folder);
    }
  };

  // ── Bibliothèque ──────────────────────────────────────────────

  const handleSaveToLibrary = async () => {
    if (!activeCard) return;
    setIsSaving(true);
    try {
      const res = await fetch("/api/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: activeCard.title,
          authors: activeCard.authors,
          year: activeCard.year,
          language: activeCard.language,
          folder: activeCard.folder,
          notes: activeCard.notes,
          importedDocId: selectedDocId || undefined,
          sourceText: activeCard.sourceText,
          wordCount: activeCard.wordCount,
          qualityScore: activeCard.qualityScore,
          engineUsed: activeCard.engineUsed,
          options,
          analysis: activeCard,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erreur d'enregistrement");
      setSavedCardId(json.data.id);
      await loadLibrary();
      toast.success(`Flashcard « ${activeCard.title.slice(0, 40)}… » enregistrée dans la bibliothèque.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur d'enregistrement.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateNotes = (notes: string) => {
    setActiveCard((prev) => (prev ? { ...prev, notes } : prev));
  };

  const persistNotes = async () => {
    if (!activeCard?.notes.trim()) return;
    const targetId = savedCardId;
    if (!targetId) {
      toast.info("Enregistrez la flashcard dans la bibliothèque pour persister les notes.");
      return;
    }
    try {
      const res = await fetch(`/api/flashcards/${targetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: activeCard.notes }),
      });
      if (!res.ok) throw new Error("Échec de la sauvegarde des notes");
      await loadLibrary();
      toast.success("Notes enregistrées.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur de sauvegarde des notes.");
    }
  };

  const handleOpenCard = async (card: LibraryCard) => {
    try {
      const res = await fetch(`/api/flashcards/${card.id}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erreur de chargement");
      const full = json.data as ScholarcyFlashcard;
      setActiveCard(full);
      setSavedCardId(card.id);
      setInputText(full.sourceText);
      setSelectedDocId("");
      setOptions((prev) => ({
        ...prev,
        readingStyle: full.readingStyle,
        focusTopics: full.focusTopics,
      }));
      setActiveSpotId(full.spotlight[0]?.id ?? null);
      setCompiledPrompt("");
      setSubView("flashcard");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur de chargement de la fiche.");
    }
  };

  const handleDeleteCard = async (id: string) => {
    try {
      const res = await fetch(`/api/flashcards/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Erreur de suppression");
      if (savedCardId === id) setSavedCardId(null);
      await loadLibrary();
      toast.success("Flashcard retirée de la bibliothèque.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur de suppression.");
    }
  };

  const handleSynthesizeLibrary = async () => {
    const targetCards = filteredLibrary.length > 0 ? filteredLibrary : library;
    if (targetCards.length === 0) return;
    try {
      const res = await fetch("/api/flashcards/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: targetCards.map((c) => c.id) }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erreur de synthèse");
      setSynthesisText(json.data.synthesis as string);
      setSynthesisOpen(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur de synthèse.");
    }
  };

  const handleExport = (
    format: "md" | "bib" | "ris" | "csv" | "docx" | "xlsx" | "anki" | "json",
    extra?: { style?: CitationStyle; annotated?: boolean; includeRefs?: boolean }
  ) => {
    const targetCards = filteredLibrary.length > 0 ? filteredLibrary : library;
    const ids = targetCards.map((c) => c.id).join(",");
    const params = new URLSearchParams();
    params.set("format", format);
    if (ids) params.set("ids", ids);
    if (extra?.style) params.set("style", extra.style);
    if (extra?.annotated) params.set("annotated", "1");
    if (extra?.includeRefs === false) params.set("includeRefs", "0");
    downloadUrl(`/api/flashcards/export?${params.toString()}`);
  };

  // ── Sélection multi-fiches (comparateur & bibliographie, v2) ──

  const toggleSelectCard = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 12 ? prev : [...prev, id]
    );
  };

  const clearSelection = () => {
    setSelectedIds([]);
    setSelectionCards([]);
  };

  const loadSelectionCards = React.useCallback(async (ids?: string[]) => {
    const target = ids ?? selectedIds;
    if (target.length === 0) {
      setSelectionCards([]);
      return;
    }
    setSelectionLoading(true);
    try {
      const results = await Promise.all(
        target.map(async (id) => {
          const res = await fetch(`/api/flashcards/${id}`);
          const json = await res.json();
          return res.ok ? (json.data as ScholarcyFlashcard) : null;
        })
      );
      setSelectionCards(results.filter((c): c is ScholarcyFlashcard => c !== null));
    } catch {
      toast.error("Erreur de chargement des fiches sélectionnées.");
    } finally {
      setSelectionLoading(false);
    }
  }, [selectedIds]);

  // ── Localiser : saut direct vers le Spotlight (v2, S18) ──────

  const handleLocalize = (target: { spotId?: string; section?: string; sentence?: string }) => {
    if (!activeCard) return;
    let spotId = target.spotId;
    if (!spotId && target.sentence) {
      spotId = activeCard.spotlight.find((s) => s.sentence === target.sentence)?.id;
    }
    if (!spotId && target.section) {
      spotId = activeCard.spotlight.find((s) => s.section === target.section)?.id;
    }
    if (!spotId) {
      toast.info(
        "Aucun point Spotlight correspondant dans ce texte — utilisez la liste Spotlight."
      );
      return;
    }
    setSubView("spotlight");
    setActiveSpotId(spotId);
    // Le rendu Spotlight se monte au changement de sous-vue : délai court
    setTimeout(() => {
      const node = spotRefs.current[spotId];
      if (node) {
        node.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 160);
  };

  // ── Import en lot multi-fichiers (v2, S17) ─────────────

  const handleBatchFiles = async (files: FileList | File[]) => {
    const list = Array.from(files).slice(0, 20);
    if (list.length === 0) return;
    setIsBatching(true);
    setErrorMsg(null);
    let okCount = 0;
    let failCount = 0;
    const generated: ScholarcyFlashcard[] = [];
    for (let i = 0; i < list.length; i++) {
      setBatchProgress({ done: i, total: list.length, current: list[i].name });
      try {
        const fd = new FormData();
        fd.append("file", list[i]);
        fd.append("folder", folder);
        fd.append("save", "1");
        fd.append("options", JSON.stringify(options));
        const res = await fetch("/api/flashcards/import-file", { method: "POST", body: fd });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || `Erreur serveur (${res.status})`);
        okCount += (json.data.items as number) ?? 1;
        const fc = (json.data.flashcards as ScholarcyFlashcard[]) ?? [];
        generated.push(...fc);
      } catch (err) {
        failCount += 1;
        toast.error(
          `${list[i].name} : ${err instanceof Error ? err.message : "échec de l'import"}`
        );
      }
    }
    setBatchProgress(null);
    setIsBatching(false);
    await loadLibrary();
    if (generated.length > 0) {
      const last = generated[generated.length - 1];
      setActiveCard(last);
      setSavedCardId(last.id ?? null);
      setActiveSpotId(last.spotlight[0]?.id ?? null);
      setSubView("flashcard");
      toast.success(
        `Import terminé : ${okCount} fiche(s) générée(s) et enregistrée(s)${failCount > 0 ? `, ${failCount} fichier(s) en échec` : ""}.`
      );
    } else if (failCount === 0) {
      toast.info("Aucun contenu analysable dans les fichiers fournis.");
    }
  };

  // ── Import d'une liste d'URLs (web / arXiv, v2, S17) ─────────

  const handleImportUrls = async () => {
    const urls = urlsInput
      .split(/[\n;]+/)
      .map((u) => u.trim())
      .filter((u) => /^https?:\/\//i.test(u))
      .slice(0, 20);
    if (urls.length === 0) {
      setErrorMsg("Aucune URL valide (une URL http(s) par ligne).");
      return;
    }
    setIsBatching(true);
    setErrorMsg(null);
    let okCount = 0;
    let failCount = 0;
    const generated: ScholarcyFlashcard[] = [];
    for (let i = 0; i < urls.length; i++) {
      setBatchProgress({ done: i, total: urls.length, current: urls[i] });
      try {
        const res = await fetch("/api/flashcards/import-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: urls[i], folder, save: true, options }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || `Erreur serveur (${res.status})`);
        okCount += 1;
        generated.push(json.data.flashcard as ScholarcyFlashcard);
      } catch (err) {
        failCount += 1;
        toast.error(`${urls[i].slice(0, 60)} : ${err instanceof Error ? err.message : "échec"}`);
      }
    }
    setBatchProgress(null);
    setIsBatching(false);
    await loadLibrary();
    if (generated.length > 0) {
      const last = generated[generated.length - 1];
      setActiveCard(last);
      setSavedCardId(last.id ?? null);
      setActiveSpotId(last.spotlight[0]?.id ?? null);
      setSubView("flashcard");
      toast.success(
        `${okCount} fiche(s) importée(s) depuis le web${failCount > 0 ? `, ${failCount} échec(s)` : ""}.`
      );
    }
  };

  // ── Restauration d'un backup JSON (v2, S15) ────────────────

  const handleRestoreBackup = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as { cards?: unknown[] };
      if (!Array.isArray(parsed.cards) || parsed.cards.length === 0) {
        throw new Error("Sauvegarde sans fiche (clé « cards » absente ou vide).");
      }
      const res = await fetch("/api/flashcards/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cards: parsed.cards }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erreur de restauration");
      await loadLibrary();
      toast.success(
        `Bibliothèque restaurée : ${json.data.restored} fiche(s) recréée(s).`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sauvegarde JSON invalide.");
    }
  };

  const handleCopyPrompt = async () => {
    if (!compiledPrompt) return;
    await copyText(compiledPrompt);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 1800);
  };

  // ── Dérivés ───────────────────────────────────────────────────

  const folders = useMemo(
    () => ["Tous", ...Array.from(new Set(library.map((c) => c.folder)))],
    [library]
  );

  const filteredLibrary = useMemo(() => {
    return library.filter((c) => {
      const folderMatch = selectedFolder === "Tous" || c.folder === selectedFolder;
      const q = searchQuery.trim().toLowerCase();
      const queryMatch =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.authors.toLowerCase().includes(q) ||
        c.notes.toLowerCase().includes(q);
      return folderMatch && queryMatch;
    });
  }, [library, selectedFolder, searchQuery]);

  const renderedSpotlightDocument = useMemo(() => {
    if (!activeCard) return null;
    const text = activeCard.sourceText;
    const filtered = activeCard.spotlight
      .filter((s) => spotlightFilter === "all" || s.category === spotlightFilter)
      .filter((s) => s.end > s.start)
      .sort((a, b) => a.start - b.start);

    const nodes: React.ReactNode[] = [];
    let cursor = 0;

    for (const item of filtered) {
      if (item.start < cursor) continue;
      if (item.start > cursor) {
        nodes.push(<span key={`txt-${cursor}`}>{text.slice(cursor, item.start)}</span>);
      }
      const isSelected = activeSpotId === item.id;
      nodes.push(
        <span
          key={item.id}
          ref={(el) => {
            spotRefs.current[item.id] = el;
          }}
          onClick={() => setActiveSpotId(item.id)}
          className={`cursor-pointer transition ${HIGHLIGHT_META[item.category].mark} ${
            isSelected ? "ring-2 ring-foreground ring-offset-1" : ""
          }`}
          title={`${HIGHLIGHT_META[item.category].label} (${item.cueMatched})`}
        >
          {text.slice(item.start, item.end)}
        </span>
      );
      cursor = item.end;
    }

    if (cursor < text.length) {
      nodes.push(<span key="txt-end">{text.slice(cursor)}</span>);
    }
    return nodes;
  }, [activeCard, spotlightFilter, activeSpotId]);

  const jumpToSpotlight = (id: string) => {
    setActiveSpotId(id);
    const node = spotRefs.current[id];
    if (node) {
      node.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  // ── Rendu ─────────────────────────────────────────────────────

  return (
    <div className="space-y-4" aria-label="Module Flashcards Scholarcy">
      {/* Bandeau d'en-tête du module */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="gap-1 border-teal-300 bg-teal-50 text-teal-800 dark:border-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                  <BookOpen className="h-3 w-3" />
                  Flashcards Scholarcy · moteur local déterministe
                </Badge>
                <span className="font-mono text-[11px] text-muted-foreground">
                  Résumer → Analyser → Organiser → Synthétiser → Citer
                </span>
              </div>
              <h2 className="mt-1 text-xl font-semibold">
                Fiches de synthèse scientifique, Robo-Highlighter &amp; matrice de littérature
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-lg border bg-muted/40 p-1">
              <Button
                type="button"
                size="sm"
                variant={subView === "flashcard" ? "default" : "ghost"}
                onClick={() => setSubView("flashcard")}
                className="h-8 gap-1.5 text-xs"
              >
                <FileText className="h-3.5 w-3.5" />
                Flashcard &amp; import
              </Button>
              <Button
                type="button"
                size="sm"
                variant={subView === "spotlight" ? "default" : "ghost"}
                onClick={() => setSubView("spotlight")}
                className="h-8 gap-1.5 text-xs"
              >
                <HighlighterIcon className="h-3.5 w-3.5" />
                Spotlight ({activeCard?.spotlight.length ?? 0})
              </Button>
              <Button
                type="button"
                size="sm"
                variant={subView === "compare" ? "default" : "ghost"}
                onClick={() => {
                  if (selectedIds.length >= 2) {
                    void loadSelectionCards();
                  }
                  setSubView("compare");
                }}
                className="h-8 gap-1.5 text-xs"
              >
                <GitCompareArrows className="h-3.5 w-3.5" />
                Comparer{selectedIds.length > 0 ? ` (${selectedIds.length})` : ""}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={subView === "bibliography" ? "default" : "ghost"}
                onClick={() => {
                  if (selectedIds.length > 0) {
                    void loadSelectionCards();
                  }
                  setSubView("bibliography");
                }}
                className="h-8 gap-1.5 text-xs"
              >
                <BookMarked className="h-3.5 w-3.5" />
                Bibliographie
              </Button>
              <Button
                type="button"
                size="sm"
                variant={subView === "library" ? "default" : "ghost"}
                onClick={() => setSubView("library")}
                className="h-8 gap-1.5 text-xs"
              >
                <Library className="h-3.5 w-3.5" />
                Bibliothèque &amp; matrice ({library.length})
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-xs text-destructive">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            <strong>Erreur :</strong> {errorMsg}
          </span>
        </div>
      )}

      {/* Barre de progression d'import en lot (v2) */}
      {batchProgress && (
        <div className="rounded-lg border border-teal-300 bg-teal-50/60 px-4 py-3 dark:border-teal-700 dark:bg-teal-950/40">
          <div className="flex items-center justify-between text-xs font-semibold text-teal-900 dark:text-teal-300">
            <span>
              Importation en lot ({batchProgress.done + 1} / {batchProgress.total}) :{" "}
              <span className="font-mono">{batchProgress.current}</span>
            </span>
            <span className="font-mono">
              {Math.round(((batchProgress.done + 1) / batchProgress.total) * 100)}%
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-teal-100 dark:bg-teal-900/60">
            <div
              className="h-full rounded-full bg-teal-600 transition-all"
              style={{ width: `${((batchProgress.done + 1) / batchProgress.total) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* ════════ SOUS-VUE 1 : FLASHCARD & IMPORT ════════ */}
      {subView === "flashcard" && (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Colonne gauche : source + options */}
          <div className="space-y-4 lg:col-span-5">
            <Card>
              <CardContent className="space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Article / Mémoire / Chapitre source
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".txt,.md,.tex,text/plain"
                      onChange={handleFileUpload}
                      className="hidden"
                      aria-hidden="true"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 text-[11px]"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="h-3 w-3" />
                      Importer (.txt/.md/.tex)
                    </Button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Articles démo :
                  </span>
                  {SCHOLARCY_SAMPLE_PAPERS.map((paper) => (
                    <button
                      key={paper.id}
                      type="button"
                      onClick={() => {
                        setInputText(paper.text);
                        setSelectedDocId("");
                        setFolder(paper.folder);
                        void handleAnalyze(paper.text, options, paper.folder);
                      }}
                      className="rounded-md border bg-muted/40 px-2 py-0.5 text-[11px] font-medium transition hover:border-teal-400 hover:bg-teal-50 hover:text-teal-900 dark:hover:bg-teal-950/60 dark:hover:text-teal-300"
                    >
                      {paper.label}
                    </button>
                  ))}
                </div>

                <div>
                  <Label className="text-[11px] text-muted-foreground">
                    Ou sélectionner un document déjà importé (PDF/docx/txt)
                  </Label>
                  <Select value={selectedDocId} onValueChange={handleSelectDoc}>
                    <SelectTrigger className="mt-1 h-8 text-xs" aria-label="Documents importés">
                      <SelectValue placeholder="Aucun document sélectionné" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Aucun — texte collé ci-dessous</SelectItem>
                      {importedDocs.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.filename} ({d.fileType}, {d.textLength.toLocaleString("fr-FR")} car.)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <Textarea
                  value={inputText}
                  onChange={(e) => {
                    setInputText(e.target.value);
                    if (e.target.value && selectedDocId) setSelectedDocId("");
                  }}
                  rows={10}
                  placeholder="Collez ici un article scientifique (avec sections Résumé / Méthodologie / Résultats / Limites / Références)…"
                  className="resize-y text-xs"
                />

                <Separator />

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Enhance · style de lecture
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      Moteur NLP local{enrich && hasApiKey ? " + enrichissement IA" : ""}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {READING_STYLES.map((st) => (
                      <button
                        key={st.value}
                        type="button"
                        onClick={() => handleEnhanceChange(st.value)}
                        className={`rounded-lg border px-2.5 py-1.5 text-left transition ${
                          options.readingStyle === st.value
                            ? "border-teal-500 bg-teal-50 text-teal-950 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-200"
                            : "bg-card text-muted-foreground hover:bg-muted/60"
                        }`}
                      >
                        <div className="text-[11px] font-semibold">{st.label}</div>
                        <div className="text-[10px] text-muted-foreground">{st.desc}</div>
                      </button>
                    ))}
                  </div>

                  <div>
                    <Label className="text-[11px] text-muted-foreground">
                      Thèmes prioritaires — <em>Specific Topics</em> (jusqu&apos;à 5 mots-clés)
                    </Label>
                    <div className="mt-1 flex gap-1.5">
                      <Input
                        type="text"
                        value={topicsInput}
                        onChange={(e) => setTopicsInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleApplyTopics();
                          }
                        }}
                        placeholder="Ex. Winnowing, LZW, fidélité, limites…"
                        className="h-8 flex-1 text-xs"
                      />
                      <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={handleApplyTopics}>
                        Filtrer
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-4 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <span className="text-muted-foreground">Highlights :</span>
                        <Select
                          value={String(options.highlightCount)}
                          onValueChange={(v) =>
                            setOptions((prev) => ({ ...prev, highlightCount: Number(v) }))
                          }
                        >
                          <SelectTrigger className="h-7 w-16 text-xs" aria-label="Nombre de highlights">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {[3, 5, 7, 10].map((n) => (
                              <SelectItem key={n} value={String(n)}>
                                {n}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Checkbox
                          id="fc-third-person"
                          checked={options.thirdPerson}
                          onCheckedChange={(v) =>
                            setOptions((prev) => ({ ...prev, thirdPerson: v === true }))
                          }
                        />
                        <Label htmlFor="fc-third-person" className="text-[11px]">
                          3ᵉ personne
                        </Label>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Checkbox
                          id="fc-tables"
                          checked={options.extractTablesAndFigures}
                          onCheckedChange={(v) =>
                            setOptions((prev) => ({ ...prev, extractTablesAndFigures: v === true }))
                          }
                        />
                        <Label htmlFor="fc-tables" className="text-[11px]">
                          Tableaux &amp; figures
                        </Label>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Checkbox
                          id="fc-enrich"
                          checked={enrich}
                          onCheckedChange={(v) => setEnrich(v === true)}
                        />
                        <Label htmlFor="fc-enrich" className="text-[11px]">
                          Enrichissement IA
                        </Label>
                        {enrich && !hasApiKey && (
                          <span className="text-[10px] text-amber-600 dark:text-amber-400">
                            (config IA absente → local)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <Label htmlFor="fc-folder" className="text-[11px] text-muted-foreground">
                        Dossier
                      </Label>
                      <Input
                        id="fc-folder"
                        type="text"
                        value={folder}
                        onChange={(e) => setFolder(e.target.value)}
                        className="mt-1 h-8 w-48 text-xs"
                      />
                    </div>
                    <Button
                      type="button"
                      disabled={isAnalyzing || (!inputText.trim() && !selectedDocId)}
                      onClick={() => void handleAnalyze()}
                      className="gap-1.5"
                    >
                      {isAnalyzing ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {isAnalyzing ? "Analyse…" : "Générer la Flashcard"}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Import en lot & web (v2, S17) */}
            <Card>
              <CardContent className="space-y-3 p-4">
                <div className="flex items-center gap-1.5">
                  <FileUp className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Import en lot — illimité (v2)
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  Glissez N fichiers (PDF, DOCX, PPTX, LaTeX, HTML/XML, MD, TXT, Zotero .bib,
                  EndNote .ris) — chaque fichier produit une fiche analysée et enregistrée.
                  Un .bib/.ris peut produire plusieurs fiches.
                </p>
                <input
                  ref={batchInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.docx,.pptx,.tex,.latex,.html,.htm,.xml,.md,.txt,.bib,.bibtex,.ris"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      void handleBatchFiles(e.target.files);
                    }
                    e.target.value = "";
                  }}
                  className="hidden"
                  aria-hidden="true"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 gap-1.5 text-xs"
                  disabled={isBatching}
                  onClick={() => batchInputRef.current?.click()}
                >
                  {isBatching ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FileUp className="h-3.5 w-3.5" />
                  )}
                  Sélectionner N fichiers…
                </Button>

                <Separator className="my-1" />

                <div className="flex items-center gap-1.5">
                  <Link2 className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Import URL / arXiv
                  </span>
                </div>
                <Textarea
                  rows={2}
                  value={urlsInput}
                  onChange={(e) => setUrlsInput(e.target.value)}
                  placeholder={"https://arxiv.org/abs/1706.03762\nhttps://exemple.org/article-scientifique"}
                  className="text-xs font-mono"
                  aria-label="Liste d'URLs à importer (une par ligne)"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 gap-1.5 text-xs"
                  disabled={isBatching || !urlsInput.trim()}
                  onClick={() => void handleImportUrls()}
                >
                  {isBatching ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5" />
                  )}
                  Importer les URLs ({urlsInput.split(/[\n;]+/).filter((u) => /^https?:\/\//i.test(u.trim())).length})
                </Button>

                <Separator className="my-1" />

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Sauvegarde / restauration JSON
                  </span>
                  <input
                    ref={restoreInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleRestoreBackup(f);
                      e.target.value = "";
                    }}
                    className="hidden"
                    aria-hidden="true"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 gap-1 text-[11px]"
                    onClick={() => restoreInputRef.current?.click()}
                  >
                    <Upload className="h-3 w-3" />
                    Restaurer un backup…
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Colonne droite : fiche interactive */}
          <div className="lg:col-span-7">
            {activeCard ? (
              <Card>
                <CardContent className="p-0">
                  {/* Bandeau métadonnées */}
                  <div className="border-b bg-muted/30 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide">
                          <Badge variant="secondary" className="font-mono">
                            {activeCard.language.toUpperCase()}
                          </Badge>
                          <Badge variant="outline" className="font-mono uppercase">
                            {activeCard.sourceFormat ?? "md"}
                          </Badge>
                          {activeCard.sourceUrl && (
                            <a
                              href={activeCard.sourceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-0.5 font-mono text-[10px] text-teal-700 hover:underline dark:text-teal-300"
                              title={activeCard.sourceUrl}
                            >
                              source web <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          )}
                          {activeCard.studyDesign && (
                            <Badge
                              variant="outline"
                              className="font-mono border-violet-300 bg-violet-50 text-violet-900 dark:border-violet-700 dark:bg-violet-950/60 dark:text-violet-300"
                              title="Plan d'étude détecté par le moteur"
                            >
                              Plan : {activeCard.studyDesign}
                            </Badge>
                          )}
                          <Badge variant="outline">{activeCard.folder}</Badge>
                          <Badge className="border-emerald-300 bg-emerald-50 font-mono text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300" variant="outline">
                            Qualité {activeCard.qualityScore}/100
                          </Badge>
                          <Badge variant="outline" className="font-mono border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                            Gain temps ~{activeCard.timeSavedPct}%
                          </Badge>
                          {activeCard.engineUsed === "llm" && (
                            <Badge variant="outline" className="gap-1 border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
                              <Cpu className="h-3 w-3" /> Enrichi IA
                            </Badge>
                          )}
                        </div>
                        <h3 className="mt-1.5 text-lg font-semibold leading-snug">{activeCard.title}</h3>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {activeCard.authors} ({activeCard.year}) · {activeCard.wordCount} mots (~
                          {activeCard.estimatedReadingMinutes} min de lecture) · Échantillon :{" "}
                          <strong>{activeCard.sampleSizeDetected}</strong>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 gap-1 text-[11px]"
                          disabled={isSaving || Boolean(savedCardId)}
                          onClick={() => void handleSaveToLibrary()}
                        >
                          {isSaving ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <BookmarkPlus className="h-3.5 w-3.5" />
                          )}
                          {savedCardId ? "Enregistrée" : "Sauvegarder"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 gap-1 text-[11px]"
                          onClick={() => {
                            setSynthesisText(activeCard.literatureReviewSnippet);
                            setSynthesisOpen(true);
                          }}
                        >
                          <Wand2 className="h-3.5 w-3.5" />
                          Synthèse prête à citer
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Onglets internes */}
                  <Tabs value={cardTab} onValueChange={setCardTab} className="w-full">
                    <div className="border-b px-4 pt-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <TabsList className="h-auto flex-wrap justify-start gap-1 bg-transparent p-0">
                          <TabsTrigger value="overview" className="text-[11px]">Synopsis &amp; concepts</TabsTrigger>
                          <TabsTrigger value="sections" className="text-[11px]">
                            Sections IMRaD ({activeCard.sections.length})
                          </TabsTrigger>
                          <TabsTrigger value="comparative" className="text-[11px]">
                            Comparative &amp; qualité ({activeCard.comparativeClaims.length})
                          </TabsTrigger>
                          <TabsTrigger value="revision" className="text-[11px]">
                            Révision Q/R ({(activeCard.studyCards ?? []).length})
                          </TabsTrigger>
                          <TabsTrigger value="references" className="text-[11px]">
                            Références ({activeCard.references.length}) &amp; tableaux ({activeCard.tablesAndFigures.length})
                          </TabsTrigger>
                          <TabsTrigger value="prompt" className="text-[11px]">Prompt</TabsTrigger>
                        </TabsList>

                        {/* Confort de lecture (v2, S19 — scoped au lecteur) */}
                        <div className="flex flex-wrap items-center gap-1 pb-2">
                          <span className="flex items-center gap-1 text-[10px] font-semibold text-muted-foreground">
                            <Type className="h-3 w-3" />
                          </span>
                          {([
                            { value: "paper", label: "Papier" },
                            { value: "sepia", label: "Sépia" },
                            { value: "dark", label: "Sombre" },
                          ]).map((t) => (
                            <button
                              key={t.value}
                              type="button"
                              onClick={() => setReaderTheme(t.value as "paper" | "sepia" | "dark")}
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                                readerTheme === t.value
                                  ? "bg-foreground text-background"
                                  : "border bg-card text-muted-foreground hover:bg-muted"
                              }`}
                              aria-pressed={readerTheme === t.value}
                            >
                              {t.label}
                            </button>
                          ))}
                          <div className="ml-1 flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => setReaderFontPct((p) => Math.max(80, p - 10))}
                              className="rounded-md border px-1.5 py-0.5 text-[10px] font-bold hover:bg-muted"
                              aria-label="Réduire la taille du texte"
                            >
                              A−
                            </button>
                            <button
                              type="button"
                              onClick={() => setReaderFontPct((p) => Math.min(150, p + 10))}
                              className="rounded-md border px-1.5 py-0.5 text-[10px] font-bold hover:bg-muted"
                              aria-label="Augmenter la taille du texte"
                            >
                              A+
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => setDyslexiaMode((v) => !v)}
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                              dyslexiaMode
                                ? "bg-teal-600 text-white"
                                : "border bg-card text-muted-foreground hover:bg-muted"
                            }`}
                            aria-pressed={dyslexiaMode}
                            title="Espacement adapté à la dyslexie"
                          >
                            Dyslexie
                          </button>
                        </div>
                      </div>
                    </div>

                    <div
                      className={
                        readerTheme === "sepia"
                          ? "bg-[#f4eddc] text-[#3d3225]"
                          : readerTheme === "dark"
                            ? "bg-[#191713] text-[#e4dfd5]"
                            : ""
                      }
                      style={{
                        fontSize: `${readerFontPct}%`,
                        ...(dyslexiaMode
                          ? { letterSpacing: "0.05em", wordSpacing: "0.16em", lineHeight: 1.9 }
                          : {}),
                      }}
                    >
                    <ScrollArea className="h-[540px]">
                      <div className="space-y-4 p-4">
                        {/* ── Synopsis & Concepts ── */}
                        <TabsContent value="overview" className="mt-0 space-y-4">
                          <div>
                            <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                              Concepts clés &amp; glossaire (cliquables vers Wikipédia) — {activeCard.keyConcepts.length}
                            </h4>
                            <div className="flex flex-wrap gap-1.5">
                              {activeCard.keyConcepts.map((c) => (
                                <a
                                  key={c.term}
                                  href={c.wikipediaUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  title={c.definition}
                                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition hover:border-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/60 ${
                                    c.isAcronym
                                      ? "border-teal-300 bg-teal-50/70 text-teal-900 dark:border-teal-700 dark:bg-teal-950/60 dark:text-teal-300"
                                      : "bg-card text-foreground/80"
                                  }`}
                                >
                                  <span>{c.term}</span>
                                  <span className="font-mono text-[9px] text-muted-foreground">×{c.frequency}</span>
                                  <ExternalLink className="h-2.5 w-2.5 opacity-60" />
                                </a>
                              ))}
                              {activeCard.keyConcepts.length === 0 && (
                                <p className="text-xs text-muted-foreground">Aucun concept extrait.</p>
                              )}
                            </div>
                          </div>

                          <div className="rounded-xl border border-teal-300/80 bg-teal-50/40 p-3.5 dark:border-teal-700 dark:bg-teal-950/40">
                            <div className="mb-1 flex items-center justify-between">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-teal-900 dark:text-teal-300">
                                Synopsis (vue d&apos;ensemble)
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setSynthesisText(activeCard.synopsis);
                                  setSynthesisOpen(true);
                                }}
                                className="text-[11px] font-semibold text-teal-700 hover:underline dark:text-teal-300"
                              >
                                Ouvrir &amp; copier →
                              </button>
                            </div>
                            <p className="text-xs leading-relaxed">{activeCard.synopsis}</p>
                          </div>

                          <div className="rounded-xl border bg-muted/30 p-3.5">
                            <div className="mb-1 flex items-center justify-between">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                                Résumé calibré — style :{" "}
                                <span className="text-teal-700 dark:text-teal-300">
                                  {READING_STYLES.find((s) => s.value === activeCard.readingStyle)?.label}
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setSynthesisText(activeCard.enhancedSummary);
                                  setSynthesisOpen(true);
                                }}
                                className="text-[11px] font-semibold text-teal-700 hover:underline dark:text-teal-300"
                              >
                                Ouvrir &amp; copier →
                              </button>
                            </div>
                            <div className="whitespace-pre-wrap text-xs leading-relaxed">{activeCard.enhancedSummary}</div>
                          </div>

                          <div>
                            <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                              Points clés — Highlights ({activeCard.highlights.length}) — saut direct au texte intégral
                            </h4>
                            <ul className="space-y-1.5">
                              {(activeCard.highlightEntries?.length
                                ? activeCard.highlightEntries
                                : activeCard.highlights.map((text) => ({
                                    text,
                                    section: "",
                                    start: 0,
                                    end: 0,
                                    spotlightId: undefined,
                                  }))
                              ).map((hl, idx) => (
                                <li
                                  key={idx}
                                  className="flex items-start gap-2 rounded-lg border bg-card px-3 py-2 text-xs leading-relaxed"
                                >
                                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-teal-100 font-mono text-[10px] font-bold text-teal-900 dark:bg-teal-950 dark:text-teal-300">
                                    {idx + 1}
                                  </span>
                                  <span className="min-w-0 flex-1">{hl.text}</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleLocalize({ spotId: hl.spotlightId, sentence: hl.text })
                                    }
                                    className="flex shrink-0 items-center gap-0.5 rounded-md border bg-muted/40 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950/60"
                                    title="Ouvrir le Spotlight centré sur cette phrase"
                                  >
                                    <Crosshair className="h-2.5 w-2.5" />
                                    Localiser
                                  </button>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="rounded-xl border bg-muted/30 p-3">
                            <Label className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                              <StickyNote className="h-3.5 w-3.5 text-amber-600" />
                              Notes &amp; annotations personnelles
                            </Label>
                            <Textarea
                              rows={2}
                              value={activeCard.notes}
                              onChange={(e) => handleUpdateNotes(e.target.value)}
                              onBlur={() => void persistNotes()}
                              placeholder="Remarques critiques, liens avec votre thèse, questions de suivi…"
                              className="text-xs"
                            />
                          </div>
                        </TabsContent>

                        {/* ── Sections IMRaD ── */}
                        <TabsContent value="sections" className="mt-0 space-y-3">
                          {activeCard.sections.map((sec, idx) => (
                            <div key={idx} className="rounded-xl border bg-muted/30 p-3.5">
                              <div className="mb-1.5 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <Layers className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                                  <h4 className="text-xs font-bold">{sec.sectionTitle}</h4>
                                  <Badge variant="outline" className="font-mono text-[10px]">
                                    {sec.canonicalType}
                                  </Badge>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-[10px] text-muted-foreground">
                                    {sec.wordCount} mots
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleLocalize({ section: sec.sectionTitle })}
                                    className="flex items-center gap-0.5 rounded-md border bg-card px-1.5 py-0.5 text-[10px] font-semibold text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950/60"
                                    title="Localiser cette section dans le Spotlight"
                                  >
                                    <Crosshair className="h-2.5 w-2.5" />
                                    Localiser
                                  </button>
                                </div>
                              </div>
                              <p className="text-xs leading-relaxed">{sec.summary}</p>
                            </div>
                          ))}
                        </TabsContent>

                        {/* ── Comparatif & qualité ── */}
                        <TabsContent value="comparative" className="mt-0 space-y-4">
                          <div>
                            <div className="mb-2 flex items-center gap-1.5">
                              <GitCompareArrows className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Analyse comparative (positionnement face aux travaux antérieurs)
                              </h4>
                            </div>

                            {activeCard.comparativeClaims.length > 0 ? (
                              <div className="space-y-2">
                                {activeCard.comparativeClaims.map((claim) => (
                                  <div key={claim.id} className="rounded-xl border bg-muted/30 p-3">
                                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                                      <Badge variant="outline" className={`text-[10px] font-semibold ${RELATION_META[claim.relation].cls}`}>
                                        {RELATION_META[claim.relation].label}
                                      </Badge>
                                      <span className="text-[10px] text-muted-foreground">
                                        Section : {claim.section}
                                      </span>
                                      {claim.citedContext.map((cit, i) => (
                                        <Badge key={i} variant="secondary" className="font-mono text-[10px]">
                                          {cit}
                                        </Badge>
                                      ))}
                                    </div>
                                    <p className="text-xs leading-relaxed">{claim.sentence}</p>
                                    <div className="mt-1.5">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleLocalize({ sentence: claim.sentence })
                                        }
                                        className="flex items-center gap-0.5 rounded-md border bg-card px-1.5 py-0.5 text-[10px] font-semibold text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950/60"
                                        title="Ouvrir le Spotlight centré sur cette affirmation"
                                      >
                                        <Crosshair className="h-2.5 w-2.5" />
                                        Localiser
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="rounded-xl border border-dashed p-4 text-xs text-muted-foreground">
                                Aucune comparaison explicite avec des études antérieures détectée dans ce passage.
                              </p>
                            )}
                          </div>

                          <div>
                            <div className="mb-2 flex items-center justify-between">
                              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                Indicateur de qualité scientifique ({activeCard.qualityScore}/100)
                              </h4>
                              {activeCard.metricsDetected.length > 0 && (
                                <span className="font-mono text-[10px] text-teal-700 dark:text-teal-300">
                                  Métriques : {activeCard.metricsDetected.slice(0, 4).join(" · ")}
                                </span>
                              )}
                            </div>
                            <div className="grid gap-2 sm:grid-cols-2">
                              {activeCard.qualitySignals.map((sig) => (
                                <div key={sig.label} className="rounded-xl border bg-card p-3">
                                  <div className="flex items-center justify-between">
                                    <span className="flex items-center gap-1.5 text-xs font-semibold">
                                      {sig.present ? (
                                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                      ) : (
                                        <AlertCircle className="h-3.5 w-3.5 text-amber-500" />
                                      )}
                                      {sig.label}
                                    </span>
                                    <span className="font-mono text-xs font-bold text-teal-700 dark:text-teal-300">
                                      {sig.score}
                                    </span>
                                  </div>
                                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                    <div
                                      className="h-full rounded-full bg-teal-500"
                                      style={{ width: `${sig.score}%` }}
                                    />
                                  </div>
                                  <p className="mt-1.5 text-[11px] text-muted-foreground">{sig.detail}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        </TabsContent>

                        {/* ── Révision active Q/R (v2, S11) ── */}
                        <TabsContent value="revision" className="mt-0 space-y-3">
                          <StudyRecallDeck card={activeCard} />
                        </TabsContent>

                        {/* ── Références & tableaux ── */}
                        <TabsContent value="references" className="mt-0 space-y-4">
                          <div>
                            <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              <Table2 className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                              Tableaux &amp; figures extraits ({activeCard.tablesAndFigures.length})
                            </h4>
                            {activeCard.tablesAndFigures.length > 0 ? (
                              <div className="space-y-3">
                                {activeCard.tablesAndFigures.map((item) => (
                                  <div key={item.id} className="rounded-xl border bg-muted/30 p-3">
                                    <div className="mb-1.5 text-xs font-semibold">
                                      <Badge variant="secondary" className="mr-1.5 font-mono text-[10px]">
                                        {item.label}
                                      </Badge>
                                      {item.caption}
                                    </div>
                                    {item.headers && item.rows && (
                                      <div className="mt-2 overflow-x-auto rounded-lg border bg-card">
                                        <table className="w-full border-collapse text-left text-[11px]">
                                          <thead>
                                            <tr className="border-b bg-muted/50">
                                              {item.headers.map((h, i) => (
                                                <th key={i} className="px-2.5 py-1.5 font-semibold">
                                                  {h}
                                                </th>
                                              ))}
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y">
                                            {item.rows.map((r, rIdx) => (
                                              <tr key={rIdx}>
                                                {r.map((cell, cIdx) => (
                                                  <td key={cIdx} className="px-2.5 py-1.5">
                                                    {cell}
                                                  </td>
                                                ))}
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-muted-foreground">
                                Aucun tableau Markdown ou légende Figure/Tableau détecté.
                              </p>
                            )}
                          </div>

                          <div>
                            <div className="mb-2 flex items-center justify-between">
                              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                <Quote className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                                Bibliographie extraite ({activeCard.references.length})
                              </h4>
                              {activeCard.inTextCitations.length > 0 && (
                                <span className="font-mono text-[10px] text-muted-foreground">
                                  {activeCard.inTextCitations.length} citation(s) dans le texte
                                </span>
                              )}
                            </div>
                            {activeCard.references.length > 0 ? (
                              <div className="space-y-2">
                                {activeCard.references.map((ref) => (
                                  <div
                                    key={ref.id}
                                    className="rounded-xl border bg-card p-3 text-xs"
                                  >
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                      <div className="min-w-0 flex-1">
                                        <div className="font-semibold">{ref.title}</div>
                                        <div className="mt-0.5 text-[11px] text-muted-foreground">
                                          {ref.authors} ({ref.year}) ·{" "}
                                          <code className="rounded bg-muted px-1 font-mono text-[10px]">
                                            @{ref.citationKey}
                                          </code>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-1.5">
                                        {ref.openAccessUrl && (
                                          <a
                                            href={ref.openAccessUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="flex items-center gap-1 rounded-md bg-teal-50 px-2 py-1 text-[10px] font-semibold text-teal-800 hover:bg-teal-100 dark:bg-teal-950/60 dark:text-teal-300 dark:hover:bg-teal-900/60"
                                          >
                                            {ref.arxivId ? "arXiv" : "DOI"}
                                            <ExternalLink className="h-2.5 w-2.5" />
                                          </a>
                                        )}
                                        <a
                                          href={ref.scholarUrl}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="flex items-center gap-1 rounded-md border bg-muted/40 px-2 py-1 text-[10px] font-medium hover:bg-muted"
                                        >
                                          Scholar
                                          <ExternalLink className="h-2.5 w-2.5" />
                                        </a>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-muted-foreground">
                                Ajoutez une section « Références » ou « Bibliographie » dans votre document pour
                                extraire les fiches BibTeX/RIS.
                              </p>
                            )}
                          </div>
                        </TabsContent>

                        {/* ── Prompt ── */}
                        <TabsContent value="prompt" className="mt-0 space-y-3">
                          <div className="flex items-center justify-between rounded-xl border border-teal-300 bg-teal-50/50 px-3 py-2 text-xs text-teal-950 dark:border-teal-700 dark:bg-teal-950/40 dark:text-teal-200">
                            <span className="flex items-center gap-1.5 font-medium">
                              <Terminal className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                              Prompt structuré Scholarcy (prêt pour toute API LLM configurée)
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              variant="default"
                              className="h-7 gap-1 text-[11px]"
                              onClick={() => void handleCopyPrompt()}
                            >
                              {copiedPrompt ? (
                                <>
                                  <Check className="h-3 w-3" /> Copié
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" /> Copier
                                </>
                              )}
                            </Button>
                          </div>
                          <pre className="whitespace-pre-wrap rounded-xl border bg-muted/30 p-3.5 font-mono text-[11px] leading-relaxed">
                            {compiledPrompt || "Analysez un article pour compiler le prompt."}
                          </pre>
                        </TabsContent>
                      </div>
                    </ScrollArea>
                    </div>
                  </Tabs>

                  {/* Pied : exports multi-formats */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/30 px-4 py-2.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Export de la fiche (Obsidian · Zotero · EndNote · Anki)
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {([
                        { fmt: "md" as const, label: "Markdown (.md)" },
                        { fmt: "bib" as const, label: "BibTeX (.bib)" },
                        { fmt: "ris" as const, label: "RIS (.ris)" },
                        { fmt: "docx" as const, label: "Word (.docx)" },
                        { fmt: "anki" as const, label: "Anki (.tsv)" },
                      ]).map(({ fmt, label }) => (
                        <Button
                          key={fmt}
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 gap-1 text-[11px]"
                          onClick={() => {
                            if (!savedCardId) {
                              toast.info("Enregistrez d'abord la flashcard pour exporter depuis la bibliothèque.");
                              return;
                            }
                            downloadUrl(`/api/flashcards/export?format=${fmt}&ids=${savedCardId}`);
                          }}
                        >
                          <Download className="h-3 w-3" />
                          {label}
                        </Button>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="flex h-full min-h-[320px] flex-col items-center justify-center gap-3 p-8 text-center">
                  <BookOpen className="h-8 w-8 text-muted-foreground" />
                  <h3 className="text-sm font-semibold">Aucune flashcard active</h3>
                  <p className="max-w-sm text-xs text-muted-foreground">
                    Collez un article scientifique, importez un fichier texte ou sélectionnez un document
                    déjà importé, puis cliquez sur « Générer la Flashcard ». Le moteur local analyse le
                    texte hors-ligne, sans appel IA.
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* ════════ SOUS-VUE 2 : SPOTLIGHT (ROBO-HIGHLIGHTER) ════════ */}
      {subView === "spotlight" && (
        <div className="grid gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardContent className="p-0">
              <div className="border-b bg-muted/30 p-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    <HighlighterIcon className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                    Robo-Highlighter · points Spotlight
                  </h3>
                  <span className="font-mono text-[10px] text-muted-foreground">Cliquez pour localiser</span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setSpotlightFilter("all")}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition ${
                      spotlightFilter === "all"
                        ? "bg-foreground text-background"
                        : "border bg-card text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    Tous ({activeCard?.spotlight.length ?? 0})
                  </button>
                  {(Object.keys(HIGHLIGHT_META) as HighlightCategory[]).map((cat) => {
                    const count = activeCard?.spotlight.filter((s) => s.category === cat).length ?? 0;
                    if (count === 0) return null;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSpotlightFilter(cat)}
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold transition ${
                          spotlightFilter === cat
                            ? `${HIGHLIGHT_META[cat].badge} ring-1 ring-foreground/30`
                            : "bg-card text-muted-foreground hover:bg-muted"
                        }`}
                      >
                        {HIGHLIGHT_META[cat].label} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              <ScrollArea className="h-[520px]">
                <div className="space-y-2 p-3">
                  {(activeCard?.spotlight ?? [])
                    .filter((s) => spotlightFilter === "all" || s.category === spotlightFilter)
                    .map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => jumpToSpotlight(item.id)}
                        className={`w-full rounded-xl border p-3 text-left transition ${
                          activeSpotId === item.id
                            ? "border-teal-500 bg-teal-50/40 dark:bg-teal-950/40"
                            : "bg-muted/30 hover:bg-card"
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <Badge variant="outline" className={`text-[10px] font-semibold ${HIGHLIGHT_META[item.category].badge}`}>
                            {HIGHLIGHT_META[item.category].label}
                          </Badge>
                          <span className="truncate font-mono text-[10px] text-muted-foreground">
                            {item.section}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed">{item.sentence}</p>
                      </button>
                    ))}
                  {(!activeCard || activeCard.spotlight.length === 0) && (
                    <p className="p-4 text-xs text-muted-foreground">
                      {activeCard
                        ? "Aucun point surligné détecté dans cette fiche."
                        : "Générez d'abord une flashcard (sous-vue « Flashcard & import »)."}
                    </p>
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardContent className="p-0">
              <div className="flex items-center justify-between border-b bg-muted/30 px-4 py-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Lecture guidée du texte intégral (Spotlight Reader)
                </span>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {activeCard ? `${activeCard.wordCount} mots` : "—"}
                </span>
              </div>
              <ScrollArea className="h-[520px]">
                <div className="whitespace-pre-wrap p-5 text-sm leading-7">
                  {activeCard && renderedSpotlightDocument ? (
                    renderedSpotlightDocument
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      Générez d&apos;abord une flashcard pour afficher le texte surligné.
                    </span>
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ════════ SOUS-VUE 3 : BIBLIOTHÈQUE & MATRICE ════════ */}
      {subView === "library" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Rechercher par titre, auteur ou note…"
                    className="w-64 pl-8 text-xs"
                    aria-label="Recherche dans la bibliothèque"
                  />
                </div>

                <div className="flex flex-wrap gap-1">
                  {folders.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setSelectedFolder(f)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                        selectedFolder === f
                          ? "bg-foreground text-background"
                          : "border bg-muted/40 text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(["md", "bib", "ris", "csv"] as const).map((fmt) => (
                    <Button
                      key={fmt}
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 gap-1 text-[11px]"
                      disabled={filteredLibrary.length === 0 && library.length === 0}
                      onClick={() => handleExport(fmt)}
                    >
                      <Download className="h-3 w-3" />
                      {fmt.toUpperCase()}
                    </Button>
                  ))}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 gap-1 text-[11px]"
                    disabled={filteredLibrary.length === 0 && library.length === 0}
                    onClick={() => handleExport("xlsx")}
                    title="Excel 3 onglets : matrice, bibliographie, concepts"
                  >
                    <Download className="h-3 w-3" />
                    XLSX
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 gap-1 text-[11px]"
                    disabled={filteredLibrary.length === 0 && library.length === 0}
                    onClick={() => handleExport("docx", { style: bibStyle, annotated: true })}
                    title="Word : fiches + bibliographie formatée"
                  >
                    <Download className="h-3 w-3" />
                    DOCX
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 gap-1 text-[11px]"
                    disabled={filteredLibrary.length === 0 && library.length === 0}
                    onClick={() => handleExport("anki")}
                    title="Deck Anki des cartes Q/R"
                  >
                    <Download className="h-3 w-3" />
                    ANKI
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 gap-1 text-[11px]"
                    disabled={filteredLibrary.length === 0 && library.length === 0}
                    onClick={() => handleExport("json")}
                    title="Sauvegarde JSON restaurable"
                  >
                    <Download className="h-3 w-3" />
                    JSON
                  </Button>
                </div>
                {selectedIds.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-8 gap-1.5 text-[11px]"
                    onClick={clearSelection}
                  >
                    <Trash2 className="h-3 w-3" />
                    Désélectionner
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  className="h-8 gap-1.5 text-xs"
                  disabled={filteredLibrary.length === 0 && library.length === 0}
                  onClick={() => void handleSynthesizeLibrary()}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  Générer la revue ({(filteredLibrary.length || library.length)} études)
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              <div className="border-b bg-muted/30 px-4 py-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Matrice de revue de littérature (comparaison multi-articles)
                </h3>
              </div>
              {libraryLoading ? (
                <div className="flex items-center justify-center gap-2 p-10 text-xs text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Chargement de la bibliothèque…
                </div>
              ) : filteredLibrary.length === 0 ? (
                <div className="p-10 text-center text-xs text-muted-foreground">
                  {library.length === 0
                    ? "Bibliothèque vide — analysez un article puis cliquez sur « Sauvegarder »."
                    : "Aucune fiche ne correspond aux filtres actifs."}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[36px]" aria-label="Sélection">
                          <Checkbox
                            checked={
                              filteredLibrary.length > 0 &&
                              filteredLibrary.every((c) => selectedIds.includes(c.id))
                            }
                            onCheckedChange={(v) => {
                              if (v === true) {
                                setSelectedIds(
                                  Array.from(
                                    new Set([...selectedIds, ...filteredLibrary.map((c) => c.id)])
                                  ).slice(0, 12)
                                );
                              } else {
                                setSelectedIds(
                                  selectedIds.filter(
                                    (id) => !filteredLibrary.some((c) => c.id === id)
                                  )
                                );
                              }
                            }}
                            aria-label="Tout sélectionner"
                          />
                        </TableHead>
                        <TableHead className="w-[230px]">Étude / Auteurs</TableHead>
                        <TableHead>Qualité &amp; n</TableHead>
                        <TableHead>Méthodologie</TableHead>
                        <TableHead>Résultats majeurs</TableHead>
                        <TableHead>Limites</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredLibrary.map((card) => (
                        <TableRow key={card.id} className="align-top">
                          <TableCell>
                            <Checkbox
                              checked={selectedIds.includes(card.id)}
                              onCheckedChange={() => toggleSelectCard(card.id)}
                              aria-label={`Sélectionner ${card.title.slice(0, 40)}`}
                            />
                          </TableCell>
                          <TableCell className="max-w-[230px]">
                            <div className="font-semibold">{card.title}</div>
                            <div className="mt-0.5 text-[11px] text-muted-foreground">
                              {card.authors} ({card.year})
                            </div>
                            <Badge variant="outline" className="mt-1 text-[10px]">
                              {card.folder}
                            </Badge>
                          </TableCell>
                          <TableCell className="whitespace-nowrap font-mono text-[11px]">
                            <div className="font-bold text-teal-700 dark:text-teal-300">{card.qualityScore}/100</div>
                            <div className="text-muted-foreground">{card.wordCount} mots</div>
                          </TableCell>
                          <TableCell className="max-w-[240px] text-[11px] leading-relaxed text-muted-foreground">
                            {card.matrix.methodsSummary.slice(0, 175)}
                            {card.matrix.methodsSummary.length > 175 ? "…" : ""}
                          </TableCell>
                          <TableCell className="max-w-[260px] text-[11px] leading-relaxed">
                            {card.matrix.findingsSummary.slice(0, 185)}
                            {card.matrix.findingsSummary.length > 185 ? "…" : ""}
                          </TableCell>
                          <TableCell className="max-w-[220px] text-[11px] leading-relaxed text-muted-foreground">
                            {card.matrix.limitationsSummary.slice(0, 160)}
                            {card.matrix.limitationsSummary.length > 160 ? "…" : ""}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-7 text-[11px]"
                                onClick={() => void handleOpenCard(card)}
                              >
                                Ouvrir
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-7 px-1.5 text-muted-foreground hover:text-destructive"
                                onClick={() => void handleDeleteCard(card.id)}
                                aria-label="Retirer de la bibliothèque"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ════════ SOUS-VUE 4 : COMPARER (v2, S12) ════════ */}
      {subView === "compare" && (
        selectionLoading ? (
          <Card>
            <CardContent className="flex items-center justify-center gap-2 p-10 text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Chargement des fiches sélectionnées…
            </CardContent>
          </Card>
        ) : selectionCards.length >= 2 ? (
          <StudyComparisonPanel cards={selectionCards} />
        ) : (
          <Card>
            <CardContent className="flex flex-col items-center justify-center gap-3 p-10 text-center">
              <GitCompareArrows className="h-8 w-8 text-muted-foreground" />
              <h3 className="text-sm font-semibold">Comparer 2 à N études côte-à-côte</h3>
              <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
                Cochez au moins deux fiches dans la bibliothèque (colonne de gauche), puis
                revenez ici : concepts communs vs spécifiques, barres de qualité, tableau
                critère par critère et synthèse transversale prête à citer.
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 gap-1.5 text-xs"
                onClick={() => setSubView("library")}
              >
                <Library className="h-3.5 w-3.5" />
                Aller à la bibliothèque
              </Button>
            </CardContent>
          </Card>
        )
      )}

      {/* ════════ SOUS-VUE 5 : BIBLIOGRAPHIE 1-CLIC (v2, S13) ════════ */}
      {subView === "bibliography" && (
        <BibliographyPanel
          activeCard={activeCard}
          savedCardId={savedCardId}
          selectionCards={selectionCards}
          selectedCount={selectedIds.length}
          onDownload={downloadUrl}
        />
      )}

      {/* Boîte de dialogue : synthèse copiable */}
      <Dialog open={synthesisOpen} onOpenChange={setSynthesisOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Synthèse prête à citer</DialogTitle>
            <DialogDescription>
              Texte généré à partir de la (des) fiche(s) — prêt pour une revue de littérature.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            readOnly
            value={synthesisText}
            rows={12}
            className="resize-y font-mono text-xs"
            aria-label="Synthèse générée"
          />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const blob = new Blob([synthesisText], { type: "text/markdown;charset=utf-8" });
                const url = URL.createObjectURL(blob);
                downloadUrl(url);
                setTimeout(() => URL.revokeObjectURL(url), 1500);
              }}
            >
              <Download className="h-3.5 w-3.5" />
              Télécharger (.md)
            </Button>
            <Button
              type="button"
              onClick={async () => {
                await copyText(synthesisText);
                toast.success("Synthèse copiée dans le presse-papiers.");
              }}
            >
              <Copy className="h-3.5 w-3.5" />
              Copier
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
