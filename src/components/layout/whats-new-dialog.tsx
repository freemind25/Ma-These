"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Workflow,
  Layers,
  FlaskConical,
  Newspaper,
  BookOpen,
  ShieldCheck,
  Sparkles,
  Gauge,
} from "lucide-react";
import { APP_VERSION } from "@/lib/version";

interface WhatsNewItem {
  icon: React.ElementType;
  title: string;
  version: string;
  description: string;
  highlights: string[];
}

const WHATS_NEW_ITEMS: WhatsNewItem[] = [
  {
    icon: Gauge,
    title: "Audit Survey (DAS)",
    version: "Nouveau",
    description:
      "La grille DAS-Eval (dépôt ZhikaiXu24/DAS, arXiv 2608.18034) appliquée à votre revue de littérature : 4 familles × 4 critères = 16 critères notés 1–5, évaluation locale déterministe sans appel IA, signaux mesurés et conseils actionnables, rapport exportable.",
    highlights: [
      "BSC · MAR · TSQ · HDQ — sous-totaux 4–20 et Total Avg 1–5",
      "Citations orphelines, distribution, taxonomie, gaps : tout est mesuré",
      "Aucun appel IA ni réseau — mêmes entrées, mêmes sorties",
    ],
  },
  {
    icon: Workflow,
    title: "Paper Orchestra Studio",
    version: "Nouveau",
    description:
      "De vos matériaux bruts (idea.md + experimental_log.md) à un manuscrit de conférence LaTeX prêt à soumettre : pipeline local déterministe de 5 agents, littérature P0/P1, figures SVG + scripts matplotlib, 4 autoraters et bundle Overleaf 1-clic.",
    highlights: [
      "5 venues : CVPR, ICLR, NeurIPS, IEEE TPAMI, ACL",
      "AgentReview 3 relecteurs · Citation F1 · SxS v0/vN",
      "Exports Overleaf (zip), docx, tex, bib, md",
    ],
  },
  {
    icon: Layers,
    title: "Flashcards Scholarcy v2",
    version: "Étendu",
    description:
      "Analyse d'articles et révision active : plan d'étude + 8 signaux de qualité, cartes Q/R avec export Anki, comparateur d'études côte-à-côte, bibliographie 6 styles, imports pptx/tex/html/bib/ris + URL/arXiv et confort de lecture (Sépia, zoom, Dyslexie).",
    highlights: [
      "5 sous-vues : Flashcard, Spotlight, Comparer, Bibliographie, Bibliothèque",
      "Exports Word / Excel / Anki / JSON avec restauration",
      "Import en lot avec suivi de progression",
    ],
  },
  {
    icon: FlaskConical,
    title: "Atelier Scholia",
    version: "Intégré",
    description:
      "Atelier de recherche académique déterministe : recherche fédérée (OpenAlex, arXiv, PubMed) et 13 modes de production reproductibles — lite, review, slides, figure, grant, poster, peer, manuscript, data, gap, design, polish, pdf.",
    highlights: [
      "13 modes déterministes (mêmes entrées, mêmes sorties)",
      "Micro-service dédié, indépendant des fournisseurs IA",
    ],
  },
  {
    icon: Newspaper,
    title: "Veille académique",
    version: "Intégré",
    description:
      "Suivez vos recherches HAL et arXiv : requêtes enregistrées et alertes automatiques sur les nouveaux résultats (vérification toutes les 6 h).",
    highlights: [
      "Alertes automatiques toutes les 6 h",
      "HAL + arXiv fédérés",
    ],
  },
  {
    icon: ShieldCheck,
    title: "Suite de vérification complète",
    version: "Renforcée",
    description:
      "Cinq outils de fiabilisation : vérification méthodologique (référentiel disciplinaire), vérification des citations, génération d'hypothèses avec pré-enregistrement, vérification de cohérence et alignement des preuves.",
    highlights: [
      "Vérification cartographique avec carte OpenStreetMap",
      "Pré-enregistrement des hypothèses de recherche",
    ],
  },
  {
    icon: BookOpen,
    title: "Ressources pédagogiques",
    version: "Nouveau",
    description:
      "Guides, fiches de lecture et infographies pour le parcours doctoral. Leur contenu est digéré dans le knowledge-core et alimente les modes d'écriture IA de l'application.",
    highlights: [
      "Contenu intégré au knowledge-core (socle des modes IA)",
    ],
  },
];

export function WhatsNewDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Nouveautés de Ma Thèse
          </DialogTitle>
          <DialogDescription>
            Les dernières évolutions de la plateforme — version {APP_VERSION}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-2">
          {WHATS_NEW_ITEMS.map((item, idx) => (
            <div key={item.title}>
              {idx > 0 && <Separator className="mb-4" />}
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                  <item.icon className="h-4.5 w-4.5 text-primary" />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold leading-none">
                      {item.title}
                    </p>
                    <Badge
                      variant="secondary"
                      className="text-[10px] shrink-0"
                    >
                      {item.version}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {item.description}
                  </p>
                  <ul className="text-xs text-muted-foreground/80 space-y-0.5">
                    {item.highlights.map((h) => (
                      <li key={h} className="flex items-center gap-1.5">
                        <span className="h-1 w-1 rounded-full bg-primary/60 shrink-0" />
                        {h}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
