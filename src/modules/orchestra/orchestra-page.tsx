"use client";

// ═══════════════════════════════════════════════════════════════
// Paper Orchestra Studio — Module manuscrits multi-agents
// Port de l'app externe paper-orchestra-studio (reverse-engineered
// de google-research/paper-orchestra) dans ThesisFrame :
// 5 agents (Outline, HybridLiterature, Plotting/PaperBanana,
// SectionWriting, ContentRefinement) + 4 autoraters (AgentReview
// 3-reviewers, Audit formatage venue, Citation F1 P0/P1 +
// traçabilité numérique, Comparateur SxS v0 vs vN).
// Contrats API : cf. src/modules/orchestra/api.ts (PO-1).
// ═══════════════════════════════════════════════════════════════

import { useCallback, useEffect, useState } from "react";
import {
  AudioLines,
  CheckCircle2,
  FlaskConical,
  Layers,
  Loader2,
  Play,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ORCHESTRA_SAMPLE_KITS } from "@/lib/orchestra/samples";
import { CONFERENCE_TEMPLATE_LIST } from "@/lib/orchestra/templates";
import { DEFAULT_ORCHESTRA_CONFIG } from "@/lib/orchestra/types-defaults";
import type { OrchestraConfig, OrchestraRunResult } from "@/lib/orchestra/types";

import {
  ORCHESTRA_EXPORT_FORMATS,
  downloadExport,
  type OrchestraExportFormat,
  type OrchestraPostData,
  type RunDetailData,
  type RunSummary,
} from "./api";
import { AgentReviewView } from "./components/agent-review-view";
import { FiguresView } from "./components/figures-view";
import { LiteraturePreview } from "./components/literature-preview";
import { LiteratureView } from "./components/literature-view";
import { ManuscriptView } from "./components/manuscript-view";
import { OutlineView } from "./components/outline-view";
import { QualityView } from "./components/quality-view";
import { CompletionGateView } from "./components/completion-gate-view";
import { RunHistory } from "./components/run-history";
import { SxsView } from "./components/sxs-view";

const MIN_MATERIAL_LENGTH = 40;

export function OrchestraPage() {
  // Matériaux + configuration
  const [ideaMd, setIdeaMd] = useState("");
  const [experimentalLogMd, setExperimentalLogMd] = useState("");
  const [config, setConfig] = useState<OrchestraConfig>(DEFAULT_ORCHESTRA_CONFIG);
  const [liveLiterature, setLiveLiterature] = useState(false);
  const [semanticScholarApiKey, setSemanticScholarApiKey] = useState("");
  const [enrichAi, setEnrichAi] = useState(false);

  // Exécution + résultats
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<OrchestraRunResult | null>(null);
  const [currentRunId, setCurrentRunId] = useState<string | null>(null);
  const [runMeta, setRunMeta] = useState<{ durationMs: number; livePapersFetched: number } | null>(
    null
  );

  // Historique + exports
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [runsLoading, setRunsLoading] = useState(false);
  const [busyRunId, setBusyRunId] = useState<string | null>(null);
  const [deletingRunId, setDeletingRunId] = useState<string | null>(null);
  const [exportingFormat, setExportingFormat] = useState<OrchestraExportFormat | null>(null);

  const loadRuns = useCallback(async () => {
    setRunsLoading(true);
    try {
      const res = await fetch("/api/orchestra");
      if (!res.ok) return;
      const data = (await res.json()) as { data?: RunSummary[] };
      setRuns(data.data ?? []);
    } catch {
      /* silencieux : l'historique est non critique */
    } finally {
      setRunsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRuns();
  }, [loadRuns]);

  const applyKit = (kitId: string) => {
    const kit = ORCHESTRA_SAMPLE_KITS.find((k) => k.id === kitId);
    if (!kit) return;
    setIdeaMd(kit.ideaMd);
    setExperimentalLogMd(kit.experimentalLogMd);
    setConfig((c) => ({ ...c, templateId: kit.venue, language: kit.language }));
    toast.success(`Kit « ${kit.label} » chargé.`);
  };

  const runPipeline = async () => {
    if (ideaMd.trim().length < MIN_MATERIAL_LENGTH || experimentalLogMd.trim().length < MIN_MATERIAL_LENGTH) {
      toast.error(
        `Matériaux trop courts : idea.md et experimental_log.md doivent faire au moins ${MIN_MATERIAL_LENGTH} caractères chacun.`
      );
      return;
    }
    setRunning(true);
    try {
      // Contrat exact POST /api/orchestra (PO-1) : booleans liveLiterature
      // + enrichAi au niveau racine, clé S2 optionnelle, config partielle ok.
      const res = await fetch("/api/orchestra", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ideaMd,
          experimentalLogMd,
          config: { ...config, liveLiteratureSearch: liveLiterature },
          liveLiterature,
          semanticScholarApiKey: semanticScholarApiKey.trim() || undefined,
          enrichAi,
        }),
      });
      const data = (await res.json()) as { data?: OrchestraPostData; error?: string };
      if (!res.ok || !data.data) {
        toast.error(data.error ?? "Échec du pipeline Paper Orchestra.");
        return;
      }
      const run = data.data;
      setResult(run);
      setCurrentRunId(run.runId);
      setRunMeta({ durationMs: run.durationMs, livePapersFetched: run.livePapersFetched });
      if (run.aiWarning) {
        toast.warning(run.aiWarning);
      }
      const firstIssue = run.formattingAudit?.otherIssues?.find((i) => i.severity !== "ok");
      if (firstIssue) {
        toast.warning(
          `Manuscrit vN prêt — point de vigilance : ${firstIssue.detectedIssue.slice(0, 80)}`
        );
      } else {
        toast.success(
          `Manuscrit généré : AgentReview ${run.finalReview.scores.overall}/10 (${run.finalReview.decision}), F1 ${run.citationF1.f1}%.`
        );
      }
      void loadRuns();
    } catch {
      toast.error("Erreur réseau pendant le pipeline.");
    } finally {
      setRunning(false);
    }
  };

  const loadRun = async (id: string) => {
    setBusyRunId(id);
    try {
      const res = await fetch(`/api/orchestra/${id}`);
      if (!res.ok) {
        toast.error("Run introuvable.");
        return;
      }
      const data = (await res.json()) as { data?: RunDetailData };
      const detail = data.data;
      if (!detail?.result) {
        toast.error("Run introuvable ou résultat corrompu.");
        void loadRuns();
        return;
      }
      setResult(detail.result);
      setCurrentRunId(detail.id);
      setRunMeta(null);
      setConfig(detail.result.config);
      toast.success("Run chargé depuis l'historique.");
    } catch {
      toast.error("Erreur réseau pendant le chargement.");
    } finally {
      setBusyRunId(null);
    }
  };

  const deleteRun = async (id: string) => {
    setDeletingRunId(id);
    try {
      const res = await fetch(`/api/orchestra/${id}`, { method: "DELETE" });
      if (!res.ok) {
        toast.error("Suppression impossible.");
        return;
      }
      if (currentRunId === id) {
        setCurrentRunId(null);
        setResult(null);
        setRunMeta(null);
      }
      toast.success("Run supprimé de l'historique.");
      void loadRuns();
    } catch {
      toast.error("Erreur réseau pendant la suppression.");
    } finally {
      setDeletingRunId(null);
    }
  };

  const exportRun = async (format: OrchestraExportFormat) => {
    if (!currentRunId) return;
    setExportingFormat(format);
    await downloadExport(currentRunId, format);
    setExportingFormat(null);
  };

  const activeTemplate = CONFERENCE_TEMPLATE_LIST.find((t) => t.id === config.templateId);

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-4">
      {/* En-tête */}
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="border-primary/40 bg-primary/5 font-mono text-[10px]">
            <AudioLines className="mr-1 h-3 w-3" /> Paper Orchestra · moteur local déterministe
          </Badge>
          <Badge variant="secondary" className="text-[10px]">5 agents</Badge>
          <Badge variant="secondary" className="text-[10px]">4 autoraters</Badge>
          <Badge variant="secondary" className="text-[10px]">LaTeX prêt à soumettre</Badge>
        </div>
        <h2 className="text-2xl font-bold tracking-tight">
          Manuscrits de conférence multi-agents, figures &amp; revue simulée
        </h2>
        <p className="text-sm text-muted-foreground">
          idea.md + experimental_log.md → plan, littérature P0/P1 (Semantic Scholar / arXiv),
          figures SVG + scripts matplotlib, manuscrit LaTeX (booktabs, cref, double-aveugle),
          revue AgentReview, audit formatage venue, Citation F1, traçabilité numérique et
          comparaison v0 vs vN.
        </p>
      </div>

      {/* Matériaux + configuration */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="text-sm font-semibold">1 · Matériaux bruts</Label>
              <div className="flex flex-wrap gap-1.5">
                {ORCHESTRA_SAMPLE_KITS.map((k) => (
                  <Button key={k.id} variant="outline" size="sm" onClick={() => applyKit(k.id)}>
                    {k.label}
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">idea.md — idée, problème, méthodologie</Label>
              <Textarea
                value={ideaMd}
                onChange={(e) => setIdeaMd(e.target.value)}
                placeholder={"# Titre de l'idée\n\n## Problème\n…\n## Méthodologie\n- **Module 1** : …"}
                aria-label="Contenu idea.md"
                className="min-h-[150px] font-mono text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">
                experimental_log.md — protocole, tableaux Markdown de résultats, ablations, limites
              </Label>
              <Textarea
                value={experimentalLogMd}
                onChange={(e) => setExperimentalLogMd(e.target.value)}
                placeholder={"## Setup\n…\n\n**Tableau 1 : Résultats principaux**\n| Méthode | Métrique | Temps (s) |\n|---|---|---|\n| Baseline | 61.2 | 8.1 |\n| **Notre (complet)** | **73.8** | 7.9 |"}
                aria-label="Contenu experimental_log.md"
                className="min-h-[150px] font-mono text-xs"
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              Minimum {MIN_MATERIAL_LENGTH} caractères par matériau (contrat API).
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 p-4">
            <Label className="text-sm font-semibold">2 · Configuration du pipeline</Label>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Conférence cible</Label>
                <Select
                  value={config.templateId}
                  onValueChange={(v) => setConfig((c) => ({ ...c, templateId: v as OrchestraConfig["templateId"] }))}
                >
                  <SelectTrigger aria-label="Conférence cible">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CONFERENCE_TEMPLATE_LIST.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {activeTemplate && (
                  <p className="text-[11px] text-muted-foreground">
                    {activeTemplate.columns} col. · max {activeTemplate.maxMainPages} p. ·{" "}
                    {activeTemplate.doubleBlind ? "double-aveugle" : "simple-aveugle"} · légendes{" "}
                    {activeTemplate.tableCaptionPosition === "above" ? "au-dessus" : "en dessous"} ·{" "}
                    <code>{activeTemplate.citationCommand}</code>
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Date cutoff bibliographique (YYYY-MM)</Label>
                <Input
                  type="month"
                  value={config.researchCutoff}
                  onChange={(e) => setConfig((c) => ({ ...c, researchCutoff: e.target.value }))}
                  placeholder="2026-11"
                  aria-label="Date cutoff bibliographique"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Langue du manuscrit</Label>
                <Select
                  value={config.language}
                  onValueChange={(v) => setConfig((c) => ({ ...c, language: v as "fr" | "en" }))}
                >
                  <SelectTrigger aria-label="Langue du manuscrit">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fr">Français</SelectItem>
                    <SelectItem value="en">English</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Raffinements max (1–3)</Label>
                <Select
                  value={String(config.maxRefinements)}
                  onValueChange={(v) => setConfig((c) => ({ ...c, maxRefinements: Number(v) }))}
                >
                  <SelectTrigger aria-label="Raffinements max">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3].map((n) => (
                      <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Tours critique visuel :</span>
                <Select
                  value={String(config.plottingMaxCriticRounds)}
                  onValueChange={(v) => setConfig((c) => ({ ...c, plottingMaxCriticRounds: Number(v) }))}
                >
                  <SelectTrigger className="h-8 w-[74px]" aria-label="Tours critique visuel">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3].map((n) => (
                      <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Ligne d&apos;auteurs</Label>
                <Input
                  value={config.authorLine}
                  onChange={(e) => setConfig((c) => ({ ...c, authorLine: e.target.value }))}
                  placeholder="Anonymous Authors"
                  maxLength={200}
                  aria-label="Ligne d'auteurs"
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={config.usePlotting}
                  onCheckedChange={(v) => setConfig((c) => ({ ...c, usePlotting: v === true }))}
                  aria-label="Figures SVG et scripts matplotlib"
                />
                Figures SVG + scripts matplotlib
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={config.anonymize}
                  onCheckedChange={(v) => setConfig((c) => ({ ...c, anonymize: v === true }))}
                  aria-label="Anonymisation double-aveugle"
                />
                Anonymisation double-aveugle
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={liveLiterature}
                  onCheckedChange={(v) => setLiveLiterature(v === true)}
                  aria-label="Recherche de littérature en direct"
                />
                Littérature live (Semantic Scholar / arXiv)
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={enrichAi}
                  onCheckedChange={(v) => setEnrichAi(v === true)}
                  aria-label="Enrichissement IA du résumé"
                />
                Enrichissement IA (abstract + verdict)
              </label>
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">
                Clé API Semantic Scholar (optionnelle, mot de passe)
              </Label>
              <Input
                type="password"
                value={semanticScholarApiKey}
                onChange={(e) => setSemanticScholarApiKey(e.target.value)}
                placeholder="Laisser vide pour l'API publique + repli arXiv"
                maxLength={200}
                autoComplete="off"
                aria-label="Clé API Semantic Scholar"
                className="h-8 font-mono text-xs"
              />
            </div>

            <Button onClick={runPipeline} disabled={running} className="w-full" size="lg">
              {running ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Pipeline en cours…
                </>
              ) : (
                <>
                  <Play className="mr-2 h-4 w-4" /> Lancer les 5 agents
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Aperçu littérature live */}
      <Card>
        <CardContent className="p-4">
          <LiteraturePreview
            ideaMd={ideaMd}
            cutoffDate={config.researchCutoff}
            semanticScholarApiKey={semanticScholarApiKey}
          />
        </CardContent>
      </Card>

      {/* Résultats */}
      {result && (
        <Card>
          <CardContent className="space-y-4 p-4">
            <div className="flex flex-col gap-2 xl:flex-row xl:items-start xl:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="outline" className="font-mono">{result.template.shortName}</Badge>
                <Badge variant="outline" className="font-mono">
                  AgentReview vN : {result.finalReview.scores.overall}/10 · {result.finalReview.decision}
                </Badge>
                <Badge variant="outline" className="font-mono">
                  F1 {result.citationF1.f1}% · P0 recall {result.citationF1.p0Recall}%
                </Badge>
                <Badge variant="outline" className="font-mono">
                  Formatage {result.formattingAudit.passScore}/100 · ≈ {result.formattingAudit.estimatedPages}/{result.formattingAudit.maxAllowedPages} p.
                </Badge>
                {runMeta && (
                  <Badge variant="outline" className="font-mono">
                    {runMeta.durationMs} ms · {runMeta.livePapersFetched} papier(s) live
                  </Badge>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ORCHESTRA_EXPORT_FORMATS.map(({ format, label, variant }) => (
                  <Button
                    key={format}
                    size="sm"
                    variant={variant}
                    onClick={() => exportRun(format)}
                    disabled={!currentRunId || exportingFormat !== null}
                  >
                    {exportingFormat === format && (
                      <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                    )}
                    {label}
                  </Button>
                ))}
              </div>
            </div>
            {!currentRunId && (
              <p className="text-[11px] text-muted-foreground">
                Exports indisponibles : relancez le pipeline pour persister le run.
              </p>
            )}

            <Tabs defaultValue="journal">
              <TabsList className="flex-wrap">
                <TabsTrigger value="journal">
                  <Layers className="mr-1 h-3.5 w-3.5" /> Journal des agents
                </TabsTrigger>
                <TabsTrigger value="plan">Plan</TabsTrigger>
                <TabsTrigger value="literature">Littérature &amp; BibTeX ({result.literature.length})</TabsTrigger>
                <TabsTrigger value="figures">Figures ({result.figures.length})</TabsTrigger>
                <TabsTrigger value="manuscript">Manuscrit</TabsTrigger>
                <TabsTrigger value="review">AgentReview</TabsTrigger>
                <TabsTrigger value="quality">Formatage &amp; F1</TabsTrigger>
                <TabsTrigger value="gate">Gate de complétion</TabsTrigger>
                <TabsTrigger value="sxs">SxS v0/vN</TabsTrigger>
              </TabsList>

              <TabsContent value="journal" className="space-y-2">
                {result.stageLogs.map((stage, idx) => (
                  <div key={`${stage.stageId}-${idx}`} className="rounded-md border border-border/60 p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {stage.status === "completed" ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                      ) : stage.status === "skipped" ? (
                        <XCircle className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <FlaskConical className="h-4 w-4 text-amber-500" />
                      )}
                      <span className="text-sm font-semibold">{stage.agentName}</span>
                      <Badge variant="outline" className="font-mono text-[10px]">{stage.durationMs} ms</Badge>
                      <span className="text-sm text-muted-foreground">{stage.headline}</span>
                    </div>
                    <ul className="mt-1.5 list-disc pl-6 text-xs text-muted-foreground">
                      {stage.details.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </TabsContent>

              <TabsContent value="plan">
                <OutlineView outline={result.outline} />
              </TabsContent>

              <TabsContent value="literature">
                <LiteratureView literature={result.literature} bibtex={result.bibtex} />
              </TabsContent>

              <TabsContent value="figures">
                <FiguresView figures={result.figures} />
              </TabsContent>

              <TabsContent value="manuscript">
                <ManuscriptView result={result} />
              </TabsContent>

              <TabsContent value="review">
                <AgentReviewView result={result} />
              </TabsContent>

              <TabsContent value="quality">
                <QualityView result={result} />
              </TabsContent>

              <TabsContent value="gate">
                <CompletionGateView result={result} />
              </TabsContent>

              <TabsContent value="sxs">
                <SxsView sxs={result.sxsComparison} />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}

      {/* Historique des runs */}
      <Card>
        <RunHistory
          runs={runs}
          loading={runsLoading}
          busyRunId={busyRunId ?? deletingRunId}
          currentRunId={currentRunId}
          onLoad={loadRun}
          onDelete={deleteRun}
          onRefresh={() => void loadRuns()}
        />
      </Card>
    </div>
  );
}
