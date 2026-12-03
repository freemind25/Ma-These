"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ClipboardCheck,
  Loader2,
  Copy,
  RefreshCw,
  Presentation,
  Mic,
  MessagesSquare,
  FileQuestion,
  GraduationCap,
  BookOpen,
  Lightbulb,
  Flag,
  RotateCcw,
  FileDown,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAppStore } from "@/lib/stores/app-store";
import { useThesis } from "@/modules/editor/hooks/use-thesis";
import { useToast } from "@/hooks/use-toast";
import {
  JURY_RED_FLAGS,
  JURY_RED_FLAG_CATEGORY_META,
  computeJuryRisk,
  redFlagsToMarkdown,
  type JuryRedFlagCategory,
  type JuryRiskLevel,
} from "@/lib/jury/red-flags";

// ═══════════════════════════════════════
// Module Soutenance — préparation de la soutenance orale
// 4 artefacts générés par IA et persistés par thèse :
// slides (plan numéroté), discours (durée cible), questions du jury (par famille),
// ELI5 (concepts clés vulgarisés — technique de Feynman)
// ═══════════════════════════════════════

interface SoutenanceSlide {
  title: string;
  points: string[];
}

interface SoutenanceQuestionItem {
  question: string;
  angle: string;
}

interface SoutenanceQuestionFamily {
  family: string;
  items: SoutenanceQuestionItem[];
}

interface SoutenanceEli5Item {
  concept: string;
  simple: string;
  analogy: string;
  why: string;
  juryAnswer: string;
}

interface SoutenanceRecord {
  id: string;
  thesisId: string;
  slides: SoutenanceSlide[];
  speech: string;
  speechDurationMin: number;
  questions: SoutenanceQuestionFamily[];
  eli5: SoutenanceEli5Item[];
  createdAt: string;
  updatedAt: string;
}

type ArtefactType = "slides" | "speech" | "questions" | "eli5";

const DURATIONS = [10, 15, 20] as const;

const ARTEFACT_LABELS: Record<ArtefactType, string> = {
  slides: "le plan de slides",
  speech: "le discours",
  questions: "les questions du jury",
  eli5: "les explications simplifiées",
};

/** Ordre d'affichage des catégories de red flags du jury. */
const RED_FLAG_CATEGORY_ORDER: JuryRedFlagCategory[] = [
  "methodes",
  "resultats",
  "discussion",
  "references",
  "figures",
  "ethique",
  "presentation",
];

/** Styles de Badge par niveau de risque (faible émeraude, modéré ambre, élevé rose). */
const RISK_LEVEL_BADGE_STYLES: Record<JuryRiskLevel, string> = {
  faible:
    "border-emerald-300 bg-emerald-100 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  "modéré":
    "border-amber-300 bg-amber-100 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300",
  "élevé":
    "border-rose-300 bg-rose-100 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-300",
};

/** Styles de la barre de progression par niveau de risque (piste neutre, valeur colorée). */
const RISK_LEVEL_PROGRESS_STYLES: Record<JuryRiskLevel, string> = {
  faible: "bg-neutral-200 dark:bg-neutral-800 [&>div]:bg-emerald-500",
  "modéré": "bg-neutral-200 dark:bg-neutral-800 [&>div]:bg-amber-500",
  "élevé": "bg-neutral-200 dark:bg-neutral-800 [&>div]:bg-rose-500",
};

/** Case à coché d'un red flag actif : « risque présent » (rose, pas la couleur de réussite). */
const RED_FLAG_CHECKBOX_STYLES =
  "data-[state=checked]:border-rose-600 data-[state=checked]:bg-rose-600 data-[state=checked]:text-white";

/** Format texte lisible des slides pour le presse-papiers. */
function slidesToText(slides: SoutenanceSlide[]): string {
  return slides
    .map(
      (slide, index) =>
        `Diapositive ${index + 1} — ${slide.title}\n${slide.points.map((p) => `- ${p}`).join("\n")}`
    )
    .join("\n\n");
}

/** Format texte lisible des questions pour le presse-papiers. */
function questionsToText(families: SoutenanceQuestionFamily[]): string {
  return families
    .map(
      (family) =>
        `${family.family}\n${family.items
          .map((item) => `Question : ${item.question}\nAngle de réponse : ${item.angle}`)
          .join("\n\n")}`
    )
    .join("\n\n");
}

/** Format texte lisible des concepts ELI5 pour le presse-papiers. */
function eli5ToText(items: SoutenanceEli5Item[]): string {
  return items
    .map(
      (item, index) =>
        `Concept ${index + 1} — ${item.concept}\n` +
        `En termes simples : ${item.simple}\n` +
        (item.analogy ? `Image : ${item.analogy}\n` : "") +
        (item.why ? `Pourquoi c'est central : ${item.why}\n` : "") +
        (item.juryAnswer ? `À dire au jury : ${item.juryAnswer}` : "")
    )
    .join("\n\n");
}

export function SoutenancePage() {
  const { activeThesisId } = useAppStore();
  const { data: thesis, isLoading: isLoadingThesis } = useThesis(activeThesisId);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [durationMin, setDurationMin] = useState<string>("15");
  const [regenTarget, setRegenTarget] = useState<ArtefactType | null>(null);
  const [redFlagAnswers, setRedFlagAnswers] = useState<Record<string, boolean>>({});

  // Auto-audit des red flags : calcul déterministe local, recalculé à chaque rendu.
  const juryRisk = computeJuryRisk(redFlagAnswers);

  const {
    data: record,
    isLoading: isLoadingRecord,
  } = useQuery({
    queryKey: ["soutenance", activeThesisId],
    queryFn: async () => {
      const res = await fetch(`/api/thesis/${activeThesisId}/soutenance`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Erreur lors du chargement de la préparation de soutenance");
      }
      const json = await res.json();
      return (json.data ?? null) as SoutenanceRecord | null;
    },
    enabled: !!activeThesisId,
  });

  const generateMutation = useMutation({
    mutationFn: async ({ type, duration }: { type: ArtefactType; duration: number }) => {
      if (!activeThesisId) throw new Error("Aucune thèse active");
      const res = await fetch("/api/soutenance/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          thesisId: activeThesisId,
          type,
          ...(type === "speech" ? { durationMin: duration } : {}),
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Erreur ${res.status} lors de la génération`);
      }
      const json = await res.json();
      return json.data as SoutenanceRecord;
    },
    onSuccess: (data, variables) => {
      queryClient.setQueryData(["soutenance", activeThesisId], data);
      if (variables.type === "slides") {
        toast({ title: "Plan de slides généré", description: "L'artefact a été enregistré pour cette thèse." });
      } else if (variables.type === "speech") {
        toast({ title: "Discours généré", description: "L'artefact a été enregistré pour cette thèse." });
      } else if (variables.type === "eli5") {
        toast({ title: "Explications simplifiées générées", description: "L'artefact a été enregistré pour cette thèse." });
      } else {
        toast({ title: "Questions du jury générées", description: "L'artefact a été enregistré pour cette thèse." });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Échec de la génération",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const pendingType = generateMutation.isPending ? generateMutation.variables?.type : undefined;

  function launchGeneration(type: ArtefactType) {
    generateMutation.mutate({ type, duration: Number(durationMin) });
  }

  /** Relance : confirmation si l'artefact existe déjà, génération directe sinon. */
  function handleGenerate(type: ArtefactType) {
    if (!record) {
      launchGeneration(type);
      return;
    }
    const exists =
      (type === "slides" && (record.slides?.length ?? 0) > 0) ||
      (type === "speech" && (record.speech ?? "").length > 0) ||
      (type === "questions" && (record.questions?.length ?? 0) > 0) ||
      (type === "eli5" && (record.eli5?.length ?? 0) > 0);
    if (exists) {
      setRegenTarget(type);
    } else {
      launchGeneration(type);
    }
  }

  async function copyToClipboard(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: `${label} copiés dans le presse-papiers` });
    } catch {
      toast({
        title: "Copie impossible",
        description: "Votre navigateur a refusé l'accès au presse-papiers.",
        variant: "destructive",
      });
    }
  }

  /** Coche ou décoche un red flag (coché = risque présent). */
  function toggleRedFlag(id: string, checked: boolean | "indeterminate") {
    setRedFlagAnswers((prev) => ({ ...prev, [id]: checked === true }));
  }

  /**
   * Exporte le rapport Markdown de l'auto-audit : copie dans le presse-papiers,
   * avec repli sur un téléchargement Blob si le presse-papiers est refusé.
   */
  async function exportRedFlagsMarkdown() {
    const markdown = redFlagsToMarkdown(juryRisk.score, juryRisk.level, juryRisk.flagged);
    try {
      await navigator.clipboard.writeText(markdown);
      toast({ title: "Rapport Markdown copié dans le presse-papiers" });
      return;
    } catch {
      // Presse-papiers indisponible : repli sur le téléchargement ci-dessous.
    }
    try {
      const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "red-flags-soutenance.md";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast({ title: "Rapport Markdown téléchargé" });
    } catch {
      toast({
        title: "Export impossible",
        description: "Ni le presse-papiers ni le téléchargement n'ont abouti.",
        variant: "destructive",
      });
    }
  }

  const slides = record?.slides ?? [];
  const speech = record?.speech ?? "";
  const questions = record?.questions ?? [];
  const eli5 = record?.eli5 ?? [];
  const savedDuration = record?.speechDurationMin ?? 15;

  // ── États sans thèse active ──────────────────────────────────
  if (!activeThesisId) {
    return (
      <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-6">
        <PageHeader />
        <Card>
          <CardContent className="py-12 text-center">
            <BookOpen className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
            <h3 className="text-lg font-semibold">Aucune thèse active</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Choisissez une thèse dans l&apos;éditeur pour préparer votre soutenance.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-6">
      <PageHeader thesisTitle={thesis?.title} isLoadingThesis={isLoadingThesis} />

      {isLoadingThesis || isLoadingRecord ? (
        <Card>
          <CardContent className="py-8 space-y-3">
            <Skeleton className="h-5 w-1/4" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
          </CardContent>
        </Card>
      ) : (
        <Tabs defaultValue="slides" className="w-full">
          <TabsList className="grid w-full grid-cols-2 sm:grid-cols-5">
            <TabsTrigger value="slides" className="gap-1.5">
              <Presentation className="h-4 w-4" />
              <span className="hidden sm:inline">Slides</span>
            </TabsTrigger>
            <TabsTrigger value="speech" className="gap-1.5">
              <Mic className="h-4 w-4" />
              <span className="hidden sm:inline">Discours</span>
            </TabsTrigger>
            <TabsTrigger value="questions" className="gap-1.5">
              <MessagesSquare className="h-4 w-4" />
              <span className="hidden sm:inline">Questions du jury</span>
            </TabsTrigger>
            <TabsTrigger value="eli5" className="gap-1.5">
              <Lightbulb className="h-4 w-4" />
              <span className="hidden sm:inline">ELI5</span>
            </TabsTrigger>
            <TabsTrigger value="redflags" className="gap-1.5">
              <Flag className="h-4 w-4" />
              <span className="hidden sm:inline">Red flags</span>
            </TabsTrigger>
          </TabsList>

          {/* ── Onglet Slides ── */}
          <TabsContent value="slides" className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Presentation className="h-5 w-5" />
                  Plan de slides
                </CardTitle>
                <CardDescription>
                  Plan de présentation généré à partir du cadrage actif et des chapitres de la thèse.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Button onClick={() => handleGenerate("slides")} disabled={!!pendingType} className="gap-2">
                  {pendingType === "slides" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Génération en cours...
                    </>
                  ) : slides.length > 0 ? (
                    <>
                      <RefreshCw className="h-4 w-4" />
                      Régénérer les slides
                    </>
                  ) : (
                    <>
                      <Presentation className="h-4 w-4" />
                      Générer les slides
                    </>
                  )}
                </Button>
                {slides.length > 0 && (
                  <Button
                    variant="outline"
                    onClick={() => copyToClipboard(slidesToText(slides), "Le plan de slides")}
                    disabled={!!pendingType}
                    className="gap-2"
                  >
                    <Copy className="h-4 w-4" />
                    Copier le plan
                  </Button>
                )}
              </CardContent>
            </Card>

            {slides.length === 0 ? (
              <EmptyArtefact
                icon={<Presentation className="h-12 w-12" />}
                text="Aucun plan de slides pour cette thèse. Générez le plan de votre présentation : chaque diapositive comporte un titre et quelques points de contenu."
              />
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {slides.map((slide, index) => (
                  <Card key={`slide-${index}`}>
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        <Badge variant="secondary" className="shrink-0 mt-0.5">
                          {index + 1}
                        </Badge>
                        <div className="space-y-2 min-w-0">
                          <p className="font-medium leading-snug">{slide.title}</p>
                          <ul className="space-y-1">
                            {slide.points.map((point, pointIndex) => (
                              <li
                                key={`slide-${index}-point-${pointIndex}`}
                                className="text-sm text-muted-foreground flex gap-2"
                              >
                                <span aria-hidden="true" className="text-primary">•</span>
                                <span>{point}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* ── Onglet Discours ── */}
          <TabsContent value="speech" className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Mic className="h-5 w-5" />
                  Discours de soutenance
                </CardTitle>
                <CardDescription>
                  Texte oral calibré : salutations, problématique, méthodologie, résultats, limites, conclusion, remerciements.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium">Durée cible</label>
                    <Select value={durationMin} onValueChange={setDurationMin}>
                      <SelectTrigger className="w-40">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DURATIONS.map((d) => (
                          <SelectItem key={d} value={String(d)}>
                            {d} minutes
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    onClick={() => handleGenerate("speech")}
                    disabled={!!pendingType}
                    className="gap-2"
                  >
                    {pendingType === "speech" ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Génération en cours...
                      </>
                    ) : speech.length > 0 ? (
                      <>
                        <RefreshCw className="h-4 w-4" />
                        Régénérer le discours
                      </>
                    ) : (
                      <>
                        <Mic className="h-4 w-4" />
                        Générer le discours
                      </>
                    )}
                  </Button>
                  {speech.length > 0 && (
                    <Button
                      variant="outline"
                      onClick={() => copyToClipboard(speech, "Le discours")}
                      disabled={!!pendingType}
                      className="gap-2"
                    >
                      <Copy className="h-4 w-4" />
                      Copier le discours
                    </Button>
                  )}
                </div>
                {speech.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Durée enregistrée : {savedDuration} minutes. Une nouvelle génération enregistre la durée sélectionnée.
                  </p>
                )}
              </CardContent>
            </Card>

            {speech.length === 0 ? (
              <EmptyArtefact
                icon={<Mic className="h-12 w-12" />}
                text="Aucun discours pour cette thèse. Choisissez une durée cible puis générez un discours de soutenance ancré dans vos chapitres."
              />
            ) : (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <GraduationCap className="h-4 w-4" />
                    Texte du discours
                    <Badge variant="secondary" className="ml-1">{savedDuration} minutes</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-md border bg-muted/30 p-4 text-sm leading-relaxed scrollbar-thin">
                    {speech}
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* ── Onglet Questions du jury ── */}
          <TabsContent value="questions" className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <MessagesSquare className="h-5 w-5" />
                  Simulation de questions du jury
                </CardTitle>
                <CardDescription>
                  10 questions regroupées par famille (fond théorique, méthodologie, résultats, limites et perspectives, ouverture),
                  chacune avec un angle de réponse suggéré.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Button onClick={() => handleGenerate("questions")} disabled={!!pendingType} className="gap-2">
                  {pendingType === "questions" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Génération en cours...
                    </>
                  ) : questions.length > 0 ? (
                    <>
                      <RefreshCw className="h-4 w-4" />
                      Régénérer les questions
                    </>
                  ) : (
                    <>
                      <FileQuestion className="h-4 w-4" />
                      Générer 10 questions
                    </>
                  )}
                </Button>
                {questions.length > 0 && (
                  <Button
                    variant="outline"
                    onClick={() => copyToClipboard(questionsToText(questions), "Les questions du jury")}
                    disabled={!!pendingType}
                    className="gap-2"
                  >
                    <Copy className="h-4 w-4" />
                    Copier les questions
                  </Button>
                )}
              </CardContent>
            </Card>

            {questions.length === 0 ? (
              <EmptyArtefact
                icon={<MessagesSquare className="h-12 w-12" />}
                text="Aucune question pour cette thèse. Générez une simulation de questions du jury pour préparer vos réponses."
              />
            ) : (
              <div className="space-y-5 max-h-96 overflow-y-auto pr-1">
                {questions.map((family, familyIndex) => (
                  <div key={`family-${familyIndex}`} className="space-y-2">
                    <Badge variant="secondary">{family.family}</Badge>
                    <div className="space-y-2">
                      {family.items.map((item, itemIndex) => (
                        <Card key={`family-${familyIndex}-item-${itemIndex}`}>
                          <CardContent className="p-4 space-y-2">
                            <p className="text-sm font-medium leading-snug">{item.question}</p>
                            <p className="text-sm text-muted-foreground leading-relaxed">
                              <span className="font-medium text-foreground">Angle de réponse : </span>
                              {item.angle}
                            </p>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* ── Onglet ELI5 — concepts clés vulgarisés (technique de Feynman) ── */}
          <TabsContent value="eli5" className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Lightbulb className="h-5 w-5" />
                  Concepts clés expliqués simplement
                </CardTitle>
                <CardDescription>
                  Technique de Feynman : expliquer simplement est le test réel de la compréhension.
                  Chaque concept central de la thèse est vulgarisé, avec une image concrète et la
                  formulation prête à prononcer si le jury demande « expliquez-moi simplement ».
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Button onClick={() => handleGenerate("eli5")} disabled={!!pendingType} className="gap-2">
                  {pendingType === "eli5" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Génération en cours...
                    </>
                  ) : eli5.length > 0 ? (
                    <>
                      <RefreshCw className="h-4 w-4" />
                      Régénérer les explications
                    </>
                  ) : (
                    <>
                      <Lightbulb className="h-4 w-4" />
                      Générer les explications
                    </>
                  )}
                </Button>
                {eli5.length > 0 && (
                  <Button
                    variant="outline"
                    onClick={() => copyToClipboard(eli5ToText(eli5), "Les explications simplifiées")}
                    disabled={!!pendingType}
                    className="gap-2"
                  >
                    <Copy className="h-4 w-4" />
                    Copier les explications
                  </Button>
                )}
              </CardContent>
            </Card>

            {eli5.length === 0 ? (
              <EmptyArtefact
                icon={<Lightbulb className="h-12 w-12" />}
                text="Aucune explication simplifiée pour cette thèse. Générez la vulgarisation de vos concepts clés : explication en termes simples, image concrète et réponse prête à dire à l'oral."
              />
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {eli5.map((item, index) => (
                  <Card key={`eli5-${index}`}>
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-start gap-3">
                        <Badge variant="secondary" className="shrink-0 mt-0.5">
                          {index + 1}
                        </Badge>
                        <p className="font-medium leading-snug">{item.concept}</p>
                      </div>
                      <div className="space-y-2 pl-1">
                        <p className="text-sm leading-relaxed">
                          <span className="font-medium text-foreground">En termes simples : </span>
                          <span className="text-muted-foreground">{item.simple}</span>
                        </p>
                        {item.analogy && (
                          <p className="text-sm leading-relaxed">
                            <span className="font-medium text-foreground">Image : </span>
                            <span className="text-muted-foreground italic">{item.analogy}</span>
                          </p>
                        )}
                        {item.why && (
                          <p className="text-sm leading-relaxed">
                            <span className="font-medium text-foreground">Pourquoi c&apos;est central : </span>
                            <span className="text-muted-foreground">{item.why}</span>
                          </p>
                        )}
                        {item.juryAnswer && (
                          <p className="text-sm leading-relaxed rounded-md bg-muted/40 border-l-2 border-primary/40 px-3 py-2">
                            <span className="font-medium text-foreground">À dire au jury : </span>
                            <span className="text-muted-foreground">« {item.juryAnswer} »</span>
                          </p>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* ── Onglet Red flags — auto-audit déterministe avant la soutenance ── */}
          <TabsContent value="redflags" className="space-y-4">
            {/* Carte intro */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Flag className="h-5 w-5" />
                  Red flags du jury
                </CardTitle>
                <CardDescription>
                  Auto-audit avant la soutenance : détectez les signaux que le jury associe aux
                  manuscrits fragiles — tirés de la taxonomie de peer-review et des biais de recherche.
                </CardDescription>
              </CardHeader>
            </Card>

            {/* Résumé persistant en haut de l'onglet */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Synthèse de l&apos;auto-audit</CardTitle>
                <CardDescription>
                  Score calculé localement à partir des red flags cochés — aucune donnée ne quitte le navigateur.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <Badge variant="outline" className={RISK_LEVEL_BADGE_STYLES[juryRisk.level]}>
                    Niveau : {juryRisk.level}
                  </Badge>
                  <span className="text-sm font-medium">
                    {juryRisk.flagged.length} / {JURY_RED_FLAGS.length} red flags détectés
                  </span>
                  <span className="text-sm text-muted-foreground">Score : {juryRisk.score} / 100</span>
                </div>
                <Progress
                  value={juryRisk.score}
                  aria-label="Score de risque de l'auto-audit"
                  className={RISK_LEVEL_PROGRESS_STYLES[juryRisk.level]}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setRedFlagAnswers({})}
                    disabled={juryRisk.flagged.length === 0}
                    className="gap-2"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Réinitialiser
                  </Button>
                  <Button
                    variant="outline"
                    onClick={exportRedFlagsMarkdown}
                    disabled={juryRisk.flagged.length === 0}
                    className="gap-2"
                  >
                    <FileDown className="h-4 w-4" />
                    Exporter en Markdown
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Conseils affichés dès qu'au moins un red flag est coché */}
            {juryRisk.flagged.length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Conseils prioritaires</CardTitle>
                  <CardDescription>
                    Recommandations génériques, puis astuce ciblée pour chacun des premiers red flags détectés.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {juryRisk.advice.map((advice, index) => (
                      <li key={`redflag-advice-${index}`} className="flex gap-2 text-sm leading-relaxed">
                        <span aria-hidden="true" className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400">
                          •
                        </span>
                        <span>{advice}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            {/* Une carte par catégorie */}
            {RED_FLAG_CATEGORY_ORDER.map((category) => {
              const meta = JURY_RED_FLAG_CATEGORY_META[category];
              const categoryFlags = JURY_RED_FLAGS.filter((flag) => flag.category === category);
              const categoryFlagged = categoryFlags.filter(
                (flag) => redFlagAnswers[flag.id] === true
              ).length;
              return (
                <Card key={`redflags-${category}`}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-base">{meta.label}</CardTitle>
                      {categoryFlagged > 0 && (
                        <Badge
                          variant="secondary"
                          className="bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                        >
                          {categoryFlagged} risque{categoryFlagged > 1 ? "s" : ""} présent
                          {categoryFlagged > 1 ? "s" : ""}
                        </Badge>
                      )}
                    </div>
                    <CardDescription>{meta.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {categoryFlags.map((flag) => {
                      const checked = redFlagAnswers[flag.id] === true;
                      return (
                        <div
                          key={flag.id}
                          className={
                            checked
                              ? "space-y-2 rounded-md border border-rose-500/40 bg-rose-500/5 p-3"
                              : "space-y-2 rounded-md border p-3"
                          }
                        >
                          <div className="flex items-start gap-3">
                            <Checkbox
                              id={`redflag-${flag.id}`}
                              checked={checked}
                              onCheckedChange={(value) => toggleRedFlag(flag.id, value)}
                              className={`mt-0.5 ${RED_FLAG_CHECKBOX_STYLES}`}
                            />
                            <div className="min-w-0 space-y-0.5">
                              <label
                                htmlFor={`redflag-${flag.id}`}
                                className="text-sm font-medium leading-snug cursor-pointer"
                              >
                                {flag.checkQuestion}
                              </label>
                              <p className="text-xs text-muted-foreground">{flag.label}</p>
                            </div>
                          </div>
                          {checked && (
                            <p className="rounded-md bg-rose-500/10 px-3 py-2 text-xs leading-relaxed">
                              <span className="font-semibold text-rose-700 dark:text-rose-300">
                                Risque présent —{" "}
                              </span>
                              {flag.tip}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>
        </Tabs>
      )}

      {/* ── Confirmation de relance ── */}
      <AlertDialog open={regenTarget !== null} onOpenChange={(open) => !open && setRegenTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Relancer la génération ?</AlertDialogTitle>
            <AlertDialogDescription>
              {regenTarget
                ? `Un artefact est déjà enregistré pour cette thèse (${regenTarget === "questions" ? "jeu de questions" : regenTarget === "slides" ? "plan de slides" : regenTarget === "eli5" ? "explications simplifiées" : "discours"}). La nouvelle génération remplacera ${ARTEFACT_LABELS[regenTarget]} existant.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (regenTarget) {
                  launchGeneration(regenTarget);
                }
                setRegenTarget(null);
              }}
            >
              Relancer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ── Sous-composants ─────────────────────────────────────────

function PageHeader({ thesisTitle, isLoadingThesis }: { thesisTitle?: string; isLoadingThesis?: boolean }) {
  return (
    <div>
      <h1 className="text-2xl font-bold flex items-center gap-2">
        <ClipboardCheck className="h-7 w-7 text-primary" />
        Soutenance
      </h1>
      <p className="text-muted-foreground mt-1">
        Préparez votre soutenance orale : plan de slides, discours calibré et simulation des questions du jury.
        <br />
        <span className="text-xs">
          {isLoadingThesis ? (
            <Skeleton className="inline-block h-3 w-48 align-middle" />
          ) : thesisTitle ? (
            <>Thèse : {thesisTitle}</>
          ) : (
            "Les artefacts sont enregistrés pour la thèse active."
          )}
        </span>
      </p>
    </div>
  );
}

function EmptyArtefact({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <Card>
      <CardContent className="py-12 text-center">
        <div className="text-muted-foreground/50 mb-3 flex justify-center">{icon}</div>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">{text}</p>
      </CardContent>
    </Card>
  );
}
