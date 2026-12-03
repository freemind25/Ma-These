"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Gauge,
  Loader2,
  ClipboardCopy,
  FileDown,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Lightbulb,
  BarChart3,
  FlaskConical,
  Microscope,
  History,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

import {
  evaluateSurvey,
  reportToMarkdown,
} from "@/lib/das-eval/engine";
import { DAS_EVAL_FAMILY_META, type DasEvalReport } from "@/lib/das-eval/types";
import {
  evaluateScholarEval,
  scholarEvalToMarkdown,
  SCHOLAR_DIMENSION_META,
  SCHOLAR_WEIGHTS_SCIENCES,
  SCHOLAR_WEIGHTS_SHS,
  type ScholarDimensionId,
  type ScholarDiscipline,
  type ScholarEvalReport,
  type ScholarStage,
} from "@/lib/das-eval/scholar-eval";
import { DasEvalHelpDialog } from "./das-eval-help-dialog";

const EXEMPLE = `# Revue de littérature : mécanismes de mémoire pour les agents LLM

## Résumé

Cette revue couvre les approches de mémoire externe pour les agents conversationnels
long-horizon. Nous proposons une taxonomie en trois familles et analysons les lacunes
du champ.

## Introduction

La croissance des agents LLM pose le problème de la persistance du contexte. Les
travaux montrent que la fenêtre d'attention seule ne suffit pas (Smith, 2022; Chen,
2023). Nous classons les approches en trois familles.

## 1. Mémoire paramétrique

Les méthodes paramétriques intègrent la mémoire dans les poids du modèle. Chen et al.
démontrent une amélioration de 12 % sur les tâches longues (Chen, 2023). En synthèse,
ces approches sont efficaces mais coûteuses à l'entraînement.

## 2. Mémoire vectorielle externe

Les banques vectorielles fournissent un accès par similarité. Les résultats indiquent
un gain de F1 de 8,4 points (Smith, 2022; Durand, 2024). Cependant, la latence reste
un défi. La figure 1 montre l'arbitrage précision/latence.

Tableau 1 : comparaison des trois familles

| Famille | Latence | Précision |
|---|---|---|
| Paramétrique | 12 ms | 0,86 |
| Vectorielle | 45 ms | 0,91 |

## 3. Mémoire hybride

Les approches hybrides combinent les deux registres et surpassent les baselines
(Durand, 2024). Alors que la mémoire vectorielle souffre de bruit, la variante
hybride réduit l'erreur de 23 %.

## Discussion

Comparé aux travaux antérieurs, le champ converge vers l'hybridation. La principale
limite est l'absence de benchmark unifié, une lacune ouverte. Les perspectives
incluent la mémoire causale.

## Conclusion

Cette revue a proposé une taxonomie de trois familles de mécanismes de mémoire. Les
gaps identifiés appellent des benchmarks unifiés.

## Références

Smith, 2022 — Memory for Agents
Chen, 2023 — Parametric Memory Survey
Durand, 2024 — Hybrid Memory Systems
`;

const METHODE_CRITERES: Record<string, string[]> = {
  BSC: [
    "Soutien au niveau de l'affirmation",
    "Fidélité et exactitude de l'attribution",
    "Couverture et qualité de la synthèse multi-références",
    "Équilibre et non-redondance de la distribution",
  ],
  MAR: [
    "Intégrité de la présentation des citations et références",
    "Qualité figures/tableaux et intégration textuelle",
    "Mise en forme et professionnalisme de la disposition",
    "Complétude des composants du manuscrit",
  ],
  TSQ: [
    "Couverture de l'espace de recherche",
    "Clarté de la taxonomie et contrôle des frontières",
    "Organisation et cohérence fonctionnelle",
    "Pouvoir de synthèse et analyse des gaps",
  ],
  HDQ: [
    "Alignement des objectifs multi-niveaux",
    "Progression argumentative des paragraphes",
    "Spécificité atomique des affirmations",
    "Synthèse locale et écriture non énumérative",
  ],
};

function scoreBadge(score: number) {
  if (score >= 4) {
    return { variant: "default" as const, icon: CheckCircle2, cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300" };
  }
  if (score >= 3) {
    return { variant: "secondary" as const, icon: AlertTriangle, cls: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300" };
  }
  return { variant: "destructive" as const, icon: XCircle, cls: "" };
}

function scoreColor(score: number): string {
  if (score >= 4) return "text-emerald-600 dark:text-emerald-400";
  if (score >= 3) return "text-amber-600 dark:text-amber-400";
  return "text-red-600 dark:text-red-400";
}

// ── Grille ScholarEval : helpers d'affichage (palette emerald/amber/rose/violet/neutral) ──

type ScholarEvalMode = "das" | "scholar";

const SCHOLAR_DISCIPLINE_LABELS: Record<ScholarDiscipline, string> = {
  sciences: "Sciences",
  shs: "Sciences humaines et sociales",
};

const SCHOLAR_STAGE_LABELS: Record<ScholarStage, string> = {
  early: "Brouillon précoce",
  final: "Version finale",
};

function scholarScoreColor(score: number): string {
  if (score >= 4) return "text-emerald-600 dark:text-emerald-400";
  if (score >= 3) return "text-amber-600 dark:text-amber-400";
  return "text-rose-600 dark:text-rose-400";
}

function scholarScoreBadge(score: number): { icon: typeof CheckCircle2; badgeCls: string; iconCls: string } {
  if (score >= 4) {
    return {
      icon: CheckCircle2,
      badgeCls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
      iconCls: "text-emerald-600 dark:text-emerald-400",
    };
  }
  if (score >= 3) {
    return {
      icon: AlertTriangle,
      badgeCls: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
      iconCls: "text-amber-600 dark:text-amber-400",
    };
  }
  return {
    icon: XCircle,
    badgeCls: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300",
    iconCls: "text-rose-600 dark:text-rose-400",
  };
}

function scholarVerdictCls(overall: number): string {
  if (overall >= 4.5) return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300";
  if (overall >= 3.5) return "bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-300";
  if (overall >= 2.5) return "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300";
  return "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300";
}

export function DasEvalPage() {
  const [manuscript, setManuscript] = useState("");
  const [report, setReport] = useState<DasEvalReport | null>(null);
  const [running, setRunning] = useState(false);
  const [evalMode, setEvalMode] = useState<ScholarEvalMode>("das");
  const [discipline, setDiscipline] = useState<ScholarDiscipline>("sciences");
  const [stage, setStage] = useState<ScholarStage>("early");
  const [scholarReport, setScholarReport] = useState<ScholarEvalReport | null>(null);

  const words = useMemo(() => manuscript.trim() ? manuscript.trim().split(/\s+/).length : 0, [manuscript]);

  const run = () => {
    if (words < 40) {
      toast.error("Manuscrit trop court (minimum 40 mots) — collez votre revue de littérature complète.");
      return;
    }
    setRunning(true);
    // Moteurs déterministes locaux — pas d'appel réseau.
    setTimeout(() => {
      try {
        if (evalMode === "scholar") {
          const r = evaluateScholarEval({ manuscript, language: "auto", discipline, stage });
          setScholarReport(r);
          toast.success(`Audit terminé — Score global ${r.overall.toFixed(1)}/5`);
        } else {
          const r = evaluateSurvey({ manuscript, language: "auto" });
          setReport(r);
          toast.success(`Audit terminé — Total ${r.totalAvg.toFixed(2)}/5`);
        }
      } catch {
        toast.error("Échec de l'audit — vérifiez le manuscrit.");
      } finally {
        setRunning(false);
      }
    }, 120);
  };

  const copyReport = async () => {
    if (!report) return;
    await navigator.clipboard.writeText(reportToMarkdown(report));
    toast.success("Rapport markdown copié dans le presse-papiers");
  };

  const downloadReport = () => {
    if (!report) return;
    const blob = new Blob([reportToMarkdown(report)], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-survey-das-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Rapport markdown téléchargé");
  };

  const copyScholarReport = async () => {
    if (!scholarReport) return;
    await navigator.clipboard.writeText(scholarEvalToMarkdown(scholarReport));
    toast.success("Rapport markdown copié dans le presse-papiers");
  };

  const downloadScholarReport = () => {
    if (!scholarReport) return;
    const blob = new Blob([scholarEvalToMarkdown(scholarReport)], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-survey-scholar-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Rapport markdown téléchargé");
  };

  const verdictBadge = (total: number) => {
    if (total >= 4.5) return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300";
    if (total >= 3.5) return "bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300";
    if (total >= 2.5) return "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300";
    if (total >= 1.5) return "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300";
    return "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300";
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6">
      {/* En-tête */}
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-xl font-semibold md:text-2xl">
            <Gauge className="h-5 w-5 text-primary" />
            {evalMode === "scholar" ? "Audit Survey — ScholarEval" : "Audit Survey (DAS)"}
          </h1>
          {evalMode === "scholar" ? (
            <p className="text-sm text-muted-foreground">
              Grille <strong>ScholarEval</strong> — 8 dimensions notées /5 (formulation, littérature,
              méthodologie, données, analyse, résultats, rédaction, références), pondérées par
              discipline (sciences / SHS) et adaptées au stade (brouillon précoce / version finale).
              Évaluation <strong>locale déterministe</strong> : sans appel IA, sans réseau — mêmes
              entrées, mêmes sorties. Inspirée de ScholarEval (arXiv:2510.16234).
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Grille <strong>DAS-Eval</strong> — 16 critères sur 4 familles (citation équilibrée,
              artefacts, synthèse taxonomique, rédaction hiérarchique), échelle 1–5. Évaluation
              <strong> locale déterministe</strong> : sans appel IA, sans réseau — mêmes entrées,
              mêmes sorties. Inspirée de DAS-Bench/DAS-Eval (Xu et al., arXiv 2608.18034).
            </p>
          )}
        </div>
        <DasEvalHelpDialog />
      </div>

      {/* Sélecteur de grille + options ScholarEval */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex rounded-lg border bg-muted/40 p-1"
          role="group"
          aria-label="Choix de la grille d'évaluation"
        >
          <button
            type="button"
            aria-pressed={evalMode === "das"}
            onClick={() => setEvalMode("das")}
            className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
              evalMode === "das"
                ? "bg-background font-medium text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Grille DAS (16 critères)
          </button>
          <button
            type="button"
            aria-pressed={evalMode === "scholar"}
            onClick={() => setEvalMode("scholar")}
            className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
              evalMode === "scholar"
                ? "bg-background font-medium text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            ScholarEval (8 dimensions)
          </button>
        </div>
        {evalMode === "scholar" && (
          <div className="flex flex-wrap items-center gap-2">
            <FlaskConical className="h-4 w-4 text-violet-500" aria-hidden="true" />
            <Label htmlFor="scholar-discipline" className="text-xs text-muted-foreground">
              Discipline
            </Label>
            <Select value={discipline} onValueChange={(v) => setDiscipline(v as ScholarDiscipline)}>
              <SelectTrigger id="scholar-discipline" className="w-[240px]" aria-label="Discipline">
                <SelectValue placeholder="Discipline" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="sciences">Sciences</SelectItem>
                <SelectItem value="shs">Sciences humaines et sociales</SelectItem>
              </SelectContent>
            </Select>
            <Label htmlFor="scholar-stage" className="text-xs text-muted-foreground">
              Stade
            </Label>
            <Select value={stage} onValueChange={(v) => setStage(v as ScholarStage)}>
              <SelectTrigger id="scholar-stage" className="w-[180px]" aria-label="Stade">
                <SelectValue placeholder="Stade" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="early">Brouillon précoce</SelectItem>
                <SelectItem value="final">Version finale</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <Tabs defaultValue="entree">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="entree">Manuscrit</TabsTrigger>
          <TabsTrigger value="rapport" disabled={evalMode === "das" ? !report : !scholarReport}>
            Rapport
          </TabsTrigger>
          <TabsTrigger value="methode">Méthode</TabsTrigger>
        </TabsList>

        {/* ── Entrée ── */}
        <TabsContent value="entree" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Collez votre revue de littérature ou votre survey</CardTitle>
              <CardDescription>
                Markdown ou texte brut, avec citations ([n], (Auteur, année) ou \cite) et une
                section « Références » si possible. Minimum 40 mots.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                value={manuscript}
                onChange={(e) => setManuscript(e.target.value)}
                placeholder="Collez ici le manuscrit de votre revue de littérature (chapitre de thèse, article de synthèse)…"
                className="min-h-[320px] font-mono text-xs"
                aria-label="Manuscrit à auditer"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant={words >= 40 ? "secondary" : "destructive"}>{words} mots</Badge>
                  <span>minimum 40</span>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => { setManuscript(EXEMPLE); toast.info("Exemple de survey chargé"); }}>
                    <BookOpen className="mr-2 h-4 w-4" />
                    Exemple de survey
                  </Button>
                  <Button size="sm" onClick={run} disabled={running || words < 40}>
                    {running ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Gauge className="mr-2 h-4 w-4" />
                    )}
                    Lancer l&apos;audit {evalMode === "scholar" ? "ScholarEval" : "DAS-Eval"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Rapport ── */}
        <TabsContent value="rapport" className="space-y-4">
          {evalMode === "scholar" ? (
            scholarReport ? (
              <>
                <Card>
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${scholarVerdictCls(scholarReport.overall)}`}>
                          {scholarReport.overall.toFixed(1)} / 5
                        </div>
                        <div>
                          <CardTitle className="text-base">{scholarReport.verdict}</CardTitle>
                          <CardDescription className="text-xs">
                            {scholarReport.stats.words} mots · {scholarReport.stats.sentences} phrases ·{" "}
                            {scholarReport.stats.sections} sections ·{" "}
                            {scholarReport.stats.citationGroups} groupes de citations ·{" "}
                            {scholarReport.stats.uniqueCitations} références uniques ·{" "}
                            {scholarReport.stats.bibliographyEntries} entrées bibliographiques ·{" "}
                            langue {scholarReport.language.toUpperCase()}
                          </CardDescription>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={copyScholarReport}>
                          <ClipboardCopy className="mr-2 h-4 w-4" />
                          Copier
                        </Button>
                        <Button variant="outline" size="sm" onClick={downloadScholarReport}>
                          <FileDown className="mr-2 h-4 w-4" />
                          Markdown
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="gap-1.5">
                        <Microscope className="h-3 w-3" aria-hidden="true" />
                        Discipline : {SCHOLAR_DISCIPLINE_LABELS[scholarReport.discipline]}
                      </Badge>
                      <Badge variant="outline" className="gap-1.5">
                        <History className="h-3 w-3" aria-hidden="true" />
                        Stade : {SCHOLAR_STAGE_LABELS[scholarReport.stage]}
                      </Badge>
                      <Badge variant="secondary">
                        {scholarReport.stage === "early"
                          ? "Seuils de comptage ×0.6 (tolérant)"
                          : "Seuils de comptage ×1.0 (publication)"}
                      </Badge>
                    </div>
                    {scholarReport.dimensions.map((d) => (
                      <div key={d.id} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <span className="font-medium">{d.label}</span>
                          <span className={`shrink-0 font-semibold ${scholarScoreColor(d.score)}`}>
                            {d.score}/5{" "}
                            <span className="text-xs font-normal text-muted-foreground">
                              (×{d.weight.toFixed(1)} → contribution {d.weightedScore.toFixed(1)})
                            </span>
                          </span>
                        </div>
                        <Progress value={(d.score / 5) * 100} className="h-2" />
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <div className="grid gap-4 md:grid-cols-2">
                  {scholarReport.dimensions.map((d) => {
                    const { icon: Icon, badgeCls, iconCls } = scholarScoreBadge(d.score);
                    return (
                      <Card key={d.id}>
                        <CardHeader className="pb-2">
                          <CardTitle className="flex items-center justify-between gap-2 text-sm">
                            <span className="leading-snug">{d.label}</span>
                            <Badge className={`shrink-0 ${badgeCls}`}>{d.score}/5</Badge>
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2">
                          <p className="text-xs text-muted-foreground">
                            Pondération ×{d.weight.toFixed(1)} · contribution pondérée{" "}
                            {d.weightedScore.toFixed(1)} / {(d.weight * 5).toFixed(1)}
                          </p>
                          <ul className="space-y-1 text-xs text-muted-foreground">
                            {d.signals.map((s, i) => (
                              <li key={i} className="flex items-start gap-1.5">
                                <BarChart3 className="mt-0.5 h-3 w-3 shrink-0" />
                                <span>{s}</span>
                              </li>
                            ))}
                          </ul>
                          <Separator />
                          <div className="flex items-start gap-2 text-xs">
                            <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${iconCls}`} />
                            <span className="text-muted-foreground">{d.advice}</span>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>

                <Card className="border-dashed">
                  <CardContent className="flex items-start gap-2 p-4 text-xs text-muted-foreground">
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                    Grille inspirée de ScholarEval (arXiv:2510.16234) — adaptation déterministe locale
                    (8 dimensions /5, poids par discipline sciences vs SHS, seuils par stade brouillon
                    précoce vs version finale). Comme pour la grille DAS, elle mesure la <em>forme</em>{" "}
                    mesurable du manuscrit : elle ne remplace pas une relecture de fond ni une revue
                    par les pairs.
                  </CardContent>
                </Card>
              </>
            ) : (
              <Card>
                <CardContent className="py-10 text-center text-sm text-muted-foreground">
                  Lancez d&apos;abord l&apos;audit depuis l&apos;onglet « Manuscrit ».
                </CardContent>
              </Card>
            )
          ) : report ? (
            <>
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${verdictBadge(report.totalAvg)}`}>
                        {report.totalAvg.toFixed(2)} / 5
                      </div>
                      <div>
                        <CardTitle className="text-base">{report.verdict}</CardTitle>
                        <CardDescription className="text-xs">
                          {report.stats.words} mots · {report.stats.sections} sections ·{" "}
                          {report.stats.citationGroups} groupes de citations ·{" "}
                          {report.stats.uniqueCitations} références uniques ·{" "}
                          {report.stats.bibliographyEntries} entrées bibliographiques ·{" "}
                          langue {report.language.toUpperCase()}
                        </CardDescription>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={copyReport}>
                        <ClipboardCopy className="mr-2 h-4 w-4" />
                        Copier
                      </Button>
                      <Button variant="outline" size="sm" onClick={downloadReport}>
                        <FileDown className="mr-2 h-4 w-4" />
                        Markdown
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {report.families.map((fam) => (
                    <div key={fam.family} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">{DAS_EVAL_FAMILY_META[fam.family].label}</span>
                        <span className={`font-semibold ${scoreColor(fam.score)}`}>
                          {fam.score.toFixed(1)}/5 <span className="text-xs font-normal text-muted-foreground">({fam.rawSubtotal}/20)</span>
                        </span>
                      </div>
                      <Progress value={(fam.score / 5) * 100} className="h-2" />
                    </div>
                  ))}
                </CardContent>
              </Card>

              <div className="grid gap-4 md:grid-cols-2">
                {report.criteria.map((c) => {
                  const badge = scoreBadge(c.score);
                  const Icon = badge.icon;
                  return (
                    <Card key={c.id}>
                      <CardHeader className="pb-2">
                        <CardTitle className="flex items-center justify-between gap-2 text-sm">
                          <span className="leading-snug">{c.label}</span>
                          <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-bold ${c.score >= 3 ? "bg-muted" : "bg-muted"} ${scoreColor(c.score)}`}>
                            {c.score}/5
                          </span>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        <ul className="space-y-1 text-xs text-muted-foreground">
                          {c.signals.map((s, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <BarChart3 className="mt-0.5 h-3 w-3 shrink-0" />
                              <span>{s}</span>
                            </li>
                          ))}
                        </ul>
                        <Separator />
                        <div className="flex items-start gap-2 text-xs">
                          <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${scoreColor(c.score)}`} />
                          <span className="text-muted-foreground">{c.advice}</span>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              <Card className="border-dashed">
                <CardContent className="flex items-start gap-2 p-4 text-xs text-muted-foreground">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  Grille inspirée du protocole DAS-Eval (Xu et al., arXiv 2608.18034 — dépôt
                  ZhikaiXu24/DAS, 4 familles × 4 critères, 1–5). Ici l&apos;évaluation est
                  heuristique et déterministe : elle mesure la <em>forme</em> (citations,
                  structure, taxonomie, progression) — elle ne remplace pas une relecture de
                  fond ni une revue par les pairs (modules Vérification Citations et Atelier
                  Scholia « peer »).
                </CardContent>
              </Card>
            </>
          ) : (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                Lancez d&apos;abord l&apos;audit depuis l&apos;onglet « Manuscrit ».
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ── Méthode ── */}
        <TabsContent value="methode" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Le protocole — 4 familles × 4 critères</CardTitle>
              <CardDescription>
                Chaque critère reçoit une note entière de 1 à 5 ; chaque famille un sous-total
                4–20 et une moyenne 1–5 ; le Total Avg est la moyenne non pondérée des 16
                critères (protocole d&apos;agrégation DAS-Eval).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {(Object.entries(DAS_EVAL_FAMILY_META) as Array<[keyof typeof DAS_EVAL_FAMILY_META, { label: string; description: string }]>).map(([key, meta]) => (
                <div key={key} className="space-y-2">
                  <p className="text-sm font-medium">{meta.label}</p>
                  <p className="text-xs text-muted-foreground">{meta.description}</p>
                  <ul className="ml-4 list-disc space-y-1 text-xs text-muted-foreground">
                    {(METHODE_CRITERES[key] || []).map((label) => (
                      <li key={label}>{label}</li>
                    ))}
                  </ul>
                  <Separator />
                </div>
              ))}
              <div className="rounded-lg border bg-muted/50 p-3 text-xs text-muted-foreground">
                <p className="font-medium text-foreground flex items-center gap-1.5">
                  <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                  Ce qui est mesuré (et ce qui ne l&apos;est pas)
                </p>
                <p className="mt-1">
                  Le moteur évalue des signaux <strong>mesurables</strong> : ratio
                  affirmations-citées, citations orphelins, groupes multi-références,
                  entropie de distribution, légendes de figures, hiérarchie des titres,
                  composants requis, marqueurs taxonomiques, équilibre des sections, gaps,
                  connecteurs, densité de chiffres, prose vs listes. Il n&apos;évalue ni la
                  pertinence scientifique ni l&apos;originalité — pour la relecture de fond,
                  utilisez Scholia « peer » ou l&apos;Auto-édition 8C.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Grille ScholarEval — présentation (visible dans les deux modes) */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <FlaskConical className="h-4 w-4 text-violet-500" aria-hidden="true" />
                Grille ScholarEval — 8 dimensions (mode complémentaire)
              </CardTitle>
              <CardDescription>
                Second mode du module : huit dimensions notées 1–5 inspirées de ScholarEval
                (arXiv:2510.16234), avec poids par discipline et seuils de comptage adaptés au
                stade. Sélectionnez-la via le sélecteur de grille au-dessus des onglets ; le
                score global est la moyenne pondérée Σ(note × poids) / Σ(poids), arrondie à 0.1.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                {(Object.entries(SCHOLAR_DIMENSION_META) as Array<[ScholarDimensionId, { label: string; description: string }]>).map(([id, meta]) => (
                  <div key={id} className="rounded-lg border p-3">
                    <p className="text-sm font-medium">{meta.label}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{meta.description}</p>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      Pondération sciences ×{SCHOLAR_WEIGHTS_SCIENCES[id].toFixed(1)} · SHS ×{SCHOLAR_WEIGHTS_SHS[id].toFixed(1)}
                    </p>
                  </div>
                ))}
              </div>
              <div className="rounded-lg border bg-muted/50 p-3 text-xs text-muted-foreground">
                <p className="flex items-center gap-1.5 font-medium text-foreground">
                  <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                  Adaptation par discipline et par stade
                </p>
                <p className="mt-1">
                  <strong>Sciences</strong> : la méthodologie (×1.5), les données (×1.2), l&apos;analyse
                  (×1.4) et les résultats (×1.4) pèsent plus lourd. <strong>SHS</strong> : la
                  formulation (×1.4), la revue de littérature (×1.5) et la qualité rédactionnelle
                  (×1.5) dominent. <strong>Stade « brouillon précoce »</strong> : tous les seuils de
                  comptage sont multipliés par 0.6 (évaluation tolérante, conseils orientés
                  structure) ; <strong>version finale</strong> : seuils ×1.0 et conseils orientés
                  publication. Chaque dimension reste notée par des signaux mesurables (marqueurs,
                  citations, structure markdown) — déterministe, sans appel IA ni réseau, et sans
                  jugement sur la pertinence scientifique du contenu.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
