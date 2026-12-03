"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Search,
  Sparkles,
  Brain,
  FileText,
  LayoutDashboard,
  BookOpen,
  FlaskConical,
  Newspaper,
  Globe,
  Library,
  Wrench,
  Route,
  Unlock,
  GitBranch,
  Compass,
  FileCheck,
  ShieldCheck,
  Briefcase,
  GitCompareArrows,
  Type,
  SpellCheck,
  FileDown,
  Scale,
  GitFork,
  ListTree,
  SearchIcon,
  ClipboardCheck,
  PenTool,
  PanelLeftOpen,
  Bot,
  ArrowRight,
  Lightbulb,
  GraduationCap,
  KeyRound,
  Workflow,
  Layers,
  Languages,
  FileCode2,
  Beaker,
  BookMarked,
  Gauge,
} from "lucide-react";
import { useState, useMemo } from "react";
import { APP_VERSION } from "@/lib/version";

// ═══════════════════════════════════════
// Data: Guide sections organised by category
// ═══════════════════════════════════════

interface GuideSection {
  id: string;
  title: string;
  icon: React.ElementType;
  keywords: string[];
  content: React.ReactNode;
}

interface GuideCategory {
  id: string;
  label: string;
  emoji: string;
  sections: GuideSection[];
}

const GUIDE_CATEGORIES: GuideCategory[] = [
  // ─── DÉMARRAGE ───
  {
    id: "demarrage",
    label: "Démarrage rapide",
    emoji: "🚀",
    sections: [
      {
        id: "intro",
        title: "Bienvenue dans Ma Thèse",
        icon: GraduationCap,
        keywords: [
          "theframe",
          "introduction",
          "demarrage",
          "debut",
          "premier pas",
          "commencer",
          "bienvenue",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              <strong>Ma Thèse</strong> est votre environnement de travail doctoral
              tout-en-un. Il regroupe tous les outils nécessaires pour mener votre
              thèse de A à Z : rédaction, recherche bibliographique, méthodologie,
              IA, export, et 27 fournisseurs IA en 6 catégories.
            </p>
            <div className="rounded-lg border bg-muted/50 p-3 space-y-2">
              <p className="text-sm font-medium flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-amber-500" />
                Pour commencer en 4 étapes
              </p>
              <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
                <li>Créez une thèse depuis le Tableau de bord</li>
                <li>Structurez votre plan dans « Plan de thèse »</li>
                <li>Configurez votre fournisseur IA (⚙️ → Fournisseur IA)</li>
                <li>Utilisez l&apos;Assistant IA pour rédiger vos chapitres</li>
              </ol>
            </div>
          </div>
        ),
      },
      {
        id: "config-ia",
        title: "Configuration du fournisseur IA",
        icon: Bot,
        keywords: [
          "ia",
          "ai",
          "fournisseur",
          "config",
          "api",
          "cle",
          "openai",
          "mistral",
          "anthropic",
          "routesme",
          "zai",
          "provider",
          "modele",
          "configuration",
          "parametres",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Ma Thèse fonctionne avec <strong>27 fournisseurs IA</strong> organisés en 6 catégories.
              Pour activer les fonctions IA (rédaction, RAG, Article → Code…),
              vous devez sélectionner un fournisseur dans ⚙️ → Fournisseur IA.
            </p>
            <div className="space-y-2">
              <p className="text-sm font-medium">Étapes rapides :</p>
              <ol className="text-sm text-muted-foreground space-y-1.5 list-decimal list-inside">
                <li>
                  Cliquez sur <strong>⚙️ Paramètres</strong> (icône engren)
                  → <strong>Fournisseur IA</strong>
                </li>
                <li>Choisissez un fournisseur dans la liste (organisé par catégorie)</li>
                <li>Si le fournisseur a un badge <span className="inline-flex items-center gap-0.5 rounded bg-emerald-100 dark:bg-emerald-900/40 px-1.5 py-0.5 h-4 text-emerald-700 dark:text-emerald-400 border-0 text-[9px]"><KeyRound className="h-2.5 w-2.5 mr-0.5" />clé OK</span>,
                  la clé est pré-configurée — sinon saisissez votre clé
                </li>
                <li>Cliquez <strong>Sauvegarder</strong></li>
              </ol>
            </div>
            <Separator />
            <div className="space-y-2">
              <p className="text-sm font-medium">6 catégories de fournisseurs :</p>
              <div className="space-y-2 text-xs text-muted-foreground">
                <p><span className="font-medium">SDK Natif</span> — Z.ai intégré, aucune clé.</p>
                <p><span className="font-medium">Premium</span> — OpenAI, Anthropic, Mistral, RoutesMe, KiraAI, CodeCraftAPI.</p>
                <p><span className="font-medium">Gratuit</span> — Google Gemini, Groq, Cerebras, GitHub Models, HuggingFace, NVIDIA, Cohere, SiliconFlow, Cloudflare.</p>
                <p><span className="font-medium">Agrégateurs gratuits</span> — OpenRouter, Pollinations, Kilo, Routeway, AINative, Aion, Requesty, SEA-LION, TokenRouter.</p>
                <p><span className="font-medium">Gateway</span> — OmniRoute (passerelle auto-hébergée).</p>
                <p><span className="font-medium">Personnalisé</span> — Toute API compatible OpenAI.</p>
              </div>
            </div>
          </div>
        ),
      },
    ],
  },

  // ─── RÉDACTION ───
  {
    id: "redaction",
    label: "Rédaction & Structure",
    emoji: "✍️",
    sections: [
      {
        id: "dashboard",
        title: "Tableau de bord",
        icon: LayoutDashboard,
        keywords: [
          "dashboard",
          "tableau de bord",
          "vue d'ensemble",
          "statistiques",
          "accueil",
          "home",
          "overview",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Le <strong>Tableau de bord</strong> est votre point d&apos;entrée.
              Il affiche un résumé de votre thèse : nombre de chapitres, références,
              progression globale, et accès rapide à toutes les actions.
            </p>
            <div className="rounded-lg border bg-muted/50 p-3">
              <p className="text-sm font-medium">Actions disponibles :</p>
              <ul className="text-sm text-muted-foreground space-y-1 mt-1.5">
                <li className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3" /> Créer une nouvelle thèse
                </li>
                <li className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3" /> Ouvrir une thèse existante
                </li>
                <li className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3" /> Voir les statistiques de progression
                </li>
              </ul>
            </div>
          </div>
        ),
      },
      {
        id: "editor",
        title: "Éditeur de thèse",
        icon: FileText,
        keywords: [
          "editeur",
          "editor",
          "rediger",
          "ecrire",
          "chapitre",
          "section",
          "texte",
          "word",
          "edition",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              L&apos;<strong>Éditeur de thèse</strong> vous permet de rédiger vos
              chapitres directement dans l&apos;application. Il offre un éditeur de
              texte riche avec mise en forme et sauvegarde automatique.
            </p>
            <div className="rounded-lg border bg-muted/50 p-3 space-y-2">
              <p className="text-sm font-medium">Fonctionnalités :</p>
              <ul className="text-sm text-muted-foreground space-y-1.5">
                <li className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3" /> Éditeur de texte riche (gras,
                  italique, titres, listes…)
                </li>
                <li className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3" /> Structure en chapitres et sections
                </li>
                <li className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3" /> Sauvegarde automatique en base de
                  données
                </li>
                <li className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3" /> Compteur de mots et de caractères
                </li>
              </ul>
            </div>
          </div>
        ),
      },
      {
        id: "thesis-plan",
        title: "Plan de thèse",
        icon: ListTree,
        keywords: [
          "plan",
          "structure",
          "template",
          "latex",
          "organisation",
          "chapitres",
          "table des matieres",
          "sommaire",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Le <strong>Plan de thèse</strong> vous aide à structurer votre manuscrit.
              Définissez vos parties, chapitres et sections pour organiser votre travail.
            </p>
            <div className="rounded-lg border bg-muted/50 p-3 space-y-2">
              <p className="text-sm font-medium">Structure typique :</p>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>📄 Introduction générale</li>
                <li>📚 Revue de littérature (2-3 chapitres)</li>
                <li>🔬 Cadre méthodologique</li>
                <li>📊 Résultats (2-3 chapitres)</li>
                <li>💡 Discussion</li>
                <li>📝 Conclusion générale</li>
                <li>📋 Bibliographie</li>
              </ul>
            </div>
          </div>
        ),
      },
      {
        id: "equilibre",
        title: "Équilibre des chapitres",
        icon: Scale,
        keywords: [
          "equilibre",
          "balance",
          "repartition",
          "chapitres",
          "proportion",
          "taille",
          "mots",
          "analyse",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              L&apos;outil <strong>Équilibre chapitres</strong> (IA) analyse la
              répartition des mots entre vos chapitres pour vous aider à identifier les
              déséquilibres. Idéal pour s&apos;assurer que votre thèse est bien
              proportionnée.
            </p>
          </div>
        ),
      },
      {
        id: "cadrage",
        title: "Cadrage de thèse",
        icon: Compass,
        keywords: [
          "cadrage",
          "projet",
          "preliminaire",
          "problematique",
          "structure",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Le <strong>Cadrage de thèse</strong> vous permet de définir et
              structurer le cadrage préliminaire de votre projet de recherche :
              problématique, objectifs, positionnement.
            </p>
          </div>
        ),
      },
      {
        id: "brouillon-article",
        title: "Brouillon d'article",
        icon: FileText,
        keywords: [
          "article",
          "brouillon",
          "publication",
          "redaction",
          "synthese",
          "valise",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Le <strong>Brouillon d&apos;article</strong> génère une synthèse adaptée
              aux normes de votre discipline, à partir du contenu de votre projet
              de thèse et/ou d&apos;un mémo fourni.
            </p>
          </div>
        ),
      },
    ],
  },

  // ─── ASSISTANTS IA ───
  {
    id: "assistants-ia",
    label: "Assistants IA",
    emoji: "🤖",
    sections: [
      {
        id: "ai-writing",
        title: "Assistant IA d'écriture",
        icon: Sparkles,
        keywords: [
          "assistant ia",
          "ai writing",
          "sparkles",
          "modes",
          "generation",
          "redaction assistee",
          "paraphrase",
          "reformulation",
          "reecriture",
          "completion",
          "suggestion",
          "idees",
          "brainstorming",
          "introduction",
          "conclusion",
          "transition",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              L&apos;<strong>Assistant IA</strong> propose plusieurs modes d&apos;écriture
              assistée pour chaque étape de votre rédaction. Sélectionnez le mode
              adapté et laissez l&apos;IA vous aider.
            </p>
            <div className="space-y-2">
              <p className="text-sm font-medium">Modes de l'éditeur :</p>
              <div className="grid gap-1.5">
                {[
                  { mode: "Générer", desc: "Génère du contenu à partir d&apos;un prompt" },
                  { mode: "Améliorer", desc: "Améliore le style et la clarté d&apos;un texte" },
                  { mode: "Résumer", desc: "Crée un résumé concis d&apos;un passage" },
                  { mode: "Développer", desc: "Développe et enrichit un paragraphe" },
                  { mode: "Paraphraser", desc: "Reformule en gardant le sens" },
                  { mode: "Corriger", desc: "Corrige les erreurs de grammaire et style" },
                  { mode: "Structurer", desc: "Structure des notes en plan organisé" },
                  { mode: "Traduire", desc: "Traduit vers/depuis une autre langue" },
                  { mode: "Academiciser", desc: "Transforme en style académique" },
                  { mode: "Transition", desc: "Génère des transitions entre sections" },
                ].map((item) => (
                  <div key={item.mode} className="rounded-md border p-2 flex gap-2">
                    <Badge variant="secondary" className="shrink-0 text-[10px] h-5">
                      {item.mode}
                    </Badge>
                    <span className="text-xs text-muted-foreground">{item.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "brouillon-chapitre",
        title: "Brouillon de chapitre (IA)",
        icon: PenTool,
        keywords: [
          "brouillon",
          "chapitre",
          "generation chapitre",
          "redaction chapitre",
          "ia",
          "references",
          "citations",
          "insertion",
          "premier jet",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Le module <strong>Brouillon de chapitre</strong> produit un premier jet
              structuré d&apos;un chapitre entier — introduction, sections avec sous-titres,
              conclusion — ancré dans le titre du chapitre, le cadrage actif et les titres
              des autres chapitres de votre thèse.
            </p>
            <div className="rounded-lg border bg-muted/50 p-3">
              <p className="text-sm font-medium">Flux pas à pas :</p>
              <ul className="mt-1.5 space-y-1 text-xs text-muted-foreground">
                <li className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3 shrink-0" /> Choisissez le chapitre cible et
                  la longueur visée (préremplie avec l&apos;objectif du chapitre, sinon 2 000 mots)
                </li>
                <li className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3 shrink-0" /> Sélectionnez les références de
                  votre bibliothèque autorisées (recherche incluse, 20 maximum) ; sans
                  sélection, aucune citation n&apos;est produite
                </li>
                <li className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3 shrink-0" /> Lancez « Générer le brouillon » :
                  le texte s&apos;écrit en direct et « Arrêter » interrompt la génération
                </li>
                <li className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3 shrink-0" /> Vérifiez l&apos;aperçu et le
                  compteur « X mots / cible Y », puis « Copier » ou « Insérer dans le chapitre »
                </li>
              </ul>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              <strong>Garde-fou à l&apos;insertion :</strong> une confirmation rappelle que le
              contenu actuel du chapitre sera remplacé et qu&apos;une version est
              automatiquement sauvegardée dans l&apos;historique du chapitre. Les citations
              proviennent uniquement des références que vous avez choisies, au format
              « (Auteur, année) ». Le brouillon n&apos;est pas persisté (mémoire de session) :
              l&apos;artefact utile est le chapitre inséré, en base.
            </p>
          </div>
        ),
      },
      {
        id: "thesis-rag",
        title: "Mon IA de thèse (RAG)",
        icon: Brain,
        keywords: [
          "rag",
          "mon ia",
          "ia de these",
          "contextuelle",
          "interroger",
          "questions",
          "reponses",
          "sources",
          "citations",
          "chunks",
          "index",
          "indexation",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              <strong>Mon IA de thèse</strong> est votre assistant contextuel. Il
              indexe automatiquement le contenu de vos chapitres, références, notes du
              carnet de recherche et cadrage, puis répond à vos questions avec des{" "}
              <strong>citations exactes</strong> de vos sources.
            </p>
            <div className="rounded-lg border bg-muted/50 p-3 space-y-2">
              <p className="text-sm font-medium">Comment ça marche :</p>
              <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
                <li>
                  <strong>Indexer</strong> — Cliquez sur « Indexer la thèse » pour
                  analyser tout votre contenu
                </li>
                <li>
                  <strong>Questionner</strong> — Posez une question en français dans la
                  barre de saisie
                </li>
                <li>
                  <strong>Citer</strong> — L&apos;IA répond en référençant les passages
                  pertinents de votre thèse
                </li>
              </ol>
            </div>
            <div className="rounded-lg border p-2.5 space-y-1">
              <p className="text-xs font-medium">Sources indexées :</p>
              <div className="flex flex-wrap gap-1">
                <Badge className="text-[10px]" variant="outline" style={{ borderColor: "var(--color-emerald-500, #10b981)", color: "var(--color-emerald-500, #10b981)" }}>
                  📄 Chapitres
                </Badge>
                <Badge className="text-[10px]" variant="outline" style={{ borderColor: "var(--color-sky-500, #0ea5e9)", color: "var(--color-sky-500, #0ea5e9)" }}>
                  📚 Références
                </Badge>
                <Badge className="text-[10px]" variant="outline" style={{ borderColor: "var(--color-amber-500, #f59e0b)", color: "var(--color-amber-500, #f59e0b)" }}>
                  📓 Carnet de recherche
                </Badge>
                <Badge className="text-[10px]" variant="outline" style={{ borderColor: "var(--color-violet-500, #8b5cf6)", color: "var(--color-violet-500, #8b5cf6)" }}>
                  🎯 Cadrage
                </Badge>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "harper",
        title: "Harper (Résumeur IA)",
        icon: Type,
        keywords: [
          "harper",
          "resume",
          "paraphrase",
          "extraction",
          "reformuler",
          "summarize",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              <strong>Harper</strong> est un outil IA polyvalent qui vous aide à{" "}
              résumer, paraphraser et extraire les points clés de n&apos;importe quel
              texte académique. Idéal pour traiter vos lectures et notes rapidement.
            </p>
          </div>
        ),
      },
      {
        id: "grammaire",
        title: "Correcteur grammatical",
        icon: SpellCheck,
        keywords: [
          "grammaire",
          "correcteur",
          "orthographe",
          "spellcheck",
          "correction",
          "typographie",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Le <strong>correcteur grammatical IA</strong> analyse votre texte pour
              détecter les erreurs de grammaire, d&apos;orthographe et de typographie
              spécifiques à l&apos;écriture académique française. Il propose des
              corrections et explications.
            </p>
          </div>
        ),
      },
      {
        id: "routesme-comparison",
        title: "RoutesMe (Comparaison multi-modèles)",
        icon: GitCompareArrows,
        keywords: [
          "routesme",
          "comparaison",
          "multi-modeles",
          "benchmark",
          "modeles ia",
          "gpt",
          "claude",
          "deepseek",
          "glm",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              <strong>RoutesMe</strong> vous permet de comparer les réponses de
              plusieurs modèles IA simultanément. Envoyez le même prompt à GPT, Claude,
              GLM, DeepSeek et autres, puis comparez les résultats côte à côte.
            </p>
            <div className="rounded-lg border bg-muted/50 p-3">
              <p className="text-sm font-medium flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-amber-500" />
                Astuce
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                Utilisez RoutesMe pour choisir le meilleur modèle pour chaque tâche :
                rédaction, analyse, traduction…
              </p>
            </div>
          </div>
        ),
      },
      {
        id: "phrasier",
        title: "Phrasier Académique",
        icon: Type,
        keywords: [
          "phrasier",
          "phrasebook",
          "phrases",
          "formulations",
          "style",
          "academique",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Le <strong>Phrasier Académique</strong> fournit des phrases prêtes à
              l&apos;emploi pour chaque section de votre thèse (introduction,
              méthodes, résultats, discussion…). Un appui sur des formulations
              académiques éprouvées, enrichi d&apos;après des corpus.
            </p>
          </div>
        ),
      },
    ],
  },

  // ─── ATELIERS DÉTERMINISTES & AGENTS ───
  {
    id: "ateliers",
    label: "Ateliers & Agents",
    emoji: "⚙️",
    sections: [
      {
        id: "paper-orchestra",
        title: "Paper Orchestra Studio",
        icon: Workflow,
        keywords: [
          "orchestra",
          "agents",
          "manuscrit",
          "latex",
          "conference",
          "cvpr",
          "iclr",
          "neurips",
          "ieee",
          "acl",
          "overleaf",
          "figures",
          "autorate",
          "review",
          "revue",
          "citation f1",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              <strong>Paper Orchestra Studio</strong> transforme vos matériaux bruts
              (idea.md + experimental_log.md) en manuscrit de conférence LaTeX prêt
              à soumettre, grâce à un pipeline local déterministe de 5 agents, sans
              appel IA obligatoire.
            </p>
            <div className="rounded-lg border bg-muted/50 p-3 space-y-2">
              <p className="text-sm font-medium">Le pipeline en 5 agents</p>
              <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
                <li><strong>Plan</strong> — structure du manuscrit (sections, tableaux, figures prévues)</li>
                <li><strong>Littérature</strong> — Semantic Scholar / arXiv, références P0 (essentielles) et P1</li>
                <li><strong>Figures</strong> — SVG colorimétrie Okabe-Ito + scripts matplotlib reproductibles</li>
                <li><strong>Rédaction</strong> — LaTeX booktabs, cref, double-aveugle ; 5 venues : CVPR, ICLR, NeurIPS, IEEE TPAMI, ACL</li>
                <li><strong>Raffinement</strong> — amélioration itérative du manuscrit</li>
              </ol>
            </div>
            <div className="rounded-lg border bg-muted/50 p-3 space-y-2">
              <p className="text-sm font-medium">Les 4 autoraters</p>
              <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
                <li><strong>AgentReview</strong> — relecture simulée par 3 relecteurs sur 9 axes, décision (Accept/Reject) et méta-revue</li>
                <li><strong>Audit de formatage</strong> — conformité à la venue cible (pages, anonymat, style)</li>
                <li><strong>Citation F1</strong> — précision/rappel des citations + traçabilité numérique de chaque chiffre</li>
                <li><strong>Comparaison SxS</strong> — v0 (version initiale) vs vN (raffinée), delta de score</li>
              </ul>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Chargez un <strong>kit d&apos;exemple</strong> (FR ou EN), configurez la
              langue, la venue et les raffinements (1–3), puis lancez les 5 agents.
              L&apos;historique des runs permet de recharger ou supprimer une exécution.
              Exports 1-clic : <strong>bundle Overleaf</strong> (zip complet : main.tex,
              references.bib, figures SVG + scripts, JSON d&apos;audit), docx, tex, bib, md.
              L&apos;enrichissement IA est optionnel (repli déterministe hors-ligne).
            </p>
          </div>
        ),
      },
      {
        id: "flashcards-scholarcy",
        title: "Flashcards Scholarcy",
        icon: Layers,
        keywords: [
          "flashcards",
          "scholarcy",
          "cartes",
          "revision",
          "revised",
          "memorisation",
          "anki",
          "qr",
          "spotlight",
          "comparateur",
          "bibliographie",
          "dyslexie",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              <strong>Flashcards Scholarcy</strong> analyse un article, un mémoire ou
              un chapitre (texte collé, fichier pptx/tex/html/bib/ris, ou URL/arXiv)
              et produit une fiche d&apos;étude structurée — moteur déterministe
              « Résumer → Analyser → Organiser → Synthétiser → Citer ».
            </p>
            <div className="rounded-lg border bg-muted/50 p-3 space-y-2">
              <p className="text-sm font-medium">Les 5 sous-vues</p>
              <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
                <li><strong>Flashcard &amp; import</strong> — plan d&apos;étude, sections IMRaD, analyse comparative et qualité (8 signaux), onglet Révision Q/R avec flip et export <strong>Anki (.tsv)</strong></li>
                <li><strong>Spotlight</strong> — points clés filtrables, bouton Localiser</li>
                <li><strong>Comparer</strong> — 2 à N études côte-à-côte (concepts, tableaux, synthèse)</li>
                <li><strong>Bibliographie</strong> — 6 styles (APA 7, MLA 9, Chicago 17, Harvard, IEEE, Vancouver), version annotée, Copier / Word / BibTeX / RIS</li>
                <li><strong>Bibliothèque &amp; matrice</strong> — fiches persistées, colonnes à cocher, exports Word/Excel/JSON avec restauration, import en lot</li>
              </ul>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Confort de lecture intégré : thèmes Papier / Sépia / Sombre, zoom A−/A+
              et mode Dyslexie, limités au lecteur de fiches.
            </p>
          </div>
        ),
      },
      {
        id: "atelier-scholia",
        title: "Atelier Scholia",
        icon: FlaskConical,
        keywords: [
          "scholia",
          "atelier",
          "deterministe",
          "openalex",
          "pubmed",
          "slides",
          "poster",
          "grant",
          "peer",
          "manuscrit",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              L&apos;<strong>Atelier Scholia</strong> est un atelier de recherche
              académique déterministe : recherche fédérée (OpenAlex, arXiv, PubMed)
              et 13 modes de production — lite, review, slides, figure, grant,
              poster, peer, manuscript, data, gap, design, polish, pdf.
            </p>
            <div className="rounded-lg border bg-muted/50 p-3">
              <p className="text-sm font-medium flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-amber-500" />
                Astuce
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                Chaque mode est reproductible : mêmes entrées, mêmes sorties —
                idéal pour comparer plusieurs scénarios sans variabilité IA.
              </p>
            </div>
          </div>
        ),
      },
    ],
  },

  // ─── RECHERCHE BIBLIOGRAPHIQUE ───
  {
    id: "biblio",
    label: "Recherche bibliographique",
    emoji: "📚",
    sections: [
      {
        id: "references",
        title: "Gestion des références",
        icon: BookOpen,
        keywords: [
          "references",
          "bibliographie",
          "bibtex",
          "citation",
          "source",
          "livre",
          "article",
          "export",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Le module <strong>Références</strong> est votre gestionnaire
              bibliographique intégré. Ajoutez, organisez et exportez vos références
              en format BibTeX ou APA.
            </p>
            <div className="rounded-lg border bg-muted/50 p-3 space-y-2">
              <p className="text-sm font-medium">Fonctionnalités :</p>
              <ul className="text-sm text-muted-foreground space-y-1.5">
                <li className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3" /> Ajout manuel ou par DOI
                </li>
                <li className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3" /> Catégorisation par tags et
                  collections
                </li>
                <li className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3" /> Export BibTeX / APA
                </li>
                <li className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3" /> Notes et annotations
                </li>
              </ul>
            </div>
          </div>
        ),
      },
      {
        id: "articles",
        title: "Articles scientifiques",
        icon: Newspaper,
        keywords: [
          "articles",
          "publication",
          "rédaction",
          "soumission",
          "journal",
          "paper",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Le module <strong>Articles scientifiques</strong> vous aide à rédiger et
              préparer vos articles pour publication. Il inclut des templates et des
              conseils pour le formatage selon les normes des revues.
            </p>
          </div>
        ),
      },
      {
        id: "academic-db",
        title: "Bases de données académiques",
        icon: Globe,
        keywords: [
          "bases de donnees",
          "academic",
          "ressources",
          "hal",
          "google scholar",
          "pubmed",
          "scopus",
          "web of science",
          "unpaywall",
          "zenodo",
          "doaj",
          "oatd",
          "theses",
          "libre acces",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Les <strong>Bases de données académiques</strong> regroupent les liens
              directs vers les principales plateformes de recherche : HAL, Google
              Scholar, PubMed, Scopus, Web of Science, dépôts ouverts (Zenodo,
              OpenAIRE, DOAJ), thèses (OATD, EThOS) et assistants d'accès libre
              (Unpaywall), etc.
            </p>
          </div>
        ),
      },
      {
        id: "journaux-oa",
        title: "Journaux Open Access (OA)",
        icon: Library,
        keywords: [
          "open access",
          "oa",
          "journaux",
          "doaj",
          "openalex",
          "gratuit",
          "csv",
          "export",
          "publication",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              <strong>Journaux OA</strong> vous permet de rechercher des journaux en
              accès libre via OpenAlex et DOAJ. Filtrez par discipline, facteur
              d&apos;impact, et exportez les résultats en CSV.
            </p>
          </div>
        ),
      },
      {
        id: "recherche-plein-texte",
        title: "Recherche plein texte",
        icon: SearchIcon,
        keywords: [
          "recherche plein texte",
          "full text",
          "search",
          "chercher",
          "trouver",
          "chapitres",
          "occurrences",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              La <strong>Recherche plein texte</strong> vous permet de chercher un
              mot ou une expression dans tous vos chapitres. Résultats avec contexte et
              navigation directe vers les occurrences.
            </p>
          </div>
        ),
      },
      {
        id: "onglet-recherche",
        title: "Onglet Recherche",
        icon: PanelLeftOpen,
        keywords: [
          "onglet",
          "recherche",
          "navigation",
          "organiser",
          "onglets",
          "tabs",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              L&apos;<strong>Onglet Recherche</strong> vous permet d&apos;ouvrir
              plusieurs sources en onglets pour organiser vos recherches
              bibliographiques sans perdre le fil.
            </p>
          </div>
        ),
      },
      {
        id: "theses-en-ligne",
        title: "Thèses en ligne & Explorateur",
        icon: Library,
        keywords: [
          "theses",
          "hal",
          "theses.fr",
          "abes",
          "doctorat",
          "explorateur",
          "soutenues",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              <strong>Thèses en ligne</strong> explore les thèses de doctorat via HAL
              et d&apos;autres sources ; l&apos;<strong>Explorateur de Thèses</strong>
              interroge la base officielle theses.fr (ABES) : recherche, références
              soutenues et métadonnées complètes.
            </p>
          </div>
        ),
      },
      {
        id: "veille-academique",
        title: "Veille académique",
        icon: Newspaper,
        keywords: [
          "veille",
          "alertes",
          "hal",
          "arxiv",
          "nouveautes",
          "suivi",
          "surveillance",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              La <strong>Veille académique</strong> suit vos recherches HAL et arXiv :
              enregistrez des requêtes suivies et soyez alerté des nouveaux résultats
              (vérification automatique toutes les 6 h).
            </p>
          </div>
        ),
      },
    ],
  },

  // ─── MÉTHODOLOGIE ───
  {
    id: "methodologie",
    label: "Méthodologie",
    emoji: "🔬",
    sections: [
      {
        id: "methodology",
        title: "Guides méthodologiques",
        icon: FlaskConical,
        keywords: [
          "methodologie",
          "guide",
          "qualitatif",
          "quantitatif",
          "mixte",
          "methodes",
          "approche",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Le module <strong>Méthodologie</strong> propose des guides, checklists et
              outils pour chaque étape de votre démarche méthodologique : choix de
              méthode, échantillonnage, collecte et analyse de données.
            </p>
          </div>
        ),
      },
      {
        id: "outils-slr",
        title: "Outils SLR (Revue systématique)",
        icon: GitBranch,
        keywords: [
          "slr",
          "revue systematique",
          "systematic review",
          "prisma",
          "criblage",
          "extraction",
          "protocol",
          "inclusion",
          "exclusion",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Les <strong>Outils SLR</strong> vous guident dans la conduite d&apos;une
              revue systématique de littérature : diagramme PRISMA, critères
              d&apos;inclusion/exclusion, grille d&apos;extraction et synthèse.
            </p>
            <div className="rounded-lg border bg-muted/50 p-3 space-y-2">
              <p className="text-sm font-medium">Étapes PRISMA :</p>
              <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
                <li>Identification (bases de données)</li>
                <li>Criblage (titre et abstract)</li>
                <li>Éligibilité (texte intégral)</li>
                <li>Inclusion (articles retenus)</li>
              </ol>
            </div>
          </div>
        ),
      },
      {
        id: "verification-methodo",
        title: "Vérification méthodologique (IA)",
        icon: ShieldCheck,
        keywords: [
          "verification",
          "audit",
          "coherence",
          "methodologique",
          "qualite",
          "rigueur",
          "analyse critique",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              La <strong>Vérification méthodologique IA</strong> audite votre chapitre
              pour vérifier la cohérence, la rigueur et la qualité méthodologique.
              Elle détecte les biais, les incohérences et les lacunes argumentaires.
            </p>
          </div>
        ),
      },
      {
        id: "das-eval",
        title: "Audit Survey (DAS)",
        icon: Gauge,
        keywords: [
          "das",
          "das-eval",
          "audit",
          "survey",
          "revue",
          "litterature",
          "literature review",
          "16 criteres",
          "citation",
          "taxonomie",
          "gap",
          "qualite",
          "grille",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              <strong>Audit Survey (DAS)</strong> applique la grille <strong>DAS-Eval</strong>
              (dépôt ZhikaiXu24/DAS, arXiv 2608.18034) à votre revue de littérature :
              <strong> 4 familles × 4 critères = 16 critères</strong> notés 1–5, agrégés par
              famille (sous-total 4–20) et en Total Avg. Évaluation <strong>locale
              déterministe</strong> — sans appel IA ni réseau, mêmes entrées → mêmes sorties.
            </p>
            <div className="rounded-lg border bg-muted/50 p-3 space-y-2">
              <p className="text-sm font-medium">Les 4 familles</p>
              <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
                <li><strong>BSC — citation scientifique équilibrée</strong> : soutien des affirmations par les citations, fidélité références ↔ bibliographie (orphelins détectés), synthèse multi-références, équilibre de distribution (entropie)</li>
                <li><strong>MAR — fiabilité des artefacts</strong> : style de citation cohérent, figures/tableaux légendés et mentionnés dans le texte, hiérarchie des titres, composants requis du survey</li>
                <li><strong>TSQ — synthèse taxonomique</strong> : couverture de l&apos;espace de recherche, clarté de la taxonomie, équilibre des sections, analyse des gaps</li>
                <li><strong>HDQ — rédaction hiérarchique</strong> : écho titre ↔ corps, progression argumentative, spécificité (chiffres vs formules vagues), prose vs énumérations</li>
              </ul>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Collez votre revue (markdown ou texte, min. 40 mots) ou chargez l&apos;exemple,
              lancez l&apos;audit : chaque critère affiche ses <strong>signaux mesurés</strong> et
              un <strong>conseil</strong> actionnable ; rapport exportable (Copier / Markdown).
              L&apos;audit évalue la FORME — pour la relecture de fond, utilisez Vérification
              Citations ou Scholia « peer ».
            </p>
          </div>
        ),
      },
      {
        id: "analyse-champ",
        title: "Analyse du champ de recherche (IA)",
        icon: Compass,
        keywords: [
          "analyse champ",
          "cartographie",
          "positionnement",
          "lacet",
          "gap",
          "lacune",
          "recherche",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              L&apos;<strong>Analyse du champ de recherche</strong> utilise l&apos;IA
              pour cartographier votre domaine, identifier les tendances, les lacunes et
              vous aider à positionner votre travail.
            </p>
          </div>
        ),
      },
      {
        id: "apa",
        title: "APA Composer",
        icon: FileCheck,
        keywords: [
          "apa",
          "composer",
          "norme",
          "citation",
          "style",
          "7e edition",
          "formatage",
          "bibliographie",
          "in-text",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              <strong>APA Composer</strong> vous aide à formater vos citations et
              références selon la norme APA 7e édition. Génère automatiquement les
              citations in-text et la bibliographie.
            </p>
          </div>
        ),
      },
      {
        id: "soutenance",
        title: "Soutenance",
        icon: ClipboardCheck,
        keywords: [
          "soutenance",
          "slides",
          "diapositives",
          "presentation",
          "discours",
          "questions du jury",
          "preparation orale",
          "jury",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Le module <strong>Soutenance</strong> réunit les trois artefacts de la
              soutenance orale dans un espace de travail unique, générés par IA à
              partir du contenu réel de la thèse (cadrage actif et chapitres).
            </p>
            <div className="rounded-lg border bg-muted/50 p-3">
              <p className="text-sm font-medium">Les 3 onglets :</p>
              <ul className="mt-1.5 space-y-1 text-xs text-muted-foreground">
                <li className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3" /> Slides — plan de diapositives numéroté
                  (titre et points de contenu)
                </li>
                <li className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3" /> Discours — texte oral calibré
                  (durée cible de 10, 15 ou 20 minutes)
                </li>
                <li className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3" /> Questions du jury — 10 questions
                  regroupées par famille, avec angle de réponse suggéré
                </li>
              </ul>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Chaque artefact est enregistré pour la thèse active et restauré à la
              réouverture du module. Chaque onglet permet de copier le contenu en
              texte lisible ; la régénération demande une confirmation car elle
              remplace l&apos;artefact existant.
            </p>
          </div>
        ),
      },
    ],
  },

  // ─── QUALITÉ ───
  {
    id: "qualite",
    label: "Qualité & Évaluation",
    emoji: "✅",
    sections: [
      {
        id: "auto-edition",
        title: "Auto-édition 8 Critères (IA)",
        icon: ClipboardCheck,
        keywords: [
          "auto-edition",
          "8 criteres",
          "auto-evaluation",
          "qualite",
          "evaluation",
          "critique",
          "feedback",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              L&apos;<strong>Auto-édition 8 Critères</strong> évalue votre texte selon
              8 dimensions de qualité académique avec l&apos;IA : clarté, cohérence,
              originalité, argumentation, etc.
            </p>
            <div className="rounded-lg border bg-muted/50 p-3">
              <p className="text-sm font-medium">Les 8 critères :</p>
              <div className="grid grid-cols-2 gap-1 mt-1.5 text-xs text-muted-foreground">
                <span>1. Clarté de l&apos;expression</span>
                <span>2. Cohérence argumentaire</span>
                <span>3. Originalité</span>
                <span>4. Rigueur scientifique</span>
                <span>5. Qualité des sources</span>
                <span>6. Structure logique</span>
                <span>7. Style académique</span>
                <span>8. Pertinence des exemples</span>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "verification-suite",
        title: "Suite de vérification (5 outils)",
        icon: ShieldCheck,
        keywords: [
          "verification",
          "cartographique",
          "citations",
          "hypotheses",
          "coherence",
          "preuves",
          "alignement",
          "referentiel",
          "pre-enregistrement",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Cinq outils complémentaires pour fiabiliser votre démarche :
            </p>
            <div className="rounded-lg border bg-muted/50 p-3 space-y-2">
              <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
                <li><strong>Vérification méthodologique (cartographique)</strong> — complétude de vos données d&apos;analyse selon un référentiel disciplinaire, avec carte OpenStreetMap</li>
                <li><strong>Vérification Citations</strong> — contrôle de l&apos;accès aux sources citées (copie ouverte, fermée…)</li>
                <li><strong>Génération d&apos;Hypothèses</strong> — hypothèses rigoureuses et testables + pré-enregistrement de la recherche</li>
                <li><strong>Vérification de Cohérence</strong> — analyse croisée de vos sections de thèse (modes d&apos;analyse au choix)</li>
                <li><strong>Alignement Preuves</strong> — chaque chapitre est-il correctement étayé par vos références ?</li>
              </ul>
            </div>
          </div>
        ),
      },
    ],
  },

  // ─── ORGANISATION ───
  {
    id: "organisation",
    label: "Organisation & Productivité",
    emoji: "📋",
    sections: [
      {
        id: "feuille-route",
        title: "Feuille de Route Agile",
        icon: Route,
        keywords: [
          "agile",
          "kanban",
          "sprint",
          "tache",
          "to-do",
          "progression",
          "suivi",
          "planning",
          "backlog",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              La <strong>Feuille de Route Agile</strong> adapte la méthodologie agile à
              votre thèse. Organisez vos tâches en sprints, suivez votre progression
              avec un tableau Kanban, et atteignez vos objectifs étape par étape.
            </p>
            <div className="rounded-lg border bg-muted/50 p-3 space-y-2">
              <p className="text-sm font-medium">Fonctionnalités :</p>
              <ul className="text-sm text-muted-foreground space-y-1.5">
                <li className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3" /> Tableau Kanban (À faire → En cours → Terminé)
                </li>
                <li className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3" /> Sprints et deadlines
                </li>
                <li className="flex items-center gap-2">
                  <ArrowRight className="h-3 w-3" /> Suivi de progression par module
                </li>
              </ul>
            </div>
          </div>
        ),
      },
      {
        id: "boite-doctorale",
        title: "Boîte doctorale",
        icon: Briefcase,
        keywords: [
          "boite doctorale",
          "checklist",
          "calendrier",
          "documents",
          "suivi doctoral",
          "soutenance",
          "deadlines",
          "ecole doctorale",
          "administration",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              La <strong>Boîte doctorale</strong> regroupe tout ce dont vous avez
              besoin pour gérer les aspects administratifs de votre doctorat :
              checklists, calendrier des étapes, documents administratifs, préparation de
              soutenance.
            </p>
          </div>
        ),
      },
      {
        id: "deblocage",
        title: "Déblocage écriture",
        icon: Unlock,
        keywords: [
          "deblocage",
          "blocage",
          "ecriture",
          "pomodoro",
          "exercice",
          "motivation",
          "productivite",
          "freewriting",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Le <strong>Déblocage écriture</strong> offre des stratégies concrètes
              pour surmonter le syndrome de la page blanche. Inclut la technique
              Pomodoro, des exercices d&apos;écriture libre et des stratégies
              anti-procrastination.
            </p>
          </div>
        ),
      },
      {
        id: "livres-competences",
        title: "Livres-compétences",
        icon: BookOpen,
        keywords: [
          "livres",
          "competences",
          "developpement",
          "formation",
          "skills",
          "doctoral",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Les <strong>Livres-compétences</strong> vous permettent de suivre et
              développer vos compétences doctorales (rédaction, méthodologie,
              communication, etc.) au fil de votre parcours.
            </p>
          </div>
        ),
      },
      {
        id: "ai-tools",
        title: "Outils IA (Notebook, Consensus…)",
        icon: Wrench,
        keywords: [
          "outils ia",
          "notebook",
          "consensus",
          "visualisation",
          "carnet",
          "ia",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Les <strong>Outils IA</strong> regroupent plusieurs fonctionnalités
              avancées : Notebook de recherche IA, analyse de consensus, visualisation
              de données et outils de traitement.
            </p>
          </div>
        ),
      },
      {
        id: "ressources",
        title: "Ressources pédagogiques",
        icon: BookOpen,
        keywords: [
          "ressources",
          "guides",
          "fiches",
          "infographies",
          "pedagogique",
          "formation",
          "doctorat",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Les <strong>Ressources pédagogiques</strong> proposent guides, fiches de
              lecture et infographies pour vous accompagner dans votre parcours
              doctoral. Le contenu de chaque ressource est digéré dans le
              knowledge-core et alimente les modes d&apos;écriture IA de l&apos;application.
            </p>
          </div>
        ),
      },
    ],
  },

  // ─── EXPORT & STOCKAGE ───
  {
    id: "export",
    label: "Export & Stockage",
    emoji: "📦",
    sections: [
      {
        id: "export-pdf",
        title: "Export PDF",
        icon: FileDown,
        keywords: [
          "export",
          "pdf",
          "impression",
          "mise en forme",
          "document",
          "generer",
          "telecharger",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              L&apos;<strong>Export PDF</strong> génère un document PDF professionnel
              de votre thèse avec mise en forme automatique : marges, pagination,
              en-têtes, et table des matières.
            </p>
          </div>
        ),
      },
      {
        id: "diagrammes",
        title: "Diagrammes visuels",
        icon: GitFork,
        keywords: [
          "diagrammes",
          "organigramme",
          "chronologie",
          "flux",
          "schema",
          "visuel",
          "graphique",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Les <strong>Diagrammes</strong> vous permettent de créer des visuels pour
              votre thèse : organigrammes, chronologies, diagrammes de flux, cartes
              conceptuelles.
            </p>
          </div>
        ),
      },
      {
        id: "export-docx",
        title: "Export DOCX (Word)",
        icon: FileText,
        keywords: [
          "docx",
          "word",
          "export",
          "apa",
          "table des matieres",
          "numerotation",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              L&apos;<strong>Export DOCX</strong> génère un document Word formaté avec
              styles APA, table des matières et numérotation — prêt à déposer ou
              partager avec votre direction de thèse.
            </p>
          </div>
        ),
      },
      {
        id: "traducteur",
        title: "Traducteur",
        icon: Languages,
        keywords: [
          "traduction",
          "traduire",
          "libretranslate",
          "langues",
          "anglais",
          "francais",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Le <strong>Traducteur</strong> assure une traduction automatique open
              source via LibreTranslate. Collez votre texte et lancez avec
              Ctrl+Entrée.
            </p>
          </div>
        ),
      },
      {
        id: "bibliotheque",
        title: "Bibliothèque (livres)",
        icon: BookMarked,
        keywords: [
          "bibliotheque",
          "livres",
          "ouvrages",
          "recherche livres",
          "sources gratuites",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              La <strong>Bibliothèque</strong> recherche des livres sur
              <strong> 7 sources gratuites</strong> en une seule requête : titre,
              auteur ou sujet.
            </p>
          </div>
        ),
      },
      {
        id: "article-code",
        title: "Article → Code",
        icon: FileCode2,
        keywords: [
          "article",
          "code",
          "python",
          "reproductible",
          "pdf",
          "reproduction",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              <strong>Article → Code</strong> transforme un article scientifique (PDF
              textuel, max 50 Mo) en code Python reproductible, avec audit
              déterministe après le codage.
            </p>
          </div>
        ),
      },
      {
        id: "laboratoire",
        title: "Laboratoire (APInex, Expérimentations)",
        icon: Beaker,
        keywords: [
          "apinex",
          "playground",
          "experimentations",
          "laboratoire",
          "api",
          "tests",
        ],
        content: (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Le <strong>Laboratoire</strong> regroupe l&apos;<strong>APInex
              Playground</strong> (exploration d&apos;API) et les
              <strong> Expérimentations</strong> : espaces d&apos;essai pour tester
              appels et protocoles sans impacter vos données de thèse.
            </p>
          </div>
        ),
      },
    ],
  },
];

// ═══════════════════════════════════════
// Component
// ═══════════════════════════════════════

export function UsageGuideDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [searchQuery, setSearchQuery] = useState("");

  // Filter sections by search
  const filteredCategories = useMemo(() => {
    if (!searchQuery.trim()) return GUIDE_CATEGORIES;
    const q = searchQuery.toLowerCase().trim();
    return GUIDE_CATEGORIES.map((cat) => ({
      ...cat,
      sections: cat.sections.filter((s) =>
        s.keywords.some((k) => k.includes(q)) ||
        s.title.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q)
      ),
    })).filter((cat) => cat.sections.length > 0);
  }, [searchQuery]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col p-0 gap-0">
        <DialogHeader className="px-6 pt-6 pb-0">
          <DialogTitle className="flex items-center gap-2 text-lg">
            <GraduationCap className="h-5 w-5 text-primary" />
            Guide d&apos;utilisation Ma Thèse
          </DialogTitle>
          <DialogDescription className="mt-1">
            Découvrez tous les modules et fonctionnalités disponibles pour votre thèse.
          </DialogDescription>
        </DialogHeader>

        {/* Search */}
        <div className="px-6 pt-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Rechercher un module ou une fonctionnalité…"
              className="pl-9"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Scrollable content */}
        <ScrollArea className="flex-1 px-6 pb-4" style={{ maxHeight: "calc(85vh - 180px)" }}>
          <div className="pt-3 space-y-4">
            {filteredCategories.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Search className="h-10 w-10 text-muted-foreground/30 mb-3" />
                <p className="text-sm text-muted-foreground">
                  Aucun résultat pour « {searchQuery} »
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Essayez un autre terme de recherche.
                </p>
              </div>
            ) : (
              <Accordion
                type="multiple"
                defaultValue={
                  searchQuery.trim()
                    ? filteredCategories.map((c) => c.id)
                    : ["demarrage"]
                }
                className="w-full"
              >
                {filteredCategories.map((cat) => (
                  <AccordionItem key={cat.id} value={cat.id}>
                    <AccordionTrigger className="hover:no-underline py-2.5">
                      <span className="flex items-center gap-2 text-sm font-semibold">
                        <span>{cat.emoji}</span>
                        {cat.label}
                        <Badge variant="secondary" className="text-[10px] ml-1 h-5">
                          {cat.sections.length}
                        </Badge>
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="pb-2">
                      <div className="space-y-1">
                        {cat.sections.map((section) => (
                          <div
                            key={section.id}
                            className="rounded-lg border p-4 transition-colors hover:bg-muted/30"
                          >
                            <div className="flex items-start gap-2.5 mb-2">
                              <section.icon className="h-4 w-4 mt-0.5 text-primary shrink-0" />
                              <h4 className="text-sm font-semibold">{section.title}</h4>
                            </div>
                            <div className="ml-6.5">{section.content}</div>
                          </div>
                        ))}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            )}
          </div>
        </ScrollArea>

        {/* Footer */}
        <div className="border-t px-6 py-3 flex items-center justify-between text-xs text-muted-foreground bg-muted/30 shrink-0">
          <span>Ma Thèse v{APP_VERSION} — {GUIDE_CATEGORIES.reduce((acc, c) => acc + c.sections.length, 0)} sections d&apos;aide</span>
          <a
            href="https://github.com/freemind25/Ma-These"
            target="_blank"
            rel="noopener"
            className="hover:text-foreground underline underline-offset-2"
          >
            GitHub ↗
          </a>
        </div>
      </DialogContent>
    </Dialog>
  );
}
