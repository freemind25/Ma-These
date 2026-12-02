import { create } from "zustand";
import { persist } from "zustand/middleware";

// ═══════════════════════════════════════
// ThesisFrame — Application Store (Zustand)
// ═══════════════════════════════════════

export type ViewId =
  | "dashboard"
  | "editor"
  | "cadrage"
  | "ai-writing"
  | "methodology"
  | "articles"
  | "article-redaction"
  | "references"
  | "thesis-plan"
  | "ai-tools"
  | "academic-db"
  | "journaux-oa"
  | "recherche-plein-texte"
  | "auto-edition"
  | "feuille-route-agile"
  | "deblocage-ecriture"
  | "outils-slr"
  | "analyse-champ-recherche"
  | "apa-composer"
  | "verification-methodo"
  | "boite-doctorale"
  | "routesme"
  | "livres-competences"
  | "onglet-recherche"
  | "grammaire"
  | "export-pdf"
  | "equilibre-chapitres"
  | "diagrammes"
  | "harper"
  | "thesis-rag"
  | "verification-carto"
  | "paper2code"
  | "export-docx"
  | "alignement-preuves"
  | "das-eval"
  | "phrasebook"
  | "theses-en-ligne"
  | "verification-coherence"
  | "explorateur-theses"
  | "traducteur"
  | "bibliotheque"
  | "verification-citations"
  | "generation-hypotheses"
  | "apinex"
  | "experimentations"
  | "veille-academique"
  | "soutenance"
  | "atelier-scholia"
  | "brouillon-chapitre"
  | "ressources"
  | "flashcards"
  | "paper-orchestra";

export type NavCategory =
  | "_pinned"   // toujours visible en haut (dashboard, editor)
  | "redaction"
  | "structure"
  | "recherche"
  | "methodologie"
  | "ia-outils"
  | "export";

export const NAV_CATEGORY_META: Record<string, { label: string; icon: string }> = {
  "_pinned":     { label: "Principal", icon: "LayoutDashboard" },
  "redaction":   { label: "R\u00e9daction", icon: "PenTool" },
  "structure":   { label: "Structure & Planification", icon: "ListTree" },
  "recherche":   { label: "Recherche & Sources", icon: "Search" },
  "methodologie":{ label: "M\u00e9thodologie & V\u00e9rification", icon: "ShieldCheck" },
  "ia-outils":    { label: "IA & Outils", icon: "Sparkles" },
  "export":      { label: "Export", icon: "FileDown" },
};

export interface NavigationItem {
  id: ViewId;
  label: string;
  icon: string;
  description: string;
  badge?: string;
  category?: NavCategory;
}

export const NAVIGATION_ITEMS: NavigationItem[] = [
  {
    id: "dashboard",
    label: "Tableau de bord",
    icon: "LayoutDashboard",
    description: "Vue d'ensemble de votre thèse",
    category: "_pinned",
  },
  {
    id: "editor",
    label: "Éditeur de thèse",
    icon: "FileText",
    description: "Rédigez et structurez vos chapitres",
    category: "_pinned",
  },
  {
    id: "ai-writing",
    label: "Assistant IA",
    icon: "Sparkles",
    description: "Modes d'écriture assistée par IA",
    badge: "IA",
    category: "redaction",
  },
  {
    id: "brouillon-chapitre",
    label: "Brouillon de chapitre",
    icon: "PenTool",
    description: "Générez un brouillon structuré d'un chapitre entier, ancré dans vos références",
    badge: "IA",
    category: "redaction",
  },
  {
    id: "thesis-rag",
    label: "Mon IA de thèse",
    icon: "Brain",
    description: "Interrogez votre thèse avec l'IA contextuelle",
    badge: "RAG",
    category: "redaction",
  },
  {
    id: "harper",
    label: "Harper",
    icon: "Type",
    description: "Résumeur, paraphraseur et extracteur IA",
    badge: "IA",
    category: "redaction",
  },
  {
    id: "grammaire",
    label: "Grammaire",
    icon: "SpellCheck",
    description: "Correcteur grammatical IA pour l'écriture académique",
    badge: "IA",
    category: "redaction",
  },
  {
    id: "phrasebook",
    label: "Phrasier Académique",
    icon: "BookOpenText",
    description: "Phrases prêtes à l'emploi pour chaque section de votre thèse",
    category: "redaction",
  },
  {
    id: "deblocage-ecriture",
    label: "Déblocage écriture",
    icon: "Unlock",
    description: "Exercices, Pomodoro et stratégies anti-blocage",
    category: "redaction",
  },
  {
    id: "auto-edition",
    label: "Auto-édition 8C",
    icon: "ClipboardCheck",
    description: "Auto-évaluation : 8 critères de qualité",
    badge: "IA",
    category: "redaction",
  },
  {
    id: "cadrage",
    label: "Cadrage de thèse",
    icon: "ClipboardList",
    description: "Cadrage préalable du projet de recherche",
    category: "structure",
  },
  {
    id: "thesis-plan",
    label: "Plan de thèse",
    icon: "ListTree",
    description: "Structure et template LaTeX",
    category: "structure",
  },
  {
    id: "feuille-route-agile",
    label: "Feuille de Route Agile",
    icon: "Route",
    description: "Kanban, sprints et suivi de progression",
    category: "structure",
  },
  {
    id: "boite-doctorale",
    label: "Boîte doctorale",
    icon: "Briefcase",
    description: "Checklist, calendrier, documents et suivi doctoral",
    category: "structure",
  },
  {
    id: "ressources",
    label: "Ressources pédagogiques",
    icon: "GraduationCap",
    description: "Guides et infographies doctorales — savoir digéré dans le noyau IA",
    category: "structure",
  },
  {
    id: "equilibre-chapitres",
    label: "Équilibre chapitres",
    icon: "Scale",
    description: "Analysez la répartition de vos chapitres et équilibrez votre thèse",
    badge: "IA",
    category: "structure",
  },
  {
    id: "references",
    label: "Références",
    icon: "BookOpen",
    description: "Gestion bibliographique et export BibTeX",
    category: "recherche",
  },
  {
    id: "articles",
    label: "Articles scientifiques",
    icon: "Newspaper",
    description: "Rédaction et publication d'articles",
    category: "recherche",
  },
  {
    id: "article-redaction",
    label: "Brouillon d'article",
    icon: "FileText",
    description: "Transformer la thèse ou un mémoire importé en brouillon d'article scientifique",
    badge: "IA",
    category: "recherche",
  },
  {
    id: "academic-db",
    label: "Bases de données",
    icon: "Globe",
    description: "Ressources académiques en ligne",
    category: "recherche",
  },
  {
    id: "journaux-oa",
    label: "Journaux OA",
    icon: "Library",
    description: "Catalogue OpenAlex + DOAJ, suggestions de publication Jane (PubMed)",
    badge: "OA",
    category: "recherche",
  },
  {
    id: "recherche-plein-texte",
    label: "Recherche plein texte",
    icon: "Search",
    description: "Recherche full-texte dans vos chapitres",
    category: "recherche",
  },
  {
    id: "theses-en-ligne",
    label: "Thèses en ligne",
    icon: "GraduationCap",
    description: "Explorez les thèses de doctorat via HAL et d'autres sources",
    category: "recherche",
  },
  {
    id: "explorateur-theses",
    label: "Explorateur Thèses",
    icon: "Binoculars",
    description: "Recherchez dans les thèses françaises via l'API officielle theses.fr",
    badge: "API",
    category: "recherche",
  },
  {
    id: "veille-academique",
    label: "Veille académique",
    icon: "Binoculars",
    description: "Suivez vos recherches HAL et arXiv, soyez alerté des nouveaux résultats",
    category: "recherche",
  },
  {
    id: "atelier-scholia",
    label: "Atelier Scholia",
    icon: "Library",
    description: "Atelier déterministe : recherche fédérée (OpenAlex, arXiv, PubMed), revue sourcée [n], lecture de PDF et exports",
    badge: "Déterministe",
    category: "recherche",
  },
  {
    id: "flashcards",
    label: "Flashcards Scholarcy",
    icon: "Highlighter",
    description: "Fiches de synthèse scientifique : Robo-Highlighter, analyse comparative, qualité /100 et matrice de littérature",
    badge: "Déterministe",
    category: "recherche",
  },
  {
    id: "paper-orchestra",
    label: "Paper Orchestra",
    icon: "Workflow",
    description: "Studio multi-agents : idea.md + journal expérimental → manuscrit de conférence LaTeX (CVPR/ICLR/NeurIPS/IEEE/ACL), littérature S2/arXiv P0-P1, figures SVG, AgentReview et exports Overleaf",
    badge: "Multi-Agents",
    category: "redaction",
  },
  {
    id: "onglet-recherche",
    label: "Onglet Recherche",
    icon: "PanelLeftOpen",
    description: "Navigation par onglets pour organiser vos recherches",
    category: "recherche",
  },
  {
    id: "methodology",
    label: "Méthodologie",
    icon: "FlaskConical",
    description: "Guides et outils méthodologiques",
    category: "methodologie",
  },
  {
    id: "analyse-champ-recherche",
    label: "Analyse du champ",
    icon: "Compass",
    description: "Cartographie IA du champ de recherche et positionnement",
    badge: "IA",
    category: "methodologie",
  },
  {
    id: "outils-slr",
    label: "Outils SLR",
    icon: "GitBranch",
    description: "Revue systématique : PRISMA, criblage, extraction",
    category: "methodologie",
  },
  {
    id: "verification-methodo",
    label: "Vérification méthodologique",
    icon: "ShieldCheck",
    description: "Audit et cohérence méthodologique",
    badge: "IA",
    category: "methodologie",
  },
  {
    id: "verification-carto",
    label: "Vérification cartographique",
    icon: "MapPin",
    description: "Complétude cartographique et questionneur socratique IA",
    badge: "IA",
    category: "methodologie",
  },
  {
    id: "verification-citations",
    label: "Vérification Citations",
    icon: "ShieldCheck",
    description: "Vérifiez vos références contre 9 registres académiques (dont BnF, Zenodo, Europe PMC) + recalcul des statistiques",
    badge: "API",
    category: "methodologie",
  },
  {
    id: "generation-hypotheses",
    label: "Génération Hypothèses",
    icon: "Lightbulb",
    description: "Formulez des hypothèses testables et pré-enregistrez votre recherche",
    badge: "IA",
    category: "methodologie",
  },
  {
    id: "verification-coherence",
    label: "Vérification Cohérence",
    icon: "Stamp",
    description: "Vérifiez la cohérence interne de votre thèse comme un sceau de vérité",
    badge: "IA",
    category: "methodologie",
  },
  {
    id: "alignement-preuves",
    label: "Alignement Preuves",
    icon: "GitCompareArrows",
    description: "Vérifiez la cohérence citations/références par chapitre",
    badge: "IA",
    category: "methodologie",
  },
  {
    id: "das-eval",
    label: "Audit Survey (DAS)",
    icon: "Gauge",
    description: "Grille DAS-Eval : 16 critères sur 4 familles pour auditer votre revue de littérature",
    badge: "Déterministe",
    category: "methodologie",
  },
  {
    id: "ai-tools",
    label: "Outils IA",
    icon: "Wrench",
    description: "Notebook, consensus, visualisation",
    badge: "IA",
    category: "ia-outils",
  },
  {
    id: "apinex",
    label: "APInex Playground",
    icon: "Zap",
    description: "Chat multi-modèles (OpenAI, Claude, Gemini…) + recherche web via APInex",
    badge: "API",
    category: "ia-outils",
  },
  {
    id: "experimentations",
    label: "Expérimentations",
    icon: "FlaskConical",
    description: "Journal d'expérimentations : hypothèses, runs, preuves et verdicts",
    category: "methodologie",
  },
  {
    id: "soutenance",
    label: "Soutenance",
    icon: "ClipboardCheck",
    description: "Préparation de la soutenance : slides, discours, questions du jury",
    badge: "IA",
    category: "methodologie",
  },
  {
    id: "routesme",
    label: "RoutesMe",
    icon: "GitCompareArrows",
    description: "Comparaison multi-modèles IA",
    badge: "IA",
    category: "ia-outils",
  },
  {
    id: "paper2code",
    label: "Article → Code",
    icon: "FileCode2",
    description: "Transformez un article scientifique en code Python reproductible",
    badge: "IA",
    category: "ia-outils",
  },
  {
    id: "diagrammes",
    label: "Diagrammes",
    icon: "GitFork",
    description: "Diagrammes visuels : organigramme, chronologie, flux",
    category: "ia-outils",
  },
  {
    id: "apa-composer",
    label: "APA Composer",
    icon: "FileCheck",
    description: "Mise en forme APA 7e édition et 10 000+ styles CSL (DOI, PMID, arXiv)",
    category: "ia-outils",
  },
  {
    id: "livres-competences",
    label: "Livres-compétences",
    icon: "BookOpen",
    description: "Suivi et développement des compétences doctorales",
    category: "ia-outils",
  },
  {
    id: "export-pdf",
    label: "Export PDF",
    icon: "FileDown",
    description: "Exportez votre thèse en PDF avec mise en forme",
    category: "export",
  },
  {
    id: "traducteur",
    label: "Traducteur",
    icon: "Languages",
    description: "Traduction automatique open source (LibreTranslate)",
    category: "ia-outils",
  },
  {
    id: "bibliotheque",
    label: "Bibliothèque",
    icon: "Library",
    description: "Recherche de livres sur 7 sources gratuites",
    category: "recherche",
  },
  {
    id: "export-docx",
    label: "Export DOCX",
    icon: "FileDown",
    description: "Document Word formaté avec styles APA et table des matières",
    category: "export",
  },
];

interface AppState {
  // Navigation
  currentView: ViewId;
  sidebarOpen: boolean;
  setCurrentView: (view: ViewId) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;

  // Theme
  theme: "light" | "dark" | "system";

  // Editor state (lightweight, full state in DB)
  activeThesisId: string | null;
  activeChapterId: string | null;
  setActiveThesisId: (id: string | null) => void;
  setActiveChapterId: (id: string | null) => void;

  // AI Provider
  aiProvider: string;
  setAiProvider: (provider: string) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      currentView: "dashboard",
      sidebarOpen: true,
      setCurrentView: (view) => set({ currentView: view }),
      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),

      theme: "system",

      activeThesisId: null,
      activeChapterId: null,
      setActiveThesisId: (id) => set({ activeThesisId: id }),
      setActiveChapterId: (id) => set({ activeChapterId: id }),

      aiProvider: "zai",
      setAiProvider: (provider) => set({ aiProvider: provider }),
    }),
    {
      name: "thesisframe-app-store",
      partialize: (state) => ({
        theme: state.theme,
        aiProvider: state.aiProvider,
        sidebarOpen: state.sidebarOpen,
        activeThesisId: state.activeThesisId,
        activeChapterId: state.activeChapterId,
      }),
    }
  )
);
