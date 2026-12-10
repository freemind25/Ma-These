"use client";

import { useMemo, useState } from "react";
import {
  Search,
  Copy,
  Plus,
  Trash2,
  Download,
  ExternalLink,
  ClipboardList,
  Lightbulb,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import {
  SEARCH_DATABASES,
  SEARCH_LOG_FIELDS,
  PICOS_TO_QUERY_TIPS,
} from "@/lib/data/slr/database-search-syntaxes";

/* ═══════════════════════════════════════════════════
   Types et helpers
   ═══════════════════════════════════════════════════ */

interface SearchLogEntry {
  id: string;
  date: string;
  database: string;
  queryLine: string;
  fieldsSearched: string;
  filters: string;
  resultsCount: number | null;
  notes: string;
}

const CONCEPT_FIELDS = [
  { id: "c1", label: "Concept 1 (Population)", placeholder: "Population — synonymes séparés par « ; »" },
  { id: "c2", label: "Concept 2 (Exposition / Intervention)", placeholder: "Intervention ou exposition — synonymes séparés par « ; »" },
  { id: "c3", label: "Concept 3 (Comparateur)", placeholder: "Comparateur — synonymes séparés par « ; »" },
  { id: "c4", label: "Concept 4 (Résultats)", placeholder: "Résultats attendus — synonymes séparés par « ; »" },
];

/** Échappement CSV propre : guillemets doublés, retours ligne neutralisés, champ entre guillemets. */
function csvEscape(value: string): string {
  const normalized = value.replace(/\r?\n/g, " ");
  return `"${normalized.replace(/"/g, '""')}"`;
}

/** Échappement Markdown : neutralise les barres verticales dans les cellules de tableau. */
function mdEscape(value: string): string {
  return value.replace(/\r?\n/g, " ").replace(/\|/g, "\\|");
}

function downloadFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function buildLogCsv(entries: SearchLogEntry[]): string {
  const header = SEARCH_LOG_FIELDS.map((f) => csvEscape(f.label)).join(",");
  const rows = entries.map((entry) =>
    [
      csvEscape(entry.date),
      csvEscape(entry.database),
      csvEscape(entry.queryLine),
      csvEscape(entry.fieldsSearched),
      csvEscape(entry.filters),
      csvEscape(entry.resultsCount === null ? "" : String(entry.resultsCount)),
      csvEscape(entry.notes),
    ].join(",")
  );
  return `\uFEFF${header}\n${rows.join("\n")}`;
}

function buildLogMarkdown(entries: SearchLogEntry[]): string {
  const exportedAt = new Date().toLocaleString("fr-FR");
  const lines: string[] = [];
  lines.push(`# Journal d'audit de recherche`);
  lines.push("");
  lines.push(`_Exporté le ${exportedAt} — traçabilité de reproductibilité des recherches documentaires (extension PRISMA-S)._`);
  lines.push("");
  lines.push(`| ${SEARCH_LOG_FIELDS.map((f) => f.label).join(" | ")} |`);
  lines.push(`| ${SEARCH_LOG_FIELDS.map(() => "---").join(" | ")} |`);
  for (const entry of entries) {
    lines.push(
      `| ${mdEscape(entry.date)} | ${mdEscape(entry.database)} | ${mdEscape(entry.queryLine)} | ${mdEscape(
        entry.fieldsSearched
      )} | ${mdEscape(entry.filters)} | ${mdEscape(entry.resultsCount === null ? "" : String(entry.resultsCount))} | ${mdEscape(
        entry.notes
      )} |`
    );
  }
  lines.push("");
  return lines.join("\n");
}

/* ═══════════════════════════════════════════════════
   Composant
   ═══════════════════════════════════════════════════ */

export function SearchStrategyTab() {
  const [selectedDbId, setSelectedDbId] = useState<string>("pubmed");
  const [concepts, setConcepts] = useState<string[]>(["", "", "", ""]);
  const [filtersInput, setFiltersInput] = useState<string>("");
  const [log, setLog] = useState<SearchLogEntry[]>([]);

  const selectedDb = useMemo(
    () => SEARCH_DATABASES.find((d) => d.id === selectedDbId) ?? SEARCH_DATABASES[0],
    [selectedDbId]
  );

  // Chaîne booléenne : synonymes en OR entre parenthèses, concepts en AND.
  const queryLine = useMemo(() => {
    const parts = concepts
      .map((concept) =>
        concept
          .split(";")
          .map((s) => s.trim())
          .filter(Boolean)
          .map((s) => `"${s}"`)
      )
      .filter((synonyms) => synonyms.length > 0)
      .map((synonyms) => `(${synonyms.join(" OR ")})`);
    return parts.join(" AND ");
  }, [concepts]);

  const updateConcept = (index: number, value: string) => {
    setConcepts((prev) => prev.map((c, i) => (i === index ? value : c)));
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copié dans le presse-papiers`);
  };

  const addToLog = () => {
    if (!queryLine) return;
    const entry: SearchLogEntry = {
      id: `log-${Date.now()}`,
      date: new Date().toLocaleString("fr-FR"),
      database: selectedDb.name,
      queryLine,
      fieldsSearched: selectedDb.fieldTags.map((f) => f.tag).slice(0, 3).join(", "),
      filters: filtersInput.trim(),
      resultsCount: null,
      notes: "",
    };
    setLog((prev) => [entry, ...prev]);
    toast.success("Recherche consignée dans le journal d'audit");
  };

  const removeLogEntry = (id: string) => {
    setLog((prev) => prev.filter((e) => e.id !== id));
    toast.success("Ligne supprimée du journal");
  };

  const updateLogEntry = (id: string, patch: Partial<Pick<SearchLogEntry, "resultsCount" | "notes" | "filters">>) => {
    setLog((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  };

  const exportCsv = () => {
    if (log.length === 0) {
      toast.info("Le journal est vide : rien à exporter");
      return;
    }
    downloadFile(buildLogCsv(log), "journal-audit-recherche.csv", "text/csv;charset=utf-8");
    toast.success("Journal exporté en CSV");
  };

  const exportMarkdown = () => {
    if (log.length === 0) {
      toast.info("Le journal est vide : rien à exporter");
      return;
    }
    downloadFile(buildLogMarkdown(log), "journal-audit-recherche.md", "text/markdown;charset=utf-8");
    toast.success("Journal exporté en Markdown");
  };

  return (
    <div className="flex flex-col gap-6">
      {/* ─── Référence de syntaxe par base ─── */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <div>
              <CardTitle className="text-base">Référence de syntaxe par base de données</CardTitle>
              <CardDescription>
                Opérateurs, jokers, champs et filtres propres à chaque base — complète la stratégie définie dans
                l&apos;onglet Protocole
              </CardDescription>
            </div>
            <Select value={selectedDbId} onValueChange={setSelectedDbId}>
              <SelectTrigger className="w-full sm:w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SEARCH_DATABASES.map((db) => (
                  <SelectItem key={db.id} value={db.id}>
                    {db.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">{selectedDb.name}</span>
              <a
                href={selectedDb.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-muted-foreground underline-offset-2 hover:underline"
              >
                <ExternalLink className="h-3 w-3" />
                Accéder à la base
              </a>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">{selectedDb.scope}</p>
          </div>

          <Separator />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex flex-col gap-2">
              <Label className="text-xs font-medium">Opérateurs booléens</Label>
              <div className="flex flex-wrap gap-1.5">
                {selectedDb.booleanOperators.map((op) => (
                  <Badge key={op} variant="secondary" className="text-[10px] font-mono">
                    {op}
                  </Badge>
                ))}
              </div>
              <Label className="text-xs font-medium mt-1">Jokers / troncature</Label>
              <p className="text-xs text-muted-foreground leading-relaxed">{selectedDb.wildcards}</p>
              {selectedDb.proximity && (
                <>
                  <Label className="text-xs font-medium mt-1">Proximité</Label>
                  <p className="text-xs text-muted-foreground leading-relaxed">{selectedDb.proximity}</p>
                </>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label className="text-xs font-medium">Tags de champs</Label>
              <div className="flex flex-col gap-1.5 rounded-md border bg-muted/30 p-3 max-h-56 overflow-y-auto">
                {selectedDb.fieldTags.map((tag) => (
                  <div key={tag.tag} className="flex flex-col gap-0.5">
                    <span className="text-[11px] font-mono font-medium">{tag.tag}</span>
                    <span className="text-[10px] text-muted-foreground">{tag.meaning}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label className="text-xs font-medium">Filtres d&apos;interface</Label>
              <div className="flex flex-col gap-1 rounded-md border bg-muted/30 p-3">
                {selectedDb.filters.map((filter) => (
                  <div key={filter} className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
                    <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-muted-foreground/50" />
                    <span>{filter}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label className="text-xs font-medium">Exemple de requête (copiable)</Label>
            <div className="flex items-start gap-2">
              <pre className="flex-1 rounded-md border bg-muted/50 p-3 text-[11px] font-mono leading-relaxed whitespace-pre-wrap break-all">
                {selectedDb.exampleQuery}
              </pre>
              <Button
                size="sm"
                variant="outline"
                className="shrink-0"
                onClick={() => copyToClipboard(selectedDb.exampleQuery, "Exemple de requête")}
              >
                <Copy className="h-3.5 w-3.5 mr-1" />
                Copier
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className="text-xs font-medium">Conseils propres à la base</Label>
            <div className="flex flex-col gap-1">
              {selectedDb.tips.map((tip, i) => (
                <div key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                  <span className="text-primary font-semibold shrink-0">{i + 1}.</span>
                  <span className="leading-relaxed">{tip}</span>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ─── Générateur de chaîne booléenne ─── */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Générateur de chaîne booléenne</CardTitle>
              <CardDescription>
                Un concept par champ ; les synonymes d&apos;un même concept sont reliés par OR, les concepts par AND
              </CardDescription>
            </div>
            <Badge variant="outline" className="text-[10px]">
              {SEARCH_DATABASES.length} bases référencées
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {CONCEPT_FIELDS.map((field, index) => (
              <div key={field.id} className="flex flex-col gap-1.5">
                <Label className="text-xs font-medium">{field.label}</Label>
                <Input
                  value={concepts[index]}
                  onChange={(e) => updateConcept(index, e.target.value)}
                  placeholder={field.placeholder}
                  className="text-sm"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2">
            <Label className="text-xs font-medium">Chaîne générée (à adapter à la syntaxe de la base)</Label>
            <div className="flex items-start gap-2">
              <pre className="flex-1 rounded-md border border-primary/20 bg-primary/5 p-3 text-xs font-mono leading-relaxed whitespace-pre-wrap break-all">
                {queryLine || "Saisissez au moins un concept pour générer la chaîne booléenne."}
              </pre>
              <Button size="sm" disabled={!queryLine} onClick={() => copyToClipboard(queryLine, "Chaîne de recherche")}>
                <Copy className="h-3.5 w-3.5 mr-1" />
                Copier la chaîne
              </Button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex flex-col gap-1.5 flex-1">
              <Label className="text-xs font-medium">Filtres appliqués (dates, langues, types de publications)</Label>
              <Input
                value={filtersInput}
                onChange={(e) => setFiltersInput(e.target.value)}
                placeholder="ex : 2018–2024 ; français / anglais ; revues à comité de lecture"
                className="text-sm"
              />
            </div>
            <Button size="sm" disabled={!queryLine} onClick={addToLog}>
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              Ajouter au journal
            </Button>
          </div>

          <Alert className="border-primary/20 bg-primary/5">
            <Lightbulb className="h-4 w-4 text-primary" />
            <AlertTitle className="text-sm">Conversion PICOS → chaîne de recherche</AlertTitle>
            <AlertDescription>
              <div className="flex flex-col gap-1 mt-1">
                {PICOS_TO_QUERY_TIPS.map((tip, i) => (
                  <p key={i} className="text-xs leading-relaxed text-muted-foreground">
                    • {tip}
                  </p>
                ))}
              </div>
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {/* ─── Journal d'audit de recherche ─── */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Journal d&apos;audit de recherche</CardTitle>
              <CardDescription>
                Traçabilité de reproductibilité : chaque exécution de chaîne est horodatée et exportable (PRISMA-S)
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={exportMarkdown}>
                <Download className="h-3.5 w-3.5 mr-1.5" />
                Exporter le journal (.md)
              </Button>
              <Button size="sm" variant="outline" onClick={exportCsv}>
                <Download className="h-3.5 w-3.5 mr-1.5" />
                Exporter (.csv)
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="max-h-96 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs w-36 shrink-0">Date</TableHead>
                  <TableHead className="text-xs w-28">Base</TableHead>
                  <TableHead className="text-xs min-w-[260px]">Chaîne exécutée</TableHead>
                  <TableHead className="text-xs w-36">Champs</TableHead>
                  <TableHead className="text-xs min-w-[140px]">Filtres</TableHead>
                  <TableHead className="text-xs w-28">Nb résultats</TableHead>
                  <TableHead className="text-xs min-w-[160px]">Notes</TableHead>
                  <TableHead className="text-xs w-12" aria-label="Actions" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {log.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="text-[11px] text-muted-foreground">{entry.date}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-[10px]">
                        {entry.database}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-[11px] font-mono leading-relaxed break-all">{entry.queryLine}</TableCell>
                    <TableCell className="text-[11px] text-muted-foreground">{entry.fieldsSearched}</TableCell>
                    <TableCell>
                      <Input
                        value={entry.filters}
                        onChange={(e) => updateLogEntry(entry.id, { filters: e.target.value })}
                        placeholder="Filtres..."
                        className="text-[11px] h-7"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min={0}
                        value={entry.resultsCount ?? ""}
                        onChange={(e) =>
                          updateLogEntry(entry.id, {
                            resultsCount: e.target.value === "" ? null : parseInt(e.target.value, 10),
                          })
                        }
                        placeholder="—"
                        className="text-[11px] h-7"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        value={entry.notes}
                        onChange={(e) => updateLogEntry(entry.id, { notes: e.target.value })}
                        placeholder="Note d'audit..."
                        className="text-[11px] h-7"
                      />
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                        title="Supprimer cette ligne"
                        onClick={() => removeLogEntry(entry.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {log.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-10">
                      <div className="flex flex-col items-center gap-2 text-muted-foreground">
                        <ClipboardList className="h-6 w-6" />
                        <span className="text-xs">Aucune recherche consignée — générez une chaîne puis « Ajouter au journal »</span>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
        <Search className="h-3 w-3" />
        <span>
          Référentiel rédigé à l&apos;origine pour MaThèse, d&apos;après les registres publics EQUATOR
          (https://www.equator-network.org) et les pratiques de recherche reproductible ; structuré d&apos;après les
          patterns de Scientific Agent Skills (Kassis et al., arXiv:2609.00065).
        </span>
      </div>
    </div>
  );
}
