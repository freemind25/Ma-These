"use client";

import { useMemo, useState } from "react";
import { BookOpen, ExternalLink, Search as SearchIcon } from "lucide-react";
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
  EQUATOR_GUIDELINES,
  STUDY_DESIGNS,
  type EquatorGuideline,
} from "@/lib/data/slr/equator-guidelines";

const ATTRIBUTION =
  "Référentiel rédigé à l'origine pour MaThèse, d'après les registres publics EQUATOR (https://www.equator-network.org) et les pratiques de recherche reproductible ; structuré d'après les patterns de Scientific Agent Skills (Kassis et al., arXiv:2609.00065).";

function designLabel(id: string): string {
  return STUDY_DESIGNS.find((d) => d.id === id)?.label ?? id;
}

function GuidelineCard({ guideline, matchedDesignId }: { guideline: EquatorGuideline; matchedDesignId: string }) {
  const badges = guideline.designs.slice(0, 3);
  const extraCount = guideline.designs.length - badges.length;
  return (
    <Card className="flex flex-col gap-0">
      <CardHeader>
        <div className="flex flex-col gap-1">
          <CardTitle className="text-sm flex items-center gap-2">
            <span className="font-mono">{guideline.acronym}</span>
            <Badge variant="secondary" className="text-[10px]">
              {guideline.year}
            </Badge>
          </CardTitle>
          <CardDescription className="text-xs leading-snug">{guideline.name}</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-xs text-muted-foreground leading-relaxed">{guideline.whenToUse}</p>
        <div className="flex flex-wrap gap-1.5">
          {badges.map((d) => (
            <Badge
              key={d}
              variant={d === matchedDesignId ? "default" : "outline"}
              className="text-[10px]"
            >
              {designLabel(d)}
            </Badge>
          ))}
          {extraCount > 0 && (
            <Badge variant="outline" className="text-[10px] text-muted-foreground">
              +{extraCount} autre(s) design(s)
            </Badge>
          )}
        </div>
        <Button asChild variant="outline" size="sm" className="w-fit text-xs">
          <a href={guideline.url} target="_blank" rel="noreferrer">
            <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
            Fiche officielle
          </a>
        </Button>
      </CardContent>
    </Card>
  );
}

export function EquatorTab() {
  const [selectedDesign, setSelectedDesign] = useState<string>("revue-systematique");
  const [registryQuery, setRegistryQuery] = useState<string>("");

  // Mapping direct design -> lignes directrices (aucun score, aucun classement).
  const recommended = useMemo(
    () => EQUATOR_GUIDELINES.filter((g) => g.designs.includes(selectedDesign)),
    [selectedDesign]
  );

  const registry = useMemo(() => {
    const q = registryQuery.trim().toLowerCase();
    if (!q) return EQUATOR_GUIDELINES;
    return EQUATOR_GUIDELINES.filter(
      (g) => g.acronym.toLowerCase().includes(q) || g.name.toLowerCase().includes(q)
    );
  }, [registryQuery]);

  const selectedDesignLabel = designLabel(selectedDesign);

  return (
    <div className="flex flex-col gap-6">
      {/* ─── Sélecteur de design d'étude ─── */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <div>
              <CardTitle className="text-base">Sélection par design d&apos;étude</CardTitle>
              <CardDescription>
                Chaque design pointe directement vers le(s) référentiel(s) de rapport concerné(s) — sélection directe,
                sans note ni classement
              </CardDescription>
            </div>
            <Select value={selectedDesign} onValueChange={setSelectedDesign}>
              <SelectTrigger className="w-full sm:w-72">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STUDY_DESIGNS.map((design) => (
                  <SelectItem key={design.id} value={design.id}>
                    {design.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Label className="text-xs font-medium">Design sélectionné :</Label>
            <Badge className="text-[10px]">{selectedDesignLabel}</Badge>
            <span className="text-[11px] text-muted-foreground">
              {recommended.length} ligne(s) directrice(s) recommandée(s)
            </span>
          </div>

          {recommended.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {recommended.map((guideline) => (
                <GuidelineCard key={guideline.id} guideline={guideline} matchedDesignId={selectedDesign} />
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground py-4 text-center">
              Aucune ligne directrice ne correspond à ce design dans le registre.
            </p>
          )}

          <Alert className="border-primary/20 bg-primary/5">
            <BookOpen className="h-4 w-4 text-primary" />
            <AlertTitle className="text-sm">Comment choisir</AlertTitle>
            <AlertDescription>
              <p className="text-xs leading-relaxed text-muted-foreground">
                La sélection est un mapping direct entre le design de l&apos;étude et le référentiel de rapport
                correspondant : aucune note, aucun score. Si plusieurs référentiels sont proposés, retenez celui qui
                correspond au dispositif exact de votre étude — par exemple COREQ pour les entretiens et focus groups,
                SRQR pour les autres designs qualitatifs. Le rapport conforme est la responsabilité des auteurs ; les
                listes de contrôle complètes restent à télécharger sur les sites officiels.
              </p>
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {/* ─── Registre complet filtrable ─── */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Registre complet des lignes directrices</CardTitle>
              <CardDescription>{EQUATOR_GUIDELINES.length} référentiels de rapport répertoriés</CardDescription>
            </div>
            <Badge variant="outline" className="text-[10px] shrink-0">
              {registry.length} / {EQUATOR_GUIDELINES.length}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="relative">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={registryQuery}
              onChange={(e) => setRegistryQuery(e.target.value)}
              placeholder="Filtrer par sigle ou intitulé (ex : PRISMA, STROBE)..."
              className="pl-9 text-sm"
              aria-label="Filtrer le registre des lignes directrices"
            />
          </div>
          <Separator />
          <div className="max-h-96 overflow-y-auto rounded-md border">
            {registry.length > 0 ? (
              <div className="divide-y">
                {registry.map((guideline) => (
                  <div
                    key={guideline.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-xs font-semibold font-mono">{guideline.acronym}</span>
                      <span className="text-[11px] text-muted-foreground truncate">{guideline.name}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="secondary" className="text-[10px]">
                        {guideline.year}
                      </Badge>
                      <a
                        href={guideline.url}
                        target="_blank"
                        rel="noreferrer"
                        title={`Ouvrir la fiche de ${guideline.acronym}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
                <BookOpen className="h-6 w-6" />
                <span className="text-xs">Aucune ligne directrice ne correspond à « {registryQuery} »</span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <p className="text-[11px] text-muted-foreground leading-relaxed">{ATTRIBUTION}</p>
    </div>
  );
}
