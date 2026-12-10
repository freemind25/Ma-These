"use client";

import { useState } from "react";
import { Download, FileText, Loader2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { buildReviewProtocolMarkdown } from "@/lib/data/slr/review-protocol-template";

/* ═══════════════════════════════════════════════════
   Valeurs par défaut
   ═══════════════════════════════════════════════════ */

const DEFAULT_SCREENING_PROCESS =
  "Deux évaluateurs indépendants réalisent le criblage en deux phases : d'abord sur les titres et résumés, puis sur les textes intégraux. Les désaccords entre évaluateurs sont résolus par un tiers évaluateur. La concordance inter-évaluateurs est mesurée à chaque phase par l'indice kappa de Cohen.";

const QUALITY_INSTRUMENTS = ["RoB 2", "ROBINS-I", "NOS", "AMSTAR-2", "JBI"] as const;

const PICOS_PLACEHOLDERS: { key: "population" | "intervention" | "comparateur" | "outcome" | "studyDesign"; label: string; placeholder: string }[] = [
  { key: "population", label: "P — Population", placeholder: "Population ou participants" },
  { key: "intervention", label: "I — Intervention", placeholder: "Intervention ou exposition" },
  { key: "comparateur", label: "C — Comparateur", placeholder: "Comparateur (facultatif)" },
  { key: "outcome", label: "O — Résultats", placeholder: "Résultats mesurés" },
  { key: "studyDesign", label: "S — Design des études", placeholder: "Designs d'études admis" },
];

/* ═══════════════════════════════════════════════════
   Composant
   ═══════════════════════════════════════════════════ */

export function ProtocolTemplateTab() {
  // Identité et question
  const [titre, setTitre] = useState("");
  const [auteurs, setAuteurs] = useState("");
  const [question, setQuestion] = useState("");
  const [prosperoId, setProsperoId] = useState("");

  // PICOS (optionnels)
  const [pico, setPico] = useState({
    population: "",
    intervention: "",
    comparateur: "",
    outcome: "",
    studyDesign: "",
  });

  // Critères et stratégie (une ligne = un item)
  const [criteresInclusion, setCriteresInclusion] = useState("");
  const [criteresExclusion, setCriteresExclusion] = useState("");
  const [searchStrategy, setSearchStrategy] = useState("");
  const [screeningProcess, setScreeningProcess] = useState(DEFAULT_SCREENING_PROCESS);

  // Instruments de qualité (références nommées)
  const [instruments, setInstruments] = useState<string[]>([]);

  // Synthèse et déclarations
  const [synthesisPlan, setSynthesisPlan] = useState("");
  const [financement, setFinancement] = useState("");
  const [conflits, setConflits] = useState("");

  const [generated, setGenerated] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const canGenerate = titre.trim().length > 0 && question.trim().length > 0;

  const toggleInstrument = (instrument: string) => {
    setInstruments((prev) =>
      prev.includes(instrument) ? prev.filter((i) => i !== instrument) : [...prev, instrument]
    );
  };

  const handleGenerate = () => {
    if (!canGenerate) return;
    setGenerating(true);
    try {
      const hasPico = Object.values(pico).some((v) => v.trim().length > 0);
      const markdown = buildReviewProtocolMarkdown({
        titre: titre.trim(),
        auteurs: auteurs.trim(),
        question: question.trim(),
        pico: hasPico ? pico : undefined,
        prosperoId: prosperoId.trim() || undefined,
        criteresInclusion: criteresInclusion.split("\n").map((l) => l.trim()).filter(Boolean),
        criteresExclusion: criteresExclusion.split("\n").map((l) => l.trim()).filter(Boolean),
        searchStrategy: searchStrategy.split("\n").map((l) => l.trim()).filter(Boolean),
        screeningProcess,
        qualityInstruments: QUALITY_INSTRUMENTS.filter((i) => instruments.includes(i)),
        dataExtraction: "",
        synthesisPlan,
        financement,
        conflits,
      });
      setGenerated(markdown);
      toast.success("Protocole généré — vérifiez-le avant export");
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!generated) return;
    const slug = titre
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 60);
    const filename = `${slug || "protocole-revue"}-v1.md`;
    const blob = new Blob([generated], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Protocole téléchargé en Markdown");
  };

  return (
    <div className="flex flex-col gap-6">
      {/* ─── Formulaire ─── */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Gabarit de protocole de revue systématique</CardTitle>
              <CardDescription>
                Structure complète dans l&apos;esprit du formulaire PROSPERO — export en Markdown prêt à compléter et à
                enregistrer
              </CardDescription>
            </div>
            <Badge variant="outline" className="text-[10px]">
              11 sections + annexes A–G
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {/* Identification */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-medium" htmlFor="protocol-titre">
                Titre de la revue <span className="text-destructive">*</span>
              </Label>
              <Input
                id="protocol-titre"
                value={titre}
                onChange={(e) => setTitre(e.target.value)}
                placeholder="Titre explicite de la revue systématique"
                className="text-sm"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-medium" htmlFor="protocol-auteurs">
                Auteurs
              </Label>
              <Input
                id="protocol-auteurs"
                value={auteurs}
                onChange={(e) => setAuteurs(e.target.value)}
                placeholder="Nom, Prénom ; Nom, Prénom..."
                className="text-sm"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className="text-xs font-medium" htmlFor="protocol-question">
              Question de recherche <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="protocol-question"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Quelle est l'effet de... sur... chez... comparativement à... ?"
              rows={2}
              className="text-sm"
            />
          </div>

          <Separator />

          {/* PICOS optionnels */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium">Cadre PICOS (optionnel)</Label>
              <span className="text-[10px] text-muted-foreground">Laissez vide pour omettre le tableau PICOS</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {PICOS_PLACEHOLDERS.map((field) => (
                <div key={field.key} className="flex flex-col gap-1.5">
                  <Label className="text-[11px] text-muted-foreground">{field.label}</Label>
                  <Input
                    value={pico[field.key]}
                    onChange={(e) => setPico((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    placeholder={field.placeholder}
                    className="text-sm"
                  />
                </div>
              ))}
              <div className="flex flex-col gap-1.5">
                <Label className="text-[11px] text-muted-foreground">Identifiant PROSPERO (optionnel)</Label>
                <Input
                  value={prosperoId}
                  onChange={(e) => setProsperoId(e.target.value)}
                  placeholder="ex : CRD42024XXXXXX"
                  className="text-sm"
                />
              </div>
            </div>
          </div>

          <Separator />

          {/* Critères et stratégie — une ligne = un item */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-medium" htmlFor="protocol-inclusion">
                Critères d&apos;inclusion <span className="text-[10px] text-muted-foreground">(une ligne = un critère)</span>
              </Label>
              <Textarea
                id="protocol-inclusion"
                value={criteresInclusion}
                onChange={(e) => setCriteresInclusion(e.target.value)}
                placeholder={"Articles à comité de lecture\nPublié entre 2018 et 2024\nLangue : français ou anglais"}
                rows={5}
                className="text-sm"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-medium" htmlFor="protocol-exclusion">
                Critères d&apos;exclusion <span className="text-[10px] text-muted-foreground">(une ligne = un critère)</span>
              </Label>
              <Textarea
                id="protocol-exclusion"
                value={criteresExclusion}
                onChange={(e) => setCriteresExclusion(e.target.value)}
                placeholder={"Éditoriaux et résumés de conférence\nÉtudes hors contexte visé\nPublications sans données empiriques"}
                rows={5}
                className="text-sm"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className="text-xs font-medium" htmlFor="protocol-search">
              Stratégie de recherche <span className="text-[10px] text-muted-foreground">(une ligne = une chaîne / une base)</span>
            </Label>
            <Textarea
              id="protocol-search"
              value={searchStrategy}
              onChange={(e) => setSearchStrategy(e.target.value)}
              placeholder={"PubMed : (\"ia\"[tiab] OR \"machine learning\"[tiab]) AND \"higher education\"[tiab]\nScopus : TITLE-ABS-KEY(\"machine learning\") AND TITLE-ABS-KEY(\"higher education\")"}
              rows={5}
              className="text-sm font-mono text-xs"
            />
            <span className="text-[10px] text-muted-foreground">
              Astuce : générez les chaînes avec l&apos;onglet « Recherche », puis recopiez-les ici, une ligne par base.
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className="text-xs font-medium" htmlFor="protocol-screening">
              Processus de sélection (éditable)
            </Label>
            <Textarea
              id="protocol-screening"
              value={screeningProcess}
              onChange={(e) => setScreeningProcess(e.target.value)}
              rows={4}
              className="text-sm"
            />
          </div>

          <Separator />

          {/* Instruments de qualité */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium">Instruments d&apos;évaluation de la qualité</Label>
              <span className="text-[10px] text-muted-foreground">Références nommées — aucune grille de scoring ici</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {QUALITY_INSTRUMENTS.map((instrument) => (
                <div
                  key={instrument}
                  className="flex items-center gap-2 rounded-md border p-3 hover:bg-muted/50 transition-colors"
                >
                  <Checkbox
                    id={`instrument-${instrument}`}
                    checked={instruments.includes(instrument)}
                    onCheckedChange={() => toggleInstrument(instrument)}
                  />
                  <Label htmlFor={`instrument-${instrument}`} className="text-xs font-medium cursor-pointer">
                    {instrument}
                  </Label>
                </div>
              ))}
            </div>
          </div>

          <Separator />

          {/* Synthèse et déclarations */}
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs font-medium" htmlFor="protocol-synthesis">
              Plan de synthèse
            </Label>
            <Textarea
              id="protocol-synthesis"
              value={synthesisPlan}
              onChange={(e) => setSynthesisPlan(e.target.value)}
              placeholder="Synthèse narrative thématique, ou préparation d'une méta-analyse (effet principal, sous-groupes prévus...)"
              rows={4}
              className="text-sm"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-medium" htmlFor="protocol-financement">
                Financement
              </Label>
              <Textarea
                id="protocol-financement"
                value={financement}
                onChange={(e) => setFinancement(e.target.value)}
                placeholder="Bailleur, numéro de subvention, ou « aucun financement »"
                rows={2}
                className="text-sm"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs font-medium" htmlFor="protocol-conflits">
                Conflits d&apos;intérêts
              </Label>
              <Textarea
                id="protocol-conflits"
                value={conflits}
                onChange={(e) => setConflits(e.target.value)}
                placeholder="Déclaration des conflits d'intérêts des auteurs"
                rows={2}
                className="text-sm"
              />
            </div>
          </div>

          <Separator />

          {/* Génération */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={handleGenerate} disabled={!canGenerate || generating}>
                {generating ? (
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                ) : (
                  <FileText className="h-4 w-4 mr-1.5" />
                )}
                Générer le protocole
              </Button>
              <Button variant="outline" onClick={handleDownload} disabled={!generated}>
                <Download className="h-3.5 w-3.5 mr-1.5" />
                Télécharger (.md)
              </Button>
            </div>
            {!canGenerate && (
              <p className="text-[11px] text-muted-foreground">
                Le titre et la question de recherche sont requis pour générer un protocole complet.
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ─── Aperçu du protocole généré ─── */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Aperçu du protocole</CardTitle>
              <CardDescription>
                Rendu Markdown brut — sections numérotées 1 à 11, annexes A à G, champs « [À compléter] » à remplir
              </CardDescription>
            </div>
            {generated && (
              <Badge variant="secondary" className="text-[10px] shrink-0">
                {generated.split("\n").length} lignes
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {generated ? (
            <pre className="max-h-96 overflow-y-auto rounded-md border bg-muted/50 p-4 text-xs font-mono leading-relaxed whitespace-pre-wrap break-words">
              {generated}
            </pre>
          ) : (
            <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
              <FileText className="h-6 w-6" />
              <span className="text-xs">
                Renseignez au moins le titre et la question de recherche, puis cliquez sur « Générer le protocole ».
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      <p className="text-[11px] text-muted-foreground leading-relaxed">
        Référentiel rédigé à l&apos;origine pour MaThèse, d&apos;après les registres publics EQUATOR
        (https://www.equator-network.org) et les pratiques de recherche reproductible ; structuré d&apos;après les
        patterns de Scientific Agent Skills (Kassis et al., arXiv:2609.00065).
      </p>
    </div>
  );
}
