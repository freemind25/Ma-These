"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Library,
  Search,
  FileText,
  Download,
  Loader2,
  ExternalLink,
  Quote,
  MessageCircleQuestion,
  Sparkles,
  RefreshCw,
  FileDown,
  BarChart3,
  Layers,
  AlertTriangle,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// ── Accès au service Scholia (mini-service FastAPI, port 3020, via passerelle) ──

const SCHOLIA_PORT = 3020;
const sch = (path: string) =>
  path.includes("?")
    ? `${path}&XTransformPort=${SCHOLIA_PORT}`
    : `${path}?XTransformPort=${SCHOLIA_PORT}`;

/** Auto-guérison : relance le mini-service si la sandbox l'a tué, puis réessaie une fois. */
async function schFetch(path: string, init?: RequestInit): Promise<Response> {
  const attempt = () => fetch(sch(path), init);
  try {
    const res = await attempt();
    if (res.status !== 502 && res.status !== 503 && res.status !== 504) return res;
  } catch {
    /* réseau/service probablement mort → relance ci-dessous */
  }
  try {
    const res = await fetch("/api/scholia-ensure", { cache: "no-store" });
    const data = await res.json();
    if (data.status === "up" || data.status === "restarted") {
      return await attempt();
    }
  } catch {
    /* relance impossible */
  }
  return attempt();
}

// ── Types (miroirs de l'API Scholia) ──

interface FedRecord {
  db: string;
  ext_id: string;
  title: string;
  year: number | null;
  authors: string[];
  venue: string;
  doi: string | null;
  url: string;
  abstract: string;
  citations: number;
  score?: number;
}

interface SearchResponse {
  query: string;
  elapsed_ms: number;
  per_source: Record<string, number>;
  errors: Record<string, string>;
  count: number;
  records: FedRecord[];
}

interface RunStep {
  key: string;
  label: string;
  detail: string;
  duration_ms: number;
  status: string;
}

interface Evidence {
  text: string;
  cites: number[];
  db?: string;
}

interface Theme {
  label: string;
  phrase: string;
  size: number;
  mean_citations: number;
  year_min: number | null;
  year_max: number | null;
  keywords: string[];
  paper_ids: number[];
}

interface Section {
  id?: string;
  kind?: string;
  heading: string;
  lead?: string;
  paragraphs?: string[];
  evidence?: Evidence[];
}

interface ReviewStats {
  n_sources: number;
  n_themes?: number;
  year_min: number | null;
  year_max: number | null;
  total_citations: number;
  databases: Record<string, number>;
  n_retrieved?: number;
  n_with_abstract?: number;
}

interface Review {
  stats: ReviewStats;
  themes?: Theme[];
  sections?: Section[];
  sources?: { n: number; title: string; year: number | null; db?: string; doi?: string }[];
}

interface Report {
  title?: string;
  lead?: string;
  sections?: Section[];
  references?: unknown[];
}

interface DocReview {
  stats: { pages: number; words: number; chunks: number; sections: number; references: number };
  sections?: { heading?: string; evidence?: Evidence[] }[];
}

interface Run {
  id: string;
  kind: "corpus" | "document" | "report";
  query: string;
  mode: string;
  mode_label: string;
  created_at: string;
  elapsed_ms: number;
  parent_id?: string | null;
  steps: RunStep[];
  review?: Review;
  report?: Report;
  doc_review?: DocReview;
  document?: {
    id: string;
    filename: string;
    title?: string | null;
    authors?: string | null;
    pages?: number | null;
    words?: number | null;
  };
  artifacts: string[];
}

interface SchDoc {
  id: string;
  filename: string;
  meta?: {
    title?: string | null;
    authors?: string | null;
    pages?: number | null;
    words?: number | null;
    images?: number | null;
  };
  created_at?: string;
}

interface AskHit {
  text: string;
  page?: number | null;
  score?: number;
}

const CORPUS_MODES = [
  { value: "review", label: "Revue de littérature (40 sources)" },
  { value: "lite", label: "Lite — synthèse courte (12 sources)" },
  { value: "slides", label: "Diapositives (deck PowerPoint)" },
  { value: "figure", label: "Figure scientifique (carte + chronologie)" },
  { value: "manuscript", label: "Manuscrit IMRaD sourcé" },
];

const TEXT_MODES = [
  { value: "gap", label: "Lacune de recherche (verdict)" },
  { value: "design", label: "Design & plan d'analyse" },
  { value: "data", label: "Analyse de données du corpus" },
  { value: "grant", label: "Projet de financement" },
];

const ALL_MODES = [...CORPUS_MODES, ...TEXT_MODES];

const EXPORT_LABELS: Record<string, string> = {
  docx: "Word (.docx)",
  pptx: "PowerPoint (.pptx)",
  bib: "BibTeX (.bib)",
  ris: "RIS (.ris)",
  md: "Markdown (.md)",
  csv: "CSV (.csv)",
  docx_doc: "Word du document (.docx)",
  md_doc: "Markdown du document (.md)",
  proposal: "Projet (.docx)",
  poster: "Poster SVG (.svg)",
  png: "Poster PNG (.png)",
};

const DOWNLOADABLE = Object.keys(EXPORT_LABELS);
const CHARTS = ["years", "databases", "citations"] as const;

// ── Composant principal ──

export function AtelierScholiaPage() {
  return (
    <div className="container max-w-5xl py-6 space-y-6">
      <header className="flex items-start gap-3">
        <div className="rounded-lg bg-primary/10 p-2.5">
          <Library className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Atelier Scholia</h1>
          <p className="text-sm text-muted-foreground">
            Atelier de recherche académique déterministe — recherche fédérée (OpenAlex, arXiv, PubMed),
            revue de littérature sourcée [n], lecture de PDF et exports bureautiques. Aucun LLM :
            tout énoncé est calculé sur le corpus ou cité verbatim.
          </p>
        </div>
      </header>

      <Tabs defaultValue="recherche" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="recherche" className="gap-1.5">
            <Search className="h-4 w-4" /> Recherche
          </TabsTrigger>
          <TabsTrigger value="revue" className="gap-1.5">
            <Sparkles className="h-4 w-4" /> Revue sourcée
          </TabsTrigger>
          <TabsTrigger value="pdf" className="gap-1.5">
            <FileText className="h-4 w-4" /> Espace PDF
          </TabsTrigger>
          <TabsTrigger value="exports" className="gap-1.5">
            <FileDown className="h-4 w-4" /> Exports
          </TabsTrigger>
        </TabsList>

        <TabsContent value="recherche">
          <RecherchePanel />
        </TabsContent>
        <TabsContent value="revue">
          <RevuePanel />
        </TabsContent>
        <TabsContent value="pdf">
          <PdfPanel />
        </TabsContent>
        <TabsContent value="exports">
          <ExportsPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ── Panneau 1 : recherche fédérée ──

function RecherchePanel() {
  const [query, setQuery] = useState("");
  const [sources, setSources] = useState<string[]>(["openalex", "arxiv", "pubmed"]);
  const [limit, setLimit] = useState("15");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SearchResponse | null>(null);

  const toggleSource = (s: string) =>
    setSources((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));

  const runSearch = useCallback(async () => {
    const q = query.trim();
    if (q.length < 2) {
      toast.error("Saisissez au moins 2 caractères.");
      return;
    }
    if (sources.length === 0) {
      toast.error("Sélectionnez au moins une source.");
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch(
        sch(`/api/search?q=${encodeURIComponent(q)}&limit=${limit}&sources=${sources.join(",")}`)
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: SearchResponse = await res.json();
      setResult(data);
      if (data.count === 0) toast.info("Aucun résultat pour cette requête.");
      else toast.success(`${data.count} résultats en ${data.elapsed_ms} ms`);
    } catch (e) {
      toast.error(`Recherche échouée : ${(e as Error).message}. Le service Scholia est-il démarré ?`);
    } finally {
      setLoading(false);
    }
  }, [query, sources, limit]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recherche fédérée</CardTitle>
          <CardDescription>
            Corpus normalisé, déduplicaté et classé (recherche sémantique TF-IDF sur les abstracts).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Input
              placeholder="Ex. urbanisation durable, accessibilité numérique, pédagogie universitaire…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && runSearch()}
            />
            <Select value={limit} onValueChange={setLimit}>
              <SelectTrigger className="w-[90px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["10", "15", "25", "40"].map((v) => (
                  <SelectItem key={v} value={v}>
                    {v}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={runSearch} disabled={loading} className="gap-1.5">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              Chercher
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            {[
              ["openalex", "OpenAlex"],
              ["arxiv", "arXiv"],
              ["pubmed", "PubMed"],
            ].map(([id, label]) => (
              <label key={id} className="flex items-center gap-1.5 cursor-pointer">
                <Checkbox checked={sources.includes(id)} onCheckedChange={() => toggleSource(id)} />
                {label}
              </label>
            ))}
          </div>
        </CardContent>
      </Card>

      {loading && (
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      )}

      {result && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Badge variant="secondary">{result.count} résultats</Badge>
            {Object.entries(result.per_source).map(([k, v]) => (
              <Badge key={k} variant="outline">
                {k} : {v}
              </Badge>
            ))}
            {Object.entries(result.errors).map(([k, v]) => (
              <Badge key={k} variant="destructive" className="max-w-[420px] truncate" title={v}>
                {k} indisponible
              </Badge>
            ))}
          </div>
          <ScrollArea className="max-h-[560px] pr-3">
            <div className="space-y-3">
              {result.records.map((r, i) => (
                <RecordCard key={`${r.ext_id}-${i}`} rec={r} />
              ))}
            </div>
          </ScrollArea>
        </div>
      )}
    </div>
  );
}

function RecordCard({ rec }: { rec: FedRecord }) {
  const [open, setOpen] = useState(false);
  return (
    <Card className="py-0 gap-0">
      <CardContent className="p-4 space-y-1.5">
        <div className="flex items-start justify-between gap-3">
          <p className="font-medium leading-snug">{rec.title || "(sans titre)"}</p>
          <Badge variant="outline" className="shrink-0">{rec.db}</Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          {rec.authors.slice(0, 4).join(", ")}
          {rec.authors.length > 4 ? " et al." : ""}
          {rec.year ? ` · ${rec.year}` : ""}
          {rec.venue ? ` · ${rec.venue}` : ""}
        </p>
        <div className="flex items-center gap-2 text-xs">
          <Badge variant="secondary">{rec.citations} citations</Badge>
          {(rec.doi || rec.url) && (
            <a
              href={rec.doi ? `https://doi.org/${rec.doi}` : rec.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-primary hover:underline"
            >
              <ExternalLink className="h-3 w-3" /> {rec.doi || "lien"}
            </a>
          )}
          {rec.abstract && (
            <button
              onClick={() => setOpen((o) => !o)}
              className="text-muted-foreground hover:text-foreground hover:underline cursor-pointer"
            >
              {open ? "masquer le résumé" : "résumé"}
            </button>
          )}
        </div>
        {open && rec.abstract && (
          <p className="text-sm text-muted-foreground border-l-2 pl-3 mt-2 leading-relaxed">
            {rec.abstract}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// ── Panneau 2 : revue sourcée (runs) ──

function RevuePanel() {
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState("review");
  const [sources, setSources] = useState<string[]>(["openalex", "arxiv", "pubmed"]);
  const [loading, setLoading] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const [refineText, setRefineText] = useState("");
  const [refining, setRefining] = useState(false);

  const toggleSource = (s: string) =>
    setSources((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));

  const launchRun = useCallback(async () => {
    const q = query.trim();
    if (q.length < 3) {
      toast.error("Saisissez une requête d'au moins 3 caractères.");
      return;
    }
    setLoading(true);
    setRun(null);
    try {
      const res = await schFetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q, mode, sources }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: `HTTP ${res.status}` }));
        throw new Error(err.detail || `HTTP ${res.status}`);
      }
      const data: Run = await res.json();
      setRun(data);
      toast.success(`${data.mode_label} — terminé en ${(data.elapsed_ms / 1000).toFixed(1)} s`);
    } catch (e) {
      toast.error(`Exécution échouée : ${(e as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, [query, mode, sources]);

  const renameTheme = useCallback(
    async (index: number, label: string) => {
      if (!run) return;
      try {
        const res = await schFetch(`/api/runs/${run.id}/themes/${index}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ label }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const updated = await schFetch(`/api/runs/${run.id}`).then((r) => r.json());
        setRun(updated);
        toast.success("Axe renommé.");
      } catch (e) {
        toast.error(`Renommage échoué : ${(e as Error).message}`);
      }
    },
    [run]
  );

  const refine = useCallback(async () => {
    if (!run || refineText.trim().length < 2) return;
    setRefining(true);
    try {
      const res = await schFetch(`/api/runs/${run.id}/refine`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instruction: refineText.trim() }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: Run = await res.json();
      setRun(data);
      setRefineText("");
      toast.success("Raffinement terminé.");
    } catch (e) {
      toast.error(`Raffinement échoué : ${(e as Error).message}`);
    } finally {
      setRefining(false);
    }
  }, [run, refineText]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Analyse sourcée du champ</CardTitle>
          <CardDescription>
            Le corpus est recherché, déduplicaté, structuré en axes puis rédigé par gabarits calculés.
            Chaque énoncé porte [n], les preuves verbatim sont citées par section. Peut prendre 30 à 60 s.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Input
              placeholder="Requête de recherche — ex. gouvernance des données territoriales"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && launchRun()}
            />
            <Button onClick={launchRun} disabled={loading} className="gap-1.5 shrink-0">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Générer
            </Button>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <Select value={mode} onValueChange={setMode}>
              <SelectTrigger className="w-[340px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ALL_MODES.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {[
              ["openalex", "OpenAlex"],
              ["arxiv", "arXiv"],
              ["pubmed", "PubMed"],
            ].map(([id, label]) => (
              <label key={id} className="flex items-center gap-1.5 text-sm cursor-pointer">
                <Checkbox checked={sources.includes(id)} onCheckedChange={() => toggleSource(id)} />
                {label}
              </label>
            ))}
          </div>
        </CardContent>
      </Card>

      {loading && (
        <Alert>
          <Clock className="h-4 w-4" />
          <AlertDescription>
            Analyse en cours : recherche fédérée, déduplication, clustering TF-IDF, rédaction par
            gabarits — jusqu&apos;à une minute selon les sources.
          </AlertDescription>
        </Alert>
      )}

      {run && <RunView run={run} onRenameTheme={renameTheme} />}

      {run && !loading && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Raffiner cette analyse</CardTitle>
            <CardDescription>
              Précisez un angle (ex. « pour la période 2020-2024 », « autour des politiques publiques ») :
              un nouveau run ancré sur celui-ci sera produit.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Input
              placeholder="Instruction de raffinement…"
              value={refineText}
              onChange={(e) => setRefineText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && refine()}
            />
            <Button onClick={refine} disabled={refining || refineText.trim().length < 2} className="gap-1.5 shrink-0">
              {refining ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              Raffiner
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function RunView({
  run,
  onRenameTheme,
}: {
  run: Run;
  onRenameTheme: (i: number, label: string) => Promise<void>;
}) {
  const [svgs, setSvgs] = useState<Record<string, string>>({});
  const [renaming, setRenaming] = useState<number | null>(null);
  const [renameVal, setRenameVal] = useState("");

  const review = run.review;
  const report = run.report;
  const docReview = run.doc_review;

  useEffect(() => {
    if (!review) return;
    let cancelled = false;
    const load = async () => {
      const next: Record<string, string> = {};
      for (const which of CHARTS) {
        try {
          const res = await schFetch(`/api/runs/${run.id}/artifacts/chart/${which}.svg`);
          if (res.ok) next[which] = await res.text();
        } catch {
          /* graphique indisponible */
        }
      }
      if (!cancelled) setSvgs(next);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [run.id, review]);

  const downloads = (run.artifacts || []).filter((a) => DOWNLOADABLE.includes(a));

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              {run.mode_label}
            </CardTitle>
            <Badge variant="secondary">
              run {run.id} · {(run.elapsed_ms / 1000).toFixed(1)} s
            </Badge>
          </div>
          <CardDescription>Requête : « {run.query} »</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="space-y-1.5">
            {run.steps.map((s) => (
              <div key={s.key} className="flex items-start gap-2 text-sm">
                <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 text-emerald-600 shrink-0" />
                <span>
                  <span className="font-medium">{s.label}</span>
                  <span className="text-muted-foreground"> — {s.detail}</span>
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {review?.stats && (
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">{review.stats.n_sources} sources analysées</Badge>
          {typeof review.stats.n_retrieved === "number" && (
            <Badge variant="outline">{review.stats.n_retrieved} récupérées</Badge>
          )}
          {review.stats.year_min ? (
            <Badge variant="outline">
              {review.stats.year_min}–{review.stats.year_max}
            </Badge>
          ) : null}
          <Badge variant="outline">{review.stats.total_citations} citations cumulées</Badge>
          {Object.entries(review.stats.databases).map(([k, v]) => (
            <Badge key={k} variant="secondary">
              {k} : {v}
            </Badge>
          ))}
        </div>
      )}

      {review?.themes && review.themes.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Layers className="h-4 w-4" /> Axes thématiques
            </CardTitle>
            <CardDescription>Renommables librement — le libellé sert aux exports.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {review.themes.map((t, i) => (
              <div key={i} className="flex items-start justify-between gap-3 rounded-md border p-3">
                <div className="space-y-1 min-w-0">
                  {renaming === i ? (
                    <div className="flex gap-2">
                      <Input
                        value={renameVal}
                        onChange={(e) => setRenameVal(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && renameVal.trim().length >= 2) {
                            onRenameTheme(i, renameVal.trim());
                            setRenaming(null);
                          }
                        }}
                      />
                      <Button
                        size="sm"
                        onClick={() => {
                          if (renameVal.trim().length >= 2) {
                            onRenameTheme(i, renameVal.trim());
                            setRenaming(null);
                          }
                        }}
                      >
                        OK
                      </Button>
                    </div>
                  ) : (
                    <p className="font-medium">{t.label}</p>
                  )}
                  <p className="text-xs text-muted-foreground">{t.phrase}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="secondary">{t.size} travaux</Badge>
                    <Badge variant="outline">{t.mean_citations} citations moy.</Badge>
                    {t.year_min ? (
                      <Badge variant="outline">
                        {t.year_min}–{t.year_max}
                      </Badge>
                    ) : null}
                  </div>
                </div>
                {renaming !== i && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="shrink-0"
                    onClick={() => {
                      setRenaming(i);
                      setRenameVal(t.label);
                    }}
                  >
                    Renommer
                  </Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {review?.sections && review.sections.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Texte rédigé — énoncés sourcés [n]</CardTitle>
            <CardDescription>
              Chaque extrait verbatim est cité avec sa référence numérotée et sa base de provenance.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {review.sections.map((sec, i) => (
              <div key={sec.id ?? i} className="space-y-2">
                <h3 className="font-semibold">{sec.heading}</h3>
                {sec.lead && <p className="text-sm leading-relaxed">{sec.lead}</p>}
                {(sec.paragraphs ?? []).map((p, j) => (
                  <p key={j} className="text-sm leading-relaxed">
                    {p}
                  </p>
                ))}
                {sec.evidence && sec.evidence.length > 0 && (
                  <div className="space-y-2 border-l-2 pl-3">
                    {sec.evidence.map((ev, j) => (
                      <div key={j} className="text-sm space-y-0.5">
                        <p className="flex items-start gap-1.5 text-muted-foreground italic leading-relaxed">
                          <Quote className="h-3 w-3 mt-1 shrink-0" />
                          <span>« {ev.text} »</span>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          [{ev.cites.join(", ")}] {ev.db ? `· ${ev.db}` : ""}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {report && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{report.title || "Rapport"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {report.lead && <p className="text-sm leading-relaxed">{report.lead}</p>}
            {(report.sections ?? []).map((sec, i) => (
              <div key={i} className="space-y-2">
                <h3 className="font-semibold">{sec.heading}</h3>
                {(sec.paragraphs ?? []).map((p, j) => (
                  <p key={j} className="text-sm leading-relaxed">
                    {p}
                  </p>
                ))}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {docReview && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4" /> Lecture du PDF — {run.document?.filename}
            </CardTitle>
            <CardDescription>
              {docReview.stats.pages} pages · {docReview.stats.words} mots ·{" "}
              {docReview.stats.sections} sections · {docReview.stats.references} références détectées
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {(docReview.sections ?? []).map((sec, i) => (
              <div key={i} className="space-y-1.5">
                {sec.heading && <h3 className="text-sm font-semibold">{sec.heading}</h3>}
                {(sec.evidence ?? []).map((ev, j) => (
                  <p key={j} className="text-sm text-muted-foreground italic border-l-2 pl-3 leading-relaxed">
                    « {ev.text} »
                  </p>
                ))}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {review && Object.keys(svgs).length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart3 className="h-4 w-4" /> Figures du corpus
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            {CHARTS.filter((c) => svgs[c]).map((c) => (
              <div key={c} className="rounded-md border p-3 overflow-x-auto">
                <p className="text-xs font-medium text-muted-foreground mb-2">
                  {c === "years"
                    ? "Chronologie des publications"
                    : c === "databases"
                      ? "Répartition par base"
                      : "Distribution des citations"}
                </p>
                <div className="[&_svg]:max-w-full [&_svg]:h-auto" dangerouslySetInnerHTML={{ __html: svgs[c] }} />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {downloads.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Download className="h-4 w-4" /> Exports de ce run
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {downloads.map((fmt) => (
              <a key={fmt} href={sch(`/api/runs/${run.id}/export/${fmt}`)}>
                <Button variant="outline" size="sm" className="gap-1.5">
                  <FileDown className="h-3.5 w-3.5" />
                  {EXPORT_LABELS[fmt] ?? fmt}
                </Button>
              </a>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ── Panneau 3 : espace PDF ──

function PdfPanel() {
  const [docs, setDocs] = useState<SchDoc[]>([]);
  const [selected, setSelected] = useState<SchDoc | null>(null);
  const [detail, setDetail] = useState<SchDoc | null>(null);
  const [uploading, setUploading] = useState(false);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [hits, setHits] = useState<AskHit[] | null>(null);
  const [note, setNote] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const loadDocs = useCallback(async () => {
    try {
      const res = await schFetch("/api/documents?limit=25");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setDocs(data.documents ?? []);
    } catch (e) {
      toast.error(`Chargement des documents échoué : ${(e as Error).message}`);
    }
  }, []);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  const selectDoc = useCallback(async (doc: SchDoc) => {
    setSelected(doc);
    setHits(null);
    setNote("");
    try {
      const res = await schFetch(`/api/documents/${doc.id}`);
      if (res.ok) setDetail(await res.json());
      else setDetail(doc);
    } catch {
      setDetail(doc);
    }
  }, []);

  const upload = useCallback(
    async (file: File) => {
      setUploading(true);
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await schFetch("/api/documents", { method: "POST", body: fd });
        if (!res.ok) {
          const err = await res.json().catch(() => ({ detail: `HTTP ${res.status}` }));
          throw new Error(err.detail || `HTTP ${res.status}`);
        }
        const doc: SchDoc = await res.json();
        toast.success(`PDF importé : ${doc.filename}`);
        await loadDocs();
        selectDoc(doc);
      } catch (e) {
        toast.error(`Import échoué : ${(e as Error).message}`);
      } finally {
        setUploading(false);
        if (fileRef.current) fileRef.current.value = "";
      }
    },
    [loadDocs, selectDoc]
  );

  const ask = useCallback(async () => {
    if (!selected || question.trim().length < 3) return;
    setAsking(true);
    setHits(null);
    try {
      const res = await schFetch(`/api/documents/${selected.id}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: question.trim() }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setHits(data.hits ?? []);
      setNote(data.note ?? "");
      if ((data.hits ?? []).length === 0) toast.info("Aucun passage pertinent trouvé.");
    } catch (e) {
      toast.error(`Question échouée : ${(e as Error).message}`);
    } finally {
      setAsking(false);
    }
  }, [selected, question]);

  const removeDoc = useCallback(
    async (doc: SchDoc) => {
      try {
        const res = await schFetch(`/api/documents/${doc.id}`, { method: "DELETE" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        if (selected?.id === doc.id) {
          setSelected(null);
          setDetail(null);
          setHits(null);
        }
        toast.success("Document supprimé.");
        loadDocs();
      } catch (e) {
        toast.error(`Suppression échouée : ${(e as Error).message}`);
      }
    },
    [selected, loadDocs]
  );

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Lecture de PDF</CardTitle>
          <CardDescription>
            Importez un article : extraction du texte intégral, détection de la structure, extraits
            verbatim cités par page et questions/réponses par récupération lexicale (TF-IDF).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-3">
            <Input
              ref={fileRef}
              type="file"
              accept=".pdf"
              className="max-w-md"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) upload(f);
              }}
            />
            {uploading && (
              <span className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Import en cours…
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {docs.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Documents importés ({docs.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {docs.map((d) => (
              <div
                key={d.id}
                className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm ${
                  selected?.id === d.id ? "border-primary bg-primary/5" : ""
                }`}
              >
                <button
                  className="min-w-0 flex-1 text-left cursor-pointer hover:underline truncate"
                  onClick={() => selectDoc(d)}
                >
                  {d.meta?.title || d.filename}
                </button>
                <Button size="sm" variant="ghost" onClick={() => removeDoc(d)} className="shrink-0">
                  Supprimer
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {detail && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{detail.meta?.title || detail.filename}</CardTitle>
            <CardDescription>
              {[
                detail.meta?.pages ? `${detail.meta.pages} pages` : null,
                detail.meta?.words ? `${detail.meta.words} mots` : null,
                detail.meta?.images ? `${detail.meta.images} figure(s)` : null,
                detail.meta?.authors,
              ]
                .filter(Boolean)
                .join(" · ") || "Analyse indisponible"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input
                placeholder="Posez une question sur ce document…"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && ask()}
              />
              <Button
                onClick={ask}
                disabled={asking || question.trim().length < 3}
                className="gap-1.5 shrink-0"
              >
                {asking ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <MessageCircleQuestion className="h-4 w-4" />
                )}
                Interroger
              </Button>
            </div>
            {note && <p className="text-xs text-muted-foreground">{note}</p>}
            {hits && hits.length > 0 && (
              <div className="space-y-2">
                {hits.map((h, i) => (
                  <div key={i} className="rounded-md border p-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className="gap-1">
                        {h.page ? `page ${h.page}` : "page ?"}
                      </Badge>
                      {typeof h.score === "number" && (
                        <span className="text-xs text-muted-foreground">
                          score {h.score.toFixed(2)}
                        </span>
                      )}
                    </div>
                    <p className="text-sm leading-relaxed">{h.text}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ── Panneau 4 : exports / historique ──

function ExportsPanel() {
  const [runs, setRuns] = useState<Run[] | null>(null);
  const [loading, setLoading] = useState(true);

  const loadRuns = useCallback(async () => {
    setLoading(true);
    try {
      const res = await schFetch("/api/runs?limit=30");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setRuns(data.runs ?? []);
    } catch (e) {
      toast.error(`Historique indisponible : ${(e as Error).message}. Le service Scholia est-il démarré ?`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRuns();
  }, [loadRuns]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Historique des analyses</CardTitle>
              <CardDescription>
                Chaque run conserve ses artefacts téléchargeables (.docx, .pptx, .bib, .ris, .md, .csv).
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={loadRuns} className="gap-1.5">
              <RefreshCw className="h-3.5 w-3.5" /> Actualiser
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading && (
            <div className="space-y-2">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          )}
          {!loading && runs && runs.length === 0 && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                Aucun run enregistré. Lancez d&apos;abord une analyse dans l&apos;onglet « Revue sourcée ».
              </AlertDescription>
            </Alert>
          )}
          {!loading && runs && runs.length > 0 && (
            <ScrollArea className="max-h-[520px] pr-3">
              <div className="space-y-2.5">
                {runs.map((r) => {
                  const downloads = (r.artifacts || []).filter((a) => DOWNLOADABLE.includes(a));
                  return (
                    <div key={r.id} className="rounded-md border p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-medium truncate max-w-[440px]">« {r.query} »</p>
                        <Badge variant="secondary">{r.mode_label}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        run {r.id} · {new Date(r.created_at).toLocaleString("fr-FR")} ·{" "}
                        {(r.elapsed_ms / 1000).toFixed(1)} s
                      </p>
                      {downloads.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {downloads.map((fmt) => (
                            <a key={fmt} href={sch(`/api/runs/${r.id}/export/${fmt}`)}>
                              <Button variant="outline" size="sm" className="h-7 gap-1 text-xs">
                                <FileDown className="h-3 w-3" />
                                {EXPORT_LABELS[fmt] ?? fmt}
                              </Button>
                            </a>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          Aucun artefact téléchargeable.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
