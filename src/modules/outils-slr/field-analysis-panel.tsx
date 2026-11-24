"use client";

// ═══════════════════════════════════════════════════════════════
// Outils SLR — Onglet « Analyse de champ (sources réelles) » (P2-8)
// (inspiration : agent Feynman, MIT — commande /lit)
// Le champ est constitué de VRAIES sources : OpenAlex (repli
// CrossRef+HAL), curation déterministe, puis une passe LLM bornée
// dont chaque énoncé est ancré sur les [n] du corpus réel — ancres
// validées en dur côté serveur (les [n] hors corpus sont retirés).
// Trois blocs : consensus / désaccords / questions ouvertes.
// Synthèse sur résumés — à revérifier sur textes intégraux.
// ═══════════════════════════════════════════════════════════════

import { useState } from "react";
import {
  Compass,
  Handshake,
  Scale,
  HelpCircle,
  Loader2,
  Database,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  ShieldX,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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
import { useAiConfig } from "@/hooks/use-ai-config";
import { toast } from "sonner";

interface CorpusWork {
  id: string;
  doi: string;
  title: string;
  authors: string;
  year: number;
  venue: string;
  citedByCount: number;
  openAccessUrl: string;
  abstract: string;
  oaStatus: string;
  type: string;
  curationScore: number;
}

interface FieldClaim {
  claim: string;
  refs: number[];
}

interface FieldDisagreement {
  topic: string;
  positions: FieldClaim[];
}

interface FieldOpenQuestion {
  question: string;
  refs: number[];
  why?: string;
}

interface FieldAnalysisResponse {
  blocks: {
    consensus: FieldClaim[];
    disagreements: FieldDisagreement[];
    openQuestions: FieldOpenQuestion[];
  };
  corpus: CorpusWork[];
  meta: {
    registry: "openalex" | "crossref-hal";
    rawHits: number;
    curated: number;
    avgCurationScore: number;
    corroboratedDois?: number;
    droppedAnchors: number;
    droppedItems: number;
    status: "PASS" | "PASS_WITH_NOTES" | "BLOCKED";
    notes: string[];
    durationMs: number;
  };
}

const STATUS_META = {
  PASS: {
    label: "Analyse conforme",
    icon: ShieldCheck,
    badge:
      "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
  },
  PASS_WITH_NOTES: {
    label: "Analyse avec réserves",
    icon: ShieldAlert,
    badge:
      "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
  },
  BLOCKED: {
    label: "Analyse bloquée",
    icon: ShieldX,
    badge: "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30",
  },
} as const;

/** Puce d'ancre [n] — survol : titre de la source du corpus. */
function RefChip({ n, corpus }: { n: number; corpus: CorpusWork[] }) {
  const work = corpus[n - 1];
  const title = work ? `${work.authors || "?"} (${work.year || "s.d."}). ${work.title}` : "source inconnue";
  return (
    <span
      title={title}
      className="inline-flex items-center rounded border border-primary/30 bg-primary/10 px-1.5 py-0 text-[10px] font-mono text-primary cursor-help"
    >
      [{n}]
    </span>
  );
}

export function FieldAnalysisPanel() {
  const { withAiConfig } = useAiConfig();
  const [question, setQuestion] = useState("");
  const [fromYear, setFromYear] = useState("");
  const [toYear, setToYear] = useState("");
  const [maxSources, setMaxSources] = useState("10");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<FieldAnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAnalyze = async () => {
    if (question.trim().length < 10) {
      toast.error("Formulez une question de champ d'au moins 10 caractères.");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch(
        "/api/field-analysis",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            withAiConfig({
              question: question.trim(),
              fromYear: fromYear ? parseInt(fromYear, 10) : undefined,
              toYear: toYear ? parseInt(toYear, 10) : undefined,
              maxSources: parseInt(maxSources, 10),
            })
          ),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erreur d'analyse de champ");
      setResult(json.data as FieldAnalysisResponse);
      toast.success("Analyse de champ terminée.");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erreur d'analyse";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const statusMeta = result ? STATUS_META[result.meta.status] : null;
  const StatusIcon = statusMeta?.icon ?? ShieldAlert;

  return (
    <div className="flex flex-col gap-6">
      {/* ─── Formulaire ─── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Compass className="h-4 w-4 text-primary" />
            Analyse de champ — sources réelles
          </CardTitle>
          <CardDescription>
            Constitue le champ depuis OpenAlex (repli CrossRef + HAL), curation
            déterministe, puis synthèse en trois blocs où chaque énoncé est
            ancré sur les [n] du corpus réel — ancres vérifiées côté serveur.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="field-question">Question de champ</Label>
            <Textarea
              id="field-question"
              placeholder="Ex. : Quel est l'état de l'art sur l'effet du télétravail sur la productivité des équipes de recherche ?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="min-h-[72px]"
              maxLength={2000}
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="field-from">Année début (option)</Label>
              <Input
                id="field-from"
                type="number"
                min={1900}
                max={2100}
                placeholder="2015"
                value={fromYear}
                onChange={(e) => setFromYear(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="field-to">Année fin (option)</Label>
              <Input
                id="field-to"
                type="number"
                min={1900}
                max={2100}
                placeholder="2025"
                value={toYear}
                onChange={(e) => setToYear(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="field-max">Taille du corpus</Label>
              <Select value={maxSources} onValueChange={setMaxSources}>
                <SelectTrigger id="field-max" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="6">6 sources</SelectItem>
                  <SelectItem value="8">8 sources</SelectItem>
                  <SelectItem value="10">10 sources</SelectItem>
                  <SelectItem value="12">12 sources</SelectItem>
                  <SelectItem value="15">15 sources</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button onClick={handleAnalyze} disabled={loading} className="gap-2">
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Compass className="h-4 w-4" />
              )}
              {loading ? "Analyse en cours (sources → curation → synthèse)…" : "Analyser le champ"}
            </Button>
            <span className="text-[11px] text-muted-foreground">
              Requêtes réelles aux registres académiques — aucun résultat inventé
            </span>
          </div>
          {error && <p className="text-xs text-destructive">{error}</p>}
        </CardContent>
      </Card>

      {/* ─── Résultats ─── */}
      {result && statusMeta && (
        <>
          <Card className="border-primary/20">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <StatusIcon className="h-4 w-4" aria-hidden />
                  Résultat de l&apos;analyse
                </CardTitle>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className={`text-[11px] ${statusMeta.badge}`}>
                    {statusMeta.label}
                  </Badge>
                  <Badge variant="outline" className="text-[11px] gap-1">
                    <Database className="h-3 w-3" aria-hidden />
                    {result.meta.registry === "openalex" ? "OpenAlex" : "Repli CrossRef+HAL"}
                  </Badge>
                  <Badge variant="outline" className="text-[11px] font-mono">
                    {result.meta.curated} source(s) curée(s)
                  </Badge>
                  <Badge variant="outline" className="text-[11px] font-mono">
                    score curation moy. {result.meta.avgCurationScore}
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-[11px] text-muted-foreground">
                {result.meta.rawHits} résultat(s) brut(s) → curation déterministe →{" "}
                {result.meta.curated} retenu(s). Durée :{" "}
                {(result.meta.durationMs / 1000).toFixed(1)} s.
                {result.meta.droppedAnchors > 0 &&
                  ` ${result.meta.droppedAnchors} ancre(s) hors corpus retirée(s).`}
                {result.meta.droppedItems > 0 &&
                  ` ${result.meta.droppedItems} énoncé(s) sans ancre valide retiré(s).`}
              </p>
              {result.meta.notes.length > 0 && (
                <ul className="space-y-1 text-[11px] text-muted-foreground">
                  {result.meta.notes.map((n, i) => (
                    <li key={i}>• {n}</li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* ─── Consensus ─── */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Handshake className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden />
                Consensus ({result.blocks.consensus.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Ce que plusieurs travaux du corpus établissent dans le même sens
              </CardDescription>
            </CardHeader>
            <CardContent>
              {result.blocks.consensus.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Aucun consensus dégagé — le corpus ne le permet pas (ou pas assez de convergences).
                </p>
              ) : (
                <ul className="space-y-3">
                  {result.blocks.consensus.map((c, i) => (
                    <li key={i} className="text-sm leading-relaxed">
                      <span className="mr-2">{c.claim}</span>
                      <span className="inline-flex gap-1 align-middle">
                        {c.refs.map((r) => (
                          <RefChip key={r} n={r} corpus={result.corpus} />
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* ─── Désaccords ─── */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Scale className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden />
                Désaccords ({result.blocks.disagreements.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Points où le corpus se contredit ou diverge — positions en présence
              </CardDescription>
            </CardHeader>
            <CardContent>
              {result.blocks.disagreements.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Aucun désaccord identifiable dans ce corpus — rien n&apos;a été fabriqué.
                </p>
              ) : (
                <div className="space-y-4">
                  {result.blocks.disagreements.map((d, i) => (
                    <div key={i} className="rounded-lg border p-3 space-y-2">
                      <p className="text-sm font-medium">{d.topic}</p>
                      <div className="space-y-2">
                        {d.positions.map((p, j) => (
                          <div key={j} className="flex items-start gap-2 text-sm">
                            <Badge
                              variant="outline"
                              className="text-[10px] shrink-0 mt-0.5"
                            >
                              Position {j + 1}
                            </Badge>
                            <span className="leading-relaxed">
                              {p.claim}
                              <span className="inline-flex gap-1 ml-2 align-middle">
                                {p.refs.map((r) => (
                                  <RefChip key={r} n={r} corpus={result.corpus} />
                                ))}
                              </span>
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* ─── Questions ouvertes ─── */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-chart-5" aria-hidden />
                Questions ouvertes ({result.blocks.openQuestions.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Ce que le corpus NE permet PAS de conclure — lacunes et angles morts
              </CardDescription>
            </CardHeader>
            <CardContent>
              {result.blocks.openQuestions.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Aucune question ouverte identifiée.
                </p>
              ) : (
                <ul className="space-y-3">
                  {result.blocks.openQuestions.map((q, i) => (
                    <li key={i} className="text-sm">
                      <p className="leading-relaxed">
                        {q.question}
                        {q.refs.length > 0 && (
                          <span className="inline-flex gap-1 ml-2 align-middle">
                            {q.refs.map((r) => (
                              <RefChip key={r} n={r} corpus={result.corpus} />
                            ))}
                          </span>
                        )}
                      </p>
                      {q.why && (
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Pourquoi c&apos;est ouvert : {q.why}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* ─── Corpus réel ─── */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Corpus réel (ancres [n])</CardTitle>
              <CardDescription className="text-xs">
                Sources curées par score déterministe — survolez une ancre pour
                retrouver sa source
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border overflow-hidden max-h-96 overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10 text-xs">n</TableHead>
                      <TableHead className="text-xs">Titre</TableHead>
                      <TableHead className="w-28 text-xs">Année</TableHead>
                      <TableHead className="w-24 text-xs">Citations</TableHead>
                      <TableHead className="w-20 text-xs">Score</TableHead>
                      <TableHead className="w-12 text-xs">OA</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.corpus.map((w, i) => (
                      <TableRow key={w.id || i}>
                        <TableCell className="font-mono text-xs">[{i + 1}]</TableCell>
                        <TableCell className="text-xs">
                          <span className="font-medium">{w.title}</span>
                          <span className="block text-[10px] text-muted-foreground">
                            {w.authors.slice(0, 80) || "auteur inconnu"}
                            {w.venue ? ` — ${w.venue.slice(0, 50)}` : ""}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs">{w.year || "s.d."}</TableCell>
                        <TableCell className="text-xs font-mono">
                          {w.citedByCount}
                        </TableCell>
                        <TableCell className="text-xs font-mono">
                          {w.curationScore.toFixed(2)}
                        </TableCell>
                        <TableCell className="text-xs">
                          {w.openAccessUrl ? (
                            <a
                              href={w.openAccessUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center text-primary hover:underline"
                              aria-label={`Accès ouvert : ${w.title}`}
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <p className="text-[11px] text-muted-foreground mt-3">
                Synthèse produite sur les résumés du corpus — à revérifier sur les
                textes intégraux avant citation dans la revue.
              </p>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
