"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  Zap,
  RefreshCw,
  Send,
  Square,
  Trash2,
  Globe,
  Wallet,
  Coins,
  Activity,
  AlertTriangle,
  ExternalLink,
  Cpu,
  Clock3,
  Bot,
  User,
  Search,
  Brain,
  Plus,
  ChevronDown,
  Wrench,
  Loader2,
  CheckCircle2,
  XCircle,
  FolderOpen,
  FileText,
  Download,
  Save,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  COMPLEXITY_TIER_META,
  scoreQueryComplexity,
  type ComplexityAssessment,
} from "@/lib/ai/complexity-router";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import ReactMarkdown from "react-markdown";
import { safeFilename } from "@/lib/artifacts/safe-name";

// ═══════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════

interface ApinexModel {
  id: string;
  provider: string;
  name: string;
  contextWindow: string;
  weight: number;
  dollarsPer1M: number;
  tags: string[];
  health: string;
}

interface ApinexBalance {
  balance_usd: number;
  reserved_usd: number;
  api_key: {
    spent_usd: number;
    spend_limit_usd: number | null;
    limit_reached: boolean;
  };
}

interface SourceItem {
  title: string;
  url: string;
  snippet?: string;
}

// Carte d'outil de l'agent (rendue dans la bulle assistant)
interface AgentToolCard {
  id: string;
  name: string;
  label: string;
  args: string;
  status: "running" | "ok" | "error";
  elapsedMs?: number;
  preview?: string;
  error?: string;
}

// Badge final de l'agent (« Agent : N itérations · M appels d'outils »)
interface AgentMeta {
  iterations: number;
  toolsUsedCount: number;
  note?: string;
}

// Artefact (compte-rendu) déposé sur l'étagère par un run de l'agent
interface AgentArtifactMeta {
  id: string;
  title: string;
  kind: string;
  charCount: number;
}

// Métadonnée d'artefact de l'étagère (liste SANS contenu)
interface ArtifactMetaItem {
  id: string;
  title: string;
  kind: string;
  charCount: number;
  source: string;
  createdAt: string;
}

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
  model?: string;
  tokens?: number;
  costTokens?: number;
  latencyMs?: number;
  sources?: SourceItem[];
  error?: string;
  complexity?: ComplexityAssessment;
  agentTools?: AgentToolCard[];
  agentMeta?: AgentMeta;
  // Compte-rendu déposé sur l'étagère à la fin de ce run agent
  agentArtifact?: AgentArtifactMeta;
}

// Fait de mémoire long terme (tel que renvoyé par /api/memory)
interface MemoryFactItem {
  id: string;
  content: string;
  scope: string;
  source: string;
  createdAt: string;
  forgottenAt: string | null;
}

// ═══════════════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════════════

const DEFAULT_MODEL = "free/glm-5.3-flash";

const PROVIDER_ORDER = [
  "Free",
  "OpenAI",
  "Anthropic",
  "Gemini",
  "DeepSeek",
  "Zhipu",
  "Moonshot",
  "xAI",
];

function isFreeModel(id: string) {
  return id.startsWith("free/");
}

function formatUsd(n: number | null | undefined) {
  if (n === null || n === undefined) return "—";
  return `$${n.toFixed(2)}`;
}

let idCounter = 0;
function nextId() {
  idCounter += 1;
  return `msg-${Date.now()}-${idCounter}`;
}

// ═══════════════════════════════════════════════════════════
// Composant principal
// ═══════════════════════════════════════════════════════════

export function ApinexPage() {
  const { toast } = useToast();

  // Données API
  const [models, setModels] = useState<ApinexModel[]>([]);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [balance, setBalance] = useState<ApinexBalance | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(true);
  const [keyPresent, setKeyPresent] = useState(true);

  // Réglages chat
  const [model, setModel] = useState<string>(DEFAULT_MODEL);
  const [temperature, setTemperature] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState(1024);
  const [systemPrompt, setSystemPrompt] = useState("");
  const [webSearch, setWebSearch] = useState(false);
  const [autoRouting, setAutoRouting] = useState(false);
  // Mode agent : boucle bornée d'outils académiques (POST /api/apinex/agent).
  // État simple en useState — OFF = comportement chat strictement inchangé.
  const [agentMode, setAgentMode] = useState(false);

  // Conversation
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [searching, setSearching] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // ── Chargement initial ──
  const loadModels = useCallback(async () => {
    setModelsLoading(true);
    try {
      const res = await fetch("/api/apinex/models");
      const data = await res.json();
      if (data.ok) {
        setModels(data.models);
        setKeyPresent(data.hasKey !== false);
      } else {
        toast({
          title: "Catalogue modèles",
          description: data.error || "Erreur de chargement",
          variant: "destructive",
        });
      }
    } catch {
      toast({
        title: "Catalogue modèles",
        description: "APInex injoignable",
        variant: "destructive",
      });
    } finally {
      setModelsLoading(false);
    }
  }, [toast]);

  const loadBalance = useCallback(async () => {
    setBalanceLoading(true);
    try {
      const res = await fetch("/api/apinex/balance");
      const data = await res.json();
      if (data.ok) {
        setBalance(data.balance);
      }
    } catch {
      // silencieux : le badge affichera —
    } finally {
      setBalanceLoading(false);
    }
  }, []);

  useEffect(() => {
    loadModels();
    loadBalance();
  }, [loadModels, loadBalance]);

  // ── Mémoire long terme du doctorant (jamais bloquant) ──
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [memoryFacts, setMemoryFacts] = useState<MemoryFactItem[]>([]);
  const [memoryLoading, setMemoryLoading] = useState(false);
  const [memoryFactInput, setMemoryFactInput] = useState("");
  const [memoryAdding, setMemoryAdding] = useState(false);
  const [memoryPendingId, setMemoryPendingId] = useState<string | null>(null);
  const [memoryForgettingAll, setMemoryForgettingAll] = useState(false);
  const [confirmForgetAll, setConfirmForgetAll] = useState(false);
  const confirmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Chargement des faits actifs (échec silencieux : la mémoire est optionnelle).
  const refreshMemory = useCallback(async () => {
    setMemoryLoading(true);
    try {
      const res = await fetch("/api/memory");
      const data = await res.json().catch(() => null);
      if (data && Array.isArray(data.facts)) {
        setMemoryFacts(data.facts as MemoryFactItem[]);
      }
    } catch {
      // Service mémoire indisponible : le panneau reste inchangé.
    } finally {
      setMemoryLoading(false);
    }
  }, []);

  // Chargement au montage.
  useEffect(() => {
    refreshMemory();
  }, [refreshMemory]);

  // Nettoyage du minuteur de confirmation « tout oublier ».
  useEffect(() => {
    return () => {
      if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current);
    };
  }, []);

  // Ajout d'un fait manuel (300 caractères max, dédupliqué côté serveur).
  const addManualFact = useCallback(async () => {
    const content = memoryFactInput.trim();
    if (!content || memoryAdding) return;
    setMemoryAdding(true);
    try {
      const res = await fetch("/api/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || data.error) {
        toast({
          title: "Mémoire du doctorant",
          description: data?.error || "Impossible d'enregistrer le fait",
          variant: "destructive",
        });
        return;
      }
      setMemoryFactInput("");
      if (data.duplicate) {
        toast({
          title: "Mémoire du doctorant",
          description: "Ce fait existe déjà dans la mémoire — contenu conservé.",
        });
      } else {
        toast({
          title: "Mémoire du doctorant",
          description: "Fait enregistré : il sera respecté dans les prochains échanges IA.",
        });
      }
      refreshMemory();
    } catch {
      toast({
        title: "Mémoire du doctorant",
        description: "Service mémoire injoignable",
        variant: "destructive",
      });
    } finally {
      setMemoryAdding(false);
    }
  }, [memoryFactInput, memoryAdding, refreshMemory, toast]);

  // Oubli doux d'un seul fait.
  const forgetOneFact = useCallback(
    async (id: string) => {
      if (memoryPendingId) return;
      setMemoryPendingId(id);
      try {
        await fetch(`/api/memory?id=${encodeURIComponent(id)}`, { method: "DELETE" });
        refreshMemory();
      } catch {
        // Silencieux : l'oubli est un confort, pas une opération critique.
      } finally {
        setMemoryPendingId(null);
      }
    },
    [memoryPendingId, refreshMemory]
  );

  // « Tout oublier » : confirmation par double clic (réarmée après 5 s).
  const onForgetAllClick = useCallback(async () => {
    if (!confirmForgetAll) {
      if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current);
      setConfirmForgetAll(true);
      confirmTimerRef.current = setTimeout(() => setConfirmForgetAll(false), 5000);
      return;
    }
    if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current);
    setConfirmForgetAll(false);
    if (memoryForgettingAll) return;
    setMemoryForgettingAll(true);
    try {
      await fetch("/api/memory", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      refreshMemory();
    } catch {
      // Silencieux.
    } finally {
      setMemoryForgettingAll(false);
    }
  }, [confirmForgetAll, memoryForgettingAll, refreshMemory]);

  // ── Étagère d'artefacts (candidat P4) : documents déposés par l'agent
  //    (comptes-rendus déterministes) et notes manuelles — export .md,
  //    suppression explicite, plafond 100 avec éviction côté serveur ──
  const [shelfOpen, setShelfOpen] = useState(false);
  const [artifacts, setArtifacts] = useState<ArtifactMetaItem[]>([]);
  const [shelfLoading, setShelfLoading] = useState(false);
  const [artifactTitleInput, setArtifactTitleInput] = useState("");
  const [artifactContentInput, setArtifactContentInput] = useState("");
  const [artifactAdding, setArtifactAdding] = useState(false);
  const [artifactPendingId, setArtifactPendingId] = useState<string | null>(null);
  const [confirmDeleteAllArtifacts, setConfirmDeleteAllArtifacts] = useState(false);
  const [previewArtifactId, setPreviewArtifactId] = useState<string | null>(null);
  const [artifactPreviews, setArtifactPreviews] = useState<Record<string, string>>({});
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null);
  const [artifactDownloadingId, setArtifactDownloadingId] = useState<string | null>(null);
  const confirmArtifactsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Chargement des métadonnées (échec silencieux : l'étagère est optionnelle).
  const refreshShelf = useCallback(async () => {
    setShelfLoading(true);
    try {
      const res = await fetch("/api/apinex/artifacts");
      const data = await res.json().catch(() => null);
      if (data && Array.isArray(data.artifacts)) {
        setArtifacts(data.artifacts as ArtifactMetaItem[]);
      }
    } catch {
      // Service indisponible : le panneau reste inchangé.
    } finally {
      setShelfLoading(false);
    }
  }, []);

  // Chargement au montage.
  useEffect(() => {
    refreshShelf();
  }, [refreshShelf]);

  // Nettoyage du minuteur de confirmation « tout supprimer ».
  useEffect(() => {
    return () => {
      if (confirmArtifactsTimerRef.current) clearTimeout(confirmArtifactsTimerRef.current);
    };
  }, []);

  // Enregistrement manuel d'une note (contenu requis, titre dérivé si absent).
  const addManualArtifact = useCallback(async () => {
    const content = artifactContentInput.trim();
    if (!content || artifactAdding) return;
    setArtifactAdding(true);
    try {
      const res = await fetch("/api/apinex/artifacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: artifactTitleInput.trim() || undefined,
          content,
          kind: "note",
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || data.error) {
        toast({
          title: "Étagère d'artefacts",
          description: data?.error || "Impossible d'enregistrer l'artefact",
          variant: "destructive",
        });
        return;
      }
      setArtifactTitleInput("");
      setArtifactContentInput("");
      toast({
        title: "Étagère d'artefacts",
        description: "Artefact déposé sur l'étagère.",
      });
      refreshShelf();
    } catch {
      toast({
        title: "Étagère d'artefacts",
        description: "Service étagère injoignable",
        variant: "destructive",
      });
    } finally {
      setArtifactAdding(false);
    }
  }, [artifactTitleInput, artifactContentInput, artifactAdding, refreshShelf, toast]);

  // Suppression explicite d'un artefact.
  const deleteOneArtifact = useCallback(
    async (id: string) => {
      if (artifactPendingId) return;
      setArtifactPendingId(id);
      try {
        await fetch(`/api/apinex/artifacts?id=${encodeURIComponent(id)}`, {
          method: "DELETE",
        });
        setArtifactPreviews((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        if (previewArtifactId === id) setPreviewArtifactId(null);
        refreshShelf();
      } catch {
        // Silencieux : l'étagère est un confort, pas une opération critique.
      } finally {
        setArtifactPendingId(null);
      }
    },
    [artifactPendingId, previewArtifactId, refreshShelf]
  );

  // « Tout supprimer » : confirmation par double clic (réarmée après 5 s).
  const onDeleteAllArtifactsClick = useCallback(async () => {
    if (!confirmDeleteAllArtifacts) {
      if (confirmArtifactsTimerRef.current) clearTimeout(confirmArtifactsTimerRef.current);
      setConfirmDeleteAllArtifacts(true);
      confirmArtifactsTimerRef.current = setTimeout(
        () => setConfirmDeleteAllArtifacts(false),
        5000
      );
      return;
    }
    if (confirmArtifactsTimerRef.current) clearTimeout(confirmArtifactsTimerRef.current);
    setConfirmDeleteAllArtifacts(false);
    try {
      await fetch("/api/apinex/artifacts", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      setArtifactPreviews({});
      setPreviewArtifactId(null);
      refreshShelf();
    } catch {
      // Silencieux.
    }
  }, [confirmDeleteAllArtifacts, refreshShelf]);

  // Aperçu d'un artefact (contenu chargé à la demande, mis en cache).
  const toggleArtifactPreview = useCallback(
    async (id: string) => {
      if (previewArtifactId === id) {
        setPreviewArtifactId(null);
        return;
      }
      setPreviewArtifactId(id);
      if (artifactPreviews[id]) return; // déjà en cache
      setPreviewLoadingId(id);
      try {
        const res = await fetch(`/api/apinex/artifacts?id=${encodeURIComponent(id)}`);
        const data = await res.json().catch(() => null);
        const content = data?.artifact?.content;
        if (typeof content === "string") {
          setArtifactPreviews((prev) => ({ ...prev, [id]: content }));
        }
      } catch {
        // Silencieux : l'aperçu restera vide.
      } finally {
        setPreviewLoadingId(null);
      }
    },
    [previewArtifactId, artifactPreviews]
  );

  // Téléchargement .md (nom de fichier garanti sûr par safeFilename).
  const downloadArtifact = useCallback(
    async (id: string, title: string) => {
      if (artifactDownloadingId) return;
      setArtifactDownloadingId(id);
      try {
        const res = await fetch(`/api/apinex/artifacts?id=${encodeURIComponent(id)}`);
        const data = await res.json().catch(() => null);
        const content = data?.artifact?.content;
        if (typeof content !== "string" || content.length === 0) {
          toast({
            title: "Étagère d'artefacts",
            description: "Impossible de récupérer le contenu de l'artefact",
            variant: "destructive",
          });
          return;
        }
        const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = safeFilename(title, "md");
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch {
        toast({
          title: "Étagère d'artefacts",
          description: "Téléchargement impossible",
          variant: "destructive",
        });
      } finally {
        setArtifactDownloadingId(null);
      }
    },
    [artifactDownloadingId, toast]
  );

  // Enregistrement d'un message assistant comme artefact « note ».
  const saveMessageAsArtifact = useCallback(
    async (msg: ChatMsg) => {
      const content = msg.content.trim();
      if (!content) return;
      try {
        const res = await fetch("/api/apinex/artifacts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content, kind: "note" }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data || data.error) {
          toast({
            title: "Étagère d'artefacts",
            description: data?.error || "Impossible d'enregistrer l'artefact",
            variant: "destructive",
          });
          return;
        }
        toast({
          title: "Étagère d'artefacts",
          description: "Message enregistré comme artefact « note ».",
        });
        refreshShelf();
      } catch {
        toast({
          title: "Étagère d'artefacts",
          description: "Service étagère injoignable",
          variant: "destructive",
        });
      }
    },
    [refreshShelf, toast]
  );

  // Auto-scroll
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, streaming]);

  // ── Modèles groupés par provider ──
  const groupedModels = useMemo(() => {
    const groups = new Map<string, ApinexModel[]>();
    for (const m of models) {
      const list = groups.get(m.provider) ?? [];
      list.push(m);
      groups.set(m.provider, list);
    }
    for (const [, list] of groups) {
      list.sort((a, b) => a.dollarsPer1M - b.dollarsPer1M || a.id.localeCompare(b.id));
    }
    return [...groups.entries()].sort(
      (a, b) =>
        (PROVIDER_ORDER.indexOf(a[0]) + 1 || 99) -
        (PROVIDER_ORDER.indexOf(b[0]) + 1 || 99)
    );
  }, [models]);

  const selectedModel = models.find((m) => m.id === model);
  const freeCount = models.filter((m) => isFreeModel(m.id)).length;

  // ── Recherche web (outil APInex, ~600 tokens/appel) ──
  const runWebSearch = useCallback(
    async (query: string): Promise<SourceItem[] | null> => {
      try {
        const res = await fetch("/api/apinex/web-search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query, count: 5 }),
        });
        const data = await res.json();
        if (!res.ok || data.error) {
          const msg = data.error?.message || `HTTP ${res.status}`;
          if (data.error?.type === "billing_error") {
            toast({
              title: "Recherche web indisponible",
              description:
                "Solde APInex insuffisant (≈600 tokens requis). Rechargez sur apinex.bond.",
              variant: "destructive",
            });
          } else {
            toast({
              title: "Recherche web",
              description: msg,
              variant: "destructive",
            });
          }
          return null;
        }
        const results = Array.isArray(data.data?.results)
          ? data.data.results
          : Array.isArray(data.data)
            ? data.data
            : [];
        return results
          .slice(0, 6)
          .map((r: Record<string, unknown>): SourceItem => {
            const obj = r as Record<string, string>;
            return {
              title: obj.title || obj.name || "Résultat",
              url: obj.url || obj.link || "",
              snippet: obj.snippet || obj.description || obj.content || obj.text || "",
            };
          })
          .filter((s: SourceItem) => s.url || s.snippet);
      } catch {
        toast({
          title: "Recherche web",
          description: "Service injoignable",
          variant: "destructive",
        });
        return null;
      }
    },
    [toast]
  );

  // ── Envoi du message (streaming SSE) ──
  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || streaming) return;

    setInput("");
    setMessages((prev) => [
      ...prev,
      {
        id: nextId(),
        role: "user",
        content: text,
        complexity: autoRouting ? scoreQueryComplexity(text) : undefined,
      },
    ]);

    // 1) Recherche web optionnelle
    let sources: SourceItem[] | undefined;
    if (webSearch) {
      setSearching(true);
      const found = await runWebSearch(text);
      setSearching(false);
      if (found && found.length > 0) sources = found;
    }

    // 2) Construction des messages envoyés au modèle
    const history: ChatMsg[] = [...messages, { id: nextId(), role: "user", content: text }];
    const apiMessages: { role: string; content: string }[] = [];
    if (systemPrompt.trim()) {
      apiMessages.push({ role: "system", content: systemPrompt.trim() });
    }
    if (sources && sources.length > 0) {
      const ctx = sources
        .map((s, i) => `[${i + 1}] ${s.title}\nURL: ${s.url}\n${s.snippet ?? ""}`)
        .join("\n\n");
      apiMessages.push({
        role: "system",
        content: `Résultats de recherche web récents à utiliser pour répondre (cite les sources [n] quand pertinent) :\n\n${ctx}`,
      });
    }
    for (const m of history) {
      if (!m.error) apiMessages.push({ role: m.role, content: m.content });
    }

    // 3) Message assistant en streaming
    const assistantId = nextId();
    const startedAt = Date.now();
    setMessages((prev) => [
      ...prev,
      { id: assistantId, role: "assistant", content: "", model, sources },
    ]);
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/apinex/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          messages: apiMessages,
          temperature,
          max_tokens: maxTokens,
          stream: true,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        const errType = data?.error?.type || "";
        const errMsg = data?.error?.message || `HTTP ${res.status}`;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, error: errMsg, latencyMs: Date.now() - startedAt }
              : m
          )
        );
        if (errType === "billing_error") {
          toast({
            title: "Solde insuffisant",
            description:
              "Ce modèle payant nécessite un solde APInex. Les modèles « free/ » restent gratuits.",
            variant: "destructive",
          });
        } else {
          toast({ title: "Erreur APInex", description: errMsg, variant: "destructive" });
        }
        return;
      }

      // Parse SSE
      const reader = res.body?.getReader();
      if (!reader) throw new Error("Flux indisponible");
      const decoder = new TextDecoder();
      let buffer = "";
      let acc = "";
      let usage: { total_tokens?: number; cost_tokens?: number } | undefined;
      let streamError: { message: string; type?: string } | null = null;

      const applyDelta = (deltaContent: string) => {
        acc += deltaContent;
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: acc } : m))
        );
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";
        for (const evt of events) {
          for (const line of evt.split("\n")) {
            if (!line.startsWith("data:")) continue;
            const dataStr = line.slice(5).trim();
            if (!dataStr || dataStr === "[DONE]") continue;
            try {
              const json = JSON.parse(dataStr);
              // Erreur envoyée dans le flux par le proxy (après en-têtes 200)
              if (json?.error) {
                streamError = json.error as { message: string; type?: string };
                break;
              }
              const delta = json?.choices?.[0]?.delta?.content;
              if (typeof delta === "string" && delta.length > 0) applyDelta(delta);
              if (json?.usage) usage = json.usage;
            } catch {
              // fragment non-JSON : ignoré
            }
          }
        }
      }

      const latencyMs = Date.now() - startedAt;
      if (streamError) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, error: streamError.message, latencyMs }
              : m
          )
        );
        if (streamError.type === "billing_error") {
          toast({
            title: "Solde insuffisant",
            description:
              "Ce modèle payant nécessite un solde APInex. Les modèles « free/ » restent gratuits.",
            variant: "destructive",
          });
        } else {
          toast({
            title: "Erreur APInex",
            description: streamError.message,
            variant: "destructive",
          });
        }
        return;
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: acc || m.content,
                tokens: usage?.total_tokens,
                costTokens: usage?.cost_tokens,
                latencyMs,
              }
            : m
        )
      );
      // Le solde peut avoir évolué (modèles payants)
      loadBalance();
      // La mémoire long terme est alimentée en arrière-plan par le serveur :
      // rafraîchissement différé du panneau (2,5 s, non bloquant).
      window.setTimeout(() => {
        void refreshMemory();
      }, 2500);
    } catch (err) {
      const aborted = err instanceof Error && err.name === "AbortError";
      if (!aborted) {
        const msg = err instanceof Error ? err.message : "Erreur réseau";
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, error: msg } : m))
        );
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }, [
    input,
    streaming,
    webSearch,
    autoRouting,
    messages,
    model,
    temperature,
    maxTokens,
    systemPrompt,
    runWebSearch,
    loadBalance,
    refreshMemory,
    toast,
  ]);

  // ── Envoi en mode agent (POST /api/apinex/agent, flux SSE événementiel) ──
  const sendAgentMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || streaming) return;

    setInput("");
    setMessages((prev) => [
      ...prev,
      { id: nextId(), role: "user", content: text },
    ]);

    // Historique de conversation (le serveur borne à 12 tours / 4 000 car)
    const history = messages
      .filter((m) => !m.error)
      .slice(-12)
      .map((m) => ({ role: m.role, content: m.content }));

    const assistantId = nextId();
    const startedAt = Date.now();
    setMessages((prev) => [
      ...prev,
      { id: assistantId, role: "assistant", content: "", agentTools: [] },
    ]);
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    // Mise à jour d'une carte outil dans la bulle assistant en cours
    const patchTool = (toolId: string, patch: Partial<AgentToolCard>) => {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId && m.agentTools
            ? {
                ...m,
                agentTools: m.agentTools.map((t) =>
                  t.id === toolId ? { ...t, ...patch } : t
                ),
              }
            : m
        )
      );
    };

    try {
      const res = await fetch("/api/apinex/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: text, history, temperature }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        const errMsg = data?.error?.message || `HTTP ${res.status}`;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, error: errMsg, latencyMs: Date.now() - startedAt }
              : m
          )
        );
        toast({ title: "Erreur agent", description: errMsg, variant: "destructive" });
        return;
      }

      // Parse du flux SSE d'events de l'agent (reader + buffer, « : ping » ignoré)
      const reader = res.body?.getReader();
      if (!reader) throw new Error("Flux indisponible");
      const decoder = new TextDecoder();
      let buffer = "";
      let acc = "";
      let streamError: { message: string } | null = null;
      let agentIterations = 0;
      let agentToolsUsedCount = 0;
      let agentNote: string | undefined;
      let agentArtifact: AgentArtifactMeta | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";
        for (const evt of events) {
          for (const line of evt.split("\n")) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue; // « : ping » et commentaires ignorés
            const dataStr = trimmed.slice(5).trim();
            if (!dataStr || dataStr === "[DONE]") continue;
            let json: Record<string, unknown>;
            try {
              json = JSON.parse(dataStr) as Record<string, unknown>;
            } catch {
              continue; // fragment non-JSON : ignoré
            }
            const type = json.type;
            if (
              type === "text" &&
              typeof json.content === "string" &&
              json.content.length > 0
            ) {
              // Texte d'une jambe : ajouté au message assistant en cours
              acc = acc ? `${acc}\n\n${json.content}` : json.content;
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, content: acc } : m))
              );
            } else if (type === "tool_start") {
              const toolId = typeof json.id === "string" ? json.id : nextId();
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        agentTools: [
                          ...(m.agentTools ?? []),
                          {
                            id: toolId,
                            name: typeof json.name === "string" ? json.name : "",
                            label: typeof json.label === "string" ? json.label : "Outil",
                            args: typeof json.args === "string" ? json.args : "{}",
                            status: "running" as const,
                          },
                        ],
                      }
                    : m
                )
              );
            } else if (type === "tool_end") {
              const toolId = typeof json.id === "string" ? json.id : "";
              patchTool(toolId, {
                status: json.ok === true ? "ok" : "error",
                elapsedMs:
                  typeof json.elapsedMs === "number" ? json.elapsedMs : undefined,
                preview:
                  typeof json.preview === "string"
                    ? json.preview.slice(0, 1500)
                    : undefined,
                error: typeof json.error === "string" ? json.error : undefined,
              });
            } else if (type === "artifact") {
              // Compte-rendu déposé sur l'étagère par le serveur (fin de run)
              const artifactId = typeof json.id === "string" ? json.id : "";
              if (artifactId) {
                agentArtifact = {
                  id: artifactId,
                  title:
                    typeof json.title === "string" ? json.title : "Compte-rendu d'agent",
                  kind: typeof json.kind === "string" ? json.kind : "compte-rendu",
                  charCount: typeof json.charCount === "number" ? json.charCount : 0,
                };
              }
            } else if (type === "done") {
              agentIterations =
                typeof json.iterations === "number" ? json.iterations : 0;
              agentToolsUsedCount = Array.isArray(json.toolsUsed)
                ? json.toolsUsed.length
                : 0;
              agentNote = typeof json.note === "string" ? json.note : undefined;
            } else if (type === "error") {
              streamError = {
                message:
                  typeof json.message === "string" ? json.message : "Erreur de l'agent",
              };
            }
          }
        }
      }

      if (streamError) {
        // Même chemin d'affichage d'erreur que le chat existant
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, error: streamError.message, latencyMs: Date.now() - startedAt }
              : m
          )
        );
        toast({
          title: "Erreur agent",
          description: streamError.message,
          variant: "destructive",
        });
        return;
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: acc || m.content,
                latencyMs: Date.now() - startedAt,
                agentMeta:
                  agentIterations > 0
                    ? {
                        iterations: agentIterations,
                        toolsUsedCount: agentToolsUsedCount,
                        note: agentNote,
                      }
                    : m.agentMeta,
                ...(agentArtifact ? { agentArtifact } : {}),
              }
            : m
        )
      );
      // La mémoire long terme est alimentée en arrière-plan par le serveur :
      // rafraîchissement différé du panneau (2,5 s, non bloquant), comme en
      // mode chat. L'étagère est rafraîchie en parallèle : le compte-rendu
      // a été déposé par le serveur à la fin du run.
      window.setTimeout(() => {
        void refreshMemory();
        void refreshShelf();
      }, 2500);
    } catch (err) {
      const aborted = err instanceof Error && err.name === "AbortError";
      if (!aborted) {
        const msg = err instanceof Error ? err.message : "Erreur réseau";
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, error: msg } : m))
        );
        toast({ title: "Erreur agent", description: msg, variant: "destructive" });
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }, [input, streaming, messages, temperature, refreshMemory, refreshShelf, toast]);

  // ── Dispatch envoi : mode agent ou chat classique (chemin inchangé) ──
  const handleSend = useCallback(() => {
    if (agentMode) void sendAgentMessage();
    else void sendMessage();
  }, [agentMode, sendAgentMessage, sendMessage]);

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const clearConversation = useCallback(() => {
    setMessages([]);
  }, []);

  // ── Rendu ──
  return (
    <div className="container max-w-7xl mx-auto p-4 md:p-6 space-y-6">
      {/* En-tête */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Zap className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold flex items-center gap-2">
              APInex Playground
              <Badge variant="outline" className="hidden sm:inline-flex">
                1 clé · 7 fournisseurs
              </Badge>
            </h1>
            <p className="text-sm text-muted-foreground">
              Tous les modèles + outils APInex via une clé unique, côté serveur.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              loadModels();
              loadBalance();
            }}
            disabled={modelsLoading || balanceLoading}
          >
            <RefreshCw
              className={`h-4 w-4 mr-1 ${modelsLoading || balanceLoading ? "animate-spin" : ""}`}
            />
            Actualiser
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href="https://apinex.bond/overview" target="_blank" rel="noreferrer">
              <ExternalLink className="h-4 w-4 mr-1" />
              Dashboard
            </a>
          </Button>
        </div>
      </div>

      {/* Alerte clé manquante */}
      {!keyPresent && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Clé API absente</AlertTitle>
          <AlertDescription>
            Ajoutez <code>APINEX_API_KEY</code> dans le fichier <code>.env</code> du serveur.
          </AlertDescription>
        </Alert>
      )}

      {/* Cartes stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10">
              <Wallet className="h-5 w-5 text-emerald-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Solde disponible</p>
              {balanceLoading ? (
                <Skeleton className="h-6 w-20 mt-1" />
              ) : (
                <p className="text-lg font-bold truncate">
                  {balance ? formatUsd(balance.balance_usd) : "—"}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10">
              <Coins className="h-5 w-5 text-amber-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Dépensé / Réservé</p>
              {balanceLoading ? (
                <Skeleton className="h-6 w-20 mt-1" />
              ) : (
                <p className="text-lg font-bold truncate">
                  {balance
                    ? `${formatUsd(balance.api_key?.spent_usd)} / ${formatUsd(balance.reserved_usd)}`
                    : "—"}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-500/10">
              <Activity className="h-5 w-5 text-violet-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Modèles actifs</p>
              {modelsLoading ? (
                <Skeleton className="h-6 w-20 mt-1" />
              ) : (
                <p className="text-lg font-bold truncate">
                  {models.length}
                  <span className="text-sm font-medium text-muted-foreground">
                    {" "}
                    dont {freeCount} gratuits
                  </span>
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Zone principale : chat + réglages */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chat */}
        <Card className="lg:col-span-2 flex flex-col">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Bot className="h-4 w-4" />
              Conversation
              {messages.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="ml-auto h-8 text-muted-foreground"
                  onClick={clearConversation}
                  disabled={streaming}
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  Effacer
                </Button>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col gap-4 pt-0">
            <div
              ref={scrollRef}
              className="flex-1 min-h-[320px] max-h-[520px] overflow-y-auto rounded-lg border bg-muted/20 p-4 space-y-4 scrollbar-thin"
            >
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center gap-2 py-12 text-muted-foreground">
                  <Zap className="h-8 w-8 opacity-40" />
                  <p className="text-sm">
                    Envoyez un message pour discuter avec{" "}
                    <span className="font-medium text-foreground">{model}</span>.
                  </p>
                  <p className="text-xs">
                    Les modèles <code className="text-foreground">free/*</code> fonctionnent
                    même avec un solde à 0 $.
                  </p>
                </div>
              ) : (
                messages.map((m) => (
                  <ChatBubble
                    key={m.id}
                    msg={m}
                    onSaveArtifact={(msg) => void saveMessageAsArtifact(msg)}
                    onDownloadArtifact={(id, title) => void downloadArtifact(id, title)}
                  />
                ))
              )}
              {searching && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground animate-pulse">
                  <Search className="h-4 w-4" />
                  Recherche web APInex en cours…
                </div>
              )}
            </div>

            {/* Saisie */}
            <div className="space-y-2">
              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Votre message… (Entrée pour envoyer, Maj+Entrée pour un saut de ligne)"
                rows={3}
                disabled={streaming}
                className="resize-none"
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Switch checked={webSearch} onCheckedChange={setWebSearch} id="websearch" />
                  <Label htmlFor="websearch" className="cursor-pointer flex items-center gap-1">
                    <Globe className="h-3.5 w-3.5" />
                    Recherche web
                  </Label>
                  <Badge variant="outline" className="text-[10px]">
                    ≈600 tokens / appel
                  </Badge>
                  <span className="inline-flex items-center gap-1">
                    <Switch checked={autoRouting} onCheckedChange={setAutoRouting} id="autorouting" />
                    <Label htmlFor="autorouting" className="cursor-pointer flex items-center gap-1">
                      Routage par complexité
                    </Label>
                  </span>
                  {autoRouting && input.trim().length > 3 && (() => {
                    const a = scoreQueryComplexity(input);
                    const meta = COMPLEXITY_TIER_META[a.tier];
                    return (
                      <Badge variant="secondary" className={`text-[10px] ${meta.badgeClass}`} title={meta.description}>
                        {meta.label} · score {a.score}/9
                      </Badge>
                    );
                  })()}
                </div>
                {streaming ? (
                  <Button variant="destructive" size="sm" onClick={stopStreaming}>
                    <Square className="h-4 w-4 mr-1" />
                    Arrêter
                  </Button>
                ) : (
                  <Button size="sm" onClick={handleSend} disabled={!input.trim() || searching}>
                    <Send className="h-4 w-4 mr-1" />
                    Envoyer
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Réglages */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Cpu className="h-4 w-4" />
                Modèle
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {modelsLoading ? (
                <Skeleton className="h-10 w-full" />
              ) : (
                <Select value={model} onValueChange={setModel}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Choisir un modèle" />
                  </SelectTrigger>
                  <SelectContent className="max-h-80">
                    {groupedModels.map(([provider, list]) => (
                      <SelectGroup key={provider}>
                        <SelectLabel>{provider}</SelectLabel>
                        {list.map((m) => (
                          <SelectItem key={m.id} value={m.id}>
                            <span className="flex items-center gap-2">
                              <span className="truncate max-w-[220px]">{m.id}</span>
                              {isFreeModel(m.id) ? (
                                <Badge className="text-[10px] px-1 py-0 h-4 bg-emerald-600 hover:bg-emerald-600">
                                  GRATUIT
                                </Badge>
                              ) : (
                                <span className="text-[10px] text-muted-foreground">
                                  ${m.dollarsPer1M}/1M
                                </span>
                              )}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {/* Mode agent : boucle bornée d'outils académiques déterministes */}
              <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Wrench className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <div className="min-w-0">
                    <Label htmlFor="agent-mode" className="text-sm cursor-pointer">
                      Mode agent
                    </Label>
                    <p className="text-[11px] text-muted-foreground leading-snug">
                      Outils académiques : OpenAlex, arXiv, HAL, DOI, champ, thèse
                    </p>
                  </div>
                </div>
                <Switch
                  checked={agentMode}
                  onCheckedChange={setAgentMode}
                  id="agent-mode"
                  aria-label="Mode agent (boucle bornée d'outils académiques)"
                />
              </div>
              {agentMode && (
                <p className="text-[11px] text-muted-foreground leading-snug">
                  Le mode agent utilise le fournisseur IA configuré de l'application (et non le
                  modèle APInex sélectionné). Boucle bornée : 6 jambes maximum, bilan final
                  garanti, température clampée à 0-1.
                </p>
              )}

              {selectedModel && (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border p-2">
                    <p className="text-muted-foreground">Prix</p>
                    <p className="font-semibold">
                      {isFreeModel(selectedModel.id)
                        ? "Gratuit"
                        : `$${selectedModel.dollarsPer1M} / 1M`}
                    </p>
                  </div>
                  <div className="rounded-lg border p-2">
                    <p className="text-muted-foreground">Contexte</p>
                    <p className="font-semibold">{selectedModel.contextWindow}</p>
                  </div>
                </div>
              )}

              <Separator />

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm">Température</Label>
                  <span className="text-sm font-medium">{temperature.toFixed(1)}</span>
                </div>
                <Slider
                  value={[temperature]}
                  onValueChange={(v) => setTemperature(v[0] ?? 0.7)}
                  min={0}
                  max={2}
                  step={0.1}
                />
              </div>

              <Separator />

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm">Tokens max (réponse)</Label>
                  <span className="text-sm font-medium">{maxTokens}</span>
                </div>
                <Slider
                  value={[maxTokens]}
                  onValueChange={(v) => setMaxTokens(v[0] ?? 1024)}
                  min={256}
                  max={4096}
                  step={128}
                />
                <p className="text-[11px] text-muted-foreground">
                  Limiter cette valeur réduit le temps de génération — utile sur les
                  modèles gratuits, souvent lents (30-60 s avant le premier token).
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Prompt système</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                placeholder="Optionnel — ex. : Tu es un assistant de recherche académique en urbanisme…"
                rows={5}
                className="resize-none text-sm"
              />
            </CardContent>
          </Card>

          {/* Mémoire long terme du doctorant */}
          <Card>
            <Collapsible open={memoryOpen} onOpenChange={setMemoryOpen}>
              <CardHeader className="pb-3">
                <CollapsibleTrigger asChild>
                  <button
                    type="button"
                    aria-expanded={memoryOpen}
                    className="flex w-full cursor-pointer items-center rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <CardTitle className="flex flex-1 items-center gap-2 text-base">
                      <Brain className="h-4 w-4" />
                      Mémoire du doctorant
                      <Badge
                        variant="secondary"
                        aria-label={`${memoryFacts.length} faits actifs`}
                      >
                        {memoryFacts.length}
                      </Badge>
                      <ChevronDown
                        className={`ml-auto h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                          memoryOpen ? "rotate-180" : ""
                        }`}
                      />
                    </CardTitle>
                  </button>
                </CollapsibleTrigger>
              </CardHeader>
              <CollapsibleContent>
                <CardContent className="space-y-3 pt-0">
                  <p className="text-xs text-muted-foreground">
                    Faits durables extraits des échanges IA et injectés dans les prochains
                    prompts. L'oubli est doux : rien n'est supprimé physiquement.
                  </p>

                  {/* Barre d'actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9 max-md:h-11"
                      onClick={() => refreshMemory()}
                      disabled={memoryLoading}
                    >
                      <RefreshCw
                        className={`h-4 w-4 mr-1 ${memoryLoading ? "animate-spin" : ""}`}
                      />
                      Rafraîchir
                    </Button>
                    {memoryFacts.length > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className={`h-9 max-md:h-11 ${
                          confirmForgetAll
                            ? "text-destructive hover:text-destructive"
                            : "text-muted-foreground"
                        }`}
                        onClick={() => void onForgetAllClick()}
                        disabled={memoryForgettingAll}
                        aria-label={
                          confirmForgetAll
                            ? "Confirmer l'oubli de tous les faits"
                            : "Tout oublier (confirmation requise)"
                        }
                      >
                        <Trash2 className="h-4 w-4 mr-1" />
                        {confirmForgetAll ? "Confirmer l'oubli ?" : "Tout oublier"}
                      </Button>
                    )}
                  </div>

                  {/* Saisie d'un fait manuel */}
                  <div className="flex items-center gap-2">
                    <Input
                      value={memoryFactInput}
                      onChange={(e) => setMemoryFactInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void addManualFact();
                        }
                      }}
                      maxLength={300}
                      placeholder="Ajouter un fait durable (sujet, méthode, préférence…)"
                      aria-label="Nouveau fait à mémoriser"
                      className="text-sm min-h-11 md:min-h-9"
                    />
                    <Button
                      size="sm"
                      className="h-9 shrink-0 max-md:h-11"
                      onClick={() => void addManualFact()}
                      disabled={memoryAdding || !memoryFactInput.trim()}
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Ajouter
                    </Button>
                  </div>

                  {/* Liste des faits actifs */}
                  {memoryFacts.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Aucun souvenir persisté pour l'instant.
                    </p>
                  ) : (
                    <div
                      role="list"
                      aria-label="Faits mémorisés"
                      className="max-h-48 overflow-y-auto rounded-lg border bg-muted/20 p-2 space-y-1 scrollbar-thin"
                    >
                      {memoryFacts.map((fact) => (
                        <div
                          key={fact.id}
                          role="listitem"
                          className="flex items-start gap-2 rounded-md px-2 py-1 hover:bg-muted/40"
                        >
                          <p className="flex-1 text-sm leading-snug break-words">
                            {fact.content}
                          </p>
                          {fact.source === "manuel" && (
                            <Badge
                              variant="outline"
                              className="mt-0.5 h-4 px-1 text-[10px] shrink-0"
                            >
                              manuel
                            </Badge>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive max-md:h-11 max-md:w-11"
                            onClick={() => void forgetOneFact(fact.id)}
                            disabled={memoryPendingId === fact.id}
                            aria-label="Oublier ce fait"
                            title="Oublier ce fait"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </CollapsibleContent>
            </Collapsible>
          </Card>

          {/* Étagère d'artefacts (candidat P4) : comptes-rendus d'agent + notes manuelles */}
          <Card>
            <Collapsible open={shelfOpen} onOpenChange={setShelfOpen}>
              <CardHeader className="pb-3">
                <CollapsibleTrigger asChild>
                  <button
                    type="button"
                    aria-expanded={shelfOpen}
                    className="flex w-full cursor-pointer items-center rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <CardTitle className="flex flex-1 items-center gap-2 text-base">
                      <FolderOpen className="h-4 w-4" />
                      Étagère d'artefacts
                      <Badge
                        variant="secondary"
                        aria-label={`${artifacts.length} artefacts`}
                      >
                        {artifacts.length}
                      </Badge>
                      <ChevronDown
                        className={`ml-auto h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                          shelfOpen ? "rotate-180" : ""
                        }`}
                      />
                    </CardTitle>
                  </button>
                </CollapsibleTrigger>
              </CardHeader>
              <CollapsibleContent>
                <CardContent className="space-y-3 pt-0">
                  <p className="text-xs text-muted-foreground">
                    Documents déposés par l'agent (compte-rendu déterministe de chaque recherche à
                    outils) et notes manuelles. Téléchargeables en .md ; plafond de 100 artefacts —
                    au-delà, les plus anciens sont retirés.
                  </p>

                  {/* Barre d'actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9 max-md:h-11"
                      onClick={() => refreshShelf()}
                      disabled={shelfLoading}
                    >
                      <RefreshCw
                        className={`h-4 w-4 mr-1 ${shelfLoading ? "animate-spin" : ""}`}
                      />
                      Rafraîchir
                    </Button>
                    {artifacts.length > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className={`h-9 max-md:h-11 ${
                          confirmDeleteAllArtifacts
                            ? "text-destructive hover:text-destructive"
                            : "text-muted-foreground"
                        }`}
                        onClick={() => void onDeleteAllArtifactsClick()}
                        aria-label={
                          confirmDeleteAllArtifacts
                            ? "Confirmer la suppression de tous les artefacts"
                            : "Tout supprimer (confirmation requise)"
                        }
                      >
                        <Trash2 className="h-4 w-4 mr-1" />
                        {confirmDeleteAllArtifacts ? "Confirmer la suppression ?" : "Tout supprimer"}
                      </Button>
                    )}
                  </div>

                  {/* Saisie d'une note manuelle */}
                  <div className="space-y-2">
                    <Input
                      value={artifactTitleInput}
                      onChange={(e) => setArtifactTitleInput(e.target.value)}
                      maxLength={120}
                      placeholder="Titre (optionnel — dérivé du contenu si vide)"
                      aria-label="Titre du nouvel artefact"
                      className="text-sm min-h-11 md:min-h-9"
                    />
                    <Textarea
                      value={artifactContentInput}
                      onChange={(e) => setArtifactContentInput(e.target.value)}
                      rows={3}
                      placeholder="Contenu de la note (bibliographie, observation, idée…)"
                      aria-label="Contenu du nouvel artefact"
                      className="text-sm resize-none"
                    />
                    <Button
                      size="sm"
                      className="h-9 max-md:h-11"
                      onClick={() => void addManualArtifact()}
                      disabled={artifactAdding || !artifactContentInput.trim()}
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Ajouter à l'étagère
                    </Button>
                  </div>

                  {/* Liste des artefacts */}
                  {artifacts.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Étagère vide — lancez une recherche en mode agent pour y déposer un
                      compte-rendu, ou ajoutez une note manuelle.
                    </p>
                  ) : (
                    <div
                      role="list"
                      aria-label="Artefacts déposés"
                      className="max-h-72 overflow-y-auto rounded-lg border bg-muted/20 p-2 space-y-2 scrollbar-thin"
                    >
                      {artifacts.map((artifact) => (
                        <div
                          key={artifact.id}
                          role="listitem"
                          className="rounded-md border bg-background p-2 space-y-2"
                        >
                          <div className="flex items-start gap-2 min-w-0">
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium leading-snug break-words">
                                {artifact.title}
                              </p>
                              <p className="text-[10px] text-muted-foreground mt-0.5">
                                {artifact.kind} · {artifact.charCount.toLocaleString("fr-FR")} car. ·{" "}
                                {new Date(artifact.createdAt).toLocaleString("fr-FR")}
                              </p>
                            </div>
                            <Badge
                              variant={artifact.source === "agent" ? "secondary" : "outline"}
                              className="h-4 px-1 text-[10px] shrink-0 mt-0.5"
                            >
                              {artifact.source}
                            </Badge>
                          </div>
                          {previewArtifactId === artifact.id && (
                            <pre
                              className="text-[10px] leading-snug font-mono whitespace-pre-wrap break-words max-h-48 overflow-y-auto rounded-md bg-muted/40 border p-2 scrollbar-thin"
                              aria-live="polite"
                            >
                              {previewLoadingId === artifact.id && !artifactPreviews[artifact.id]
                                ? "chargement de l'aperçu…"
                                : artifactPreviews[artifact.id] || "aperçu indisponible"}
                            </pre>
                          )}
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground max-md:h-11 max-md:w-11"
                              onClick={() => void toggleArtifactPreview(artifact.id)}
                              aria-label={
                                previewArtifactId === artifact.id
                                  ? "Masquer l'aperçu de l'artefact"
                                  : "Afficher l'aperçu de l'artefact"
                              }
                              title={previewArtifactId === artifact.id ? "Masquer l'aperçu" : "Aperçu"}
                            >
                              <ChevronDown
                                className={`h-4 w-4 transition-transform ${
                                  previewArtifactId === artifact.id ? "rotate-180" : ""
                                }`}
                              />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground max-md:h-11 max-md:w-11"
                              onClick={() => void downloadArtifact(artifact.id, artifact.title)}
                              disabled={artifactDownloadingId === artifact.id}
                              aria-label="Télécharger l'artefact (.md)"
                              title="Télécharger (.md)"
                            >
                              <Download className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive max-md:h-11 max-md:w-11"
                              onClick={() => void deleteOneArtifact(artifact.id)}
                              disabled={artifactPendingId === artifact.id}
                              aria-label="Supprimer cet artefact"
                              title="Supprimer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </CollapsibleContent>
            </Collapsible>
          </Card>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// Bulle de message
// ═══════════════════════════════════════════════════════════

function ChatBubble({
  msg,
  onSaveArtifact,
  onDownloadArtifact,
}: {
  msg: ChatMsg;
  onSaveArtifact?: (msg: ChatMsg) => void;
  onDownloadArtifact?: (id: string, title: string) => void;
}) {
  const isUser = msg.role === "user";
  return (
    <div className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}>
      {!isUser && (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
          <Bot className="h-4 w-4 text-primary" />
        </div>
      )}
      <div
        className={`max-w-[85%] rounded-xl px-4 py-3 text-sm space-y-2 ${
          isUser
            ? "bg-primary text-primary-foreground"
            : "bg-background border"
        }`}
      >
        {msg.error ? (
          <div className="flex items-start gap-2 text-destructive">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
            <div>
              <p className="font-medium">Échec de la requête</p>
              <p className="text-xs mt-0.5">{msg.error}</p>
            </div>
          </div>
        ) : isUser ? (
          <div className="space-y-1.5">
            <p className="whitespace-pre-wrap">{msg.content}</p>
            {msg.complexity && (
              <Badge
                variant="secondary"
                className={`text-[10px] bg-primary-foreground/15 text-primary-foreground border-0`}
                title={msg.complexity.rationale}
              >
                {COMPLEXITY_TIER_META[msg.complexity.tier].label} · score {msg.complexity.score}/9
              </Badge>
            )}
          </div>
        ) : (
          <div className="space-y-2 break-words [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-2 [&_code]:text-xs">
            {msg.content ? (
              <ReactMarkdown>{msg.content}</ReactMarkdown>
            ) : (
              <span className="inline-flex items-center gap-1 text-muted-foreground animate-pulse">
                <Clock3 className="h-3.5 w-3.5" />
                génération…
              </span>
            )}
          </div>
        )}

        {/* Cartes d'outils de l'agent */}
        {msg.agentTools && msg.agentTools.length > 0 && (
          <div className="space-y-2">
            {msg.agentTools.map((tool) => (
              <Card key={tool.id} className="border-muted bg-muted/40">
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-medium min-w-0">
                    {tool.status === "running" ? (
                      <Loader2
                        className="h-3.5 w-3.5 shrink-0 animate-spin text-primary"
                        aria-hidden="true"
                      />
                    ) : tool.status === "ok" ? (
                      <CheckCircle2
                        className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                        aria-hidden="true"
                      />
                    ) : (
                      <XCircle
                        className="h-3.5 w-3.5 shrink-0 text-destructive"
                        aria-hidden="true"
                      />
                    )}
                    <span className="truncate">{tool.label}</span>
                    <code
                      className="hidden sm:inline max-w-[180px] truncate text-[10px] font-mono text-muted-foreground"
                      title={tool.args}
                    >
                      {tool.args}
                    </code>
                    <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                      {tool.status === "running"
                        ? "en cours…"
                        : typeof tool.elapsedMs === "number"
                          ? `${(tool.elapsedMs / 1000).toFixed(1)} s`
                          : tool.status === "ok"
                            ? "terminé"
                            : "échec"}
                    </span>
                  </div>
                  {tool.status !== "running" && (tool.error || tool.preview) && (
                    <pre
                      className={`text-[10px] leading-snug font-mono whitespace-pre-wrap break-words max-h-32 overflow-y-auto rounded-md bg-background border p-2 scrollbar-thin ${
                        tool.error ? "text-destructive" : "text-muted-foreground"
                      }`}
                    >
                      {tool.error || tool.preview}
                    </pre>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Badge final de l'agent */}
        {msg.agentMeta && (
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="secondary"
              className="text-[10px]"
              title={msg.agentMeta.note || undefined}
            >
              Agent : {msg.agentMeta.iterations}{' '}
              {msg.agentMeta.iterations > 1 ? "itérations" : "itération"}
              {' · '}
              {msg.agentMeta.toolsUsedCount === 0
                ? "aucun appel d'outil"
                : msg.agentMeta.toolsUsedCount === 1
                  ? "1 appel d'outil"
                  : `${msg.agentMeta.toolsUsedCount} appels d'outils`}
            </Badge>
            {msg.agentMeta.note && (
              <span className="text-[10px] text-muted-foreground leading-snug">
                {msg.agentMeta.note}
              </span>
            )}
          </div>
        )}

        {/* Artefact déposé sur l'étagère par ce run (carte) */}
        {msg.agentArtifact && onDownloadArtifact && (
          <Card className="border-muted bg-muted/40">
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium min-w-0">
                <FileText className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate" title={msg.agentArtifact.title}>
                  {msg.agentArtifact.title}
                </span>
                <Badge variant="outline" className="h-4 px-1 text-[10px] shrink-0">
                  {msg.agentArtifact.kind}
                </Badge>
                <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                  {msg.agentArtifact.charCount.toLocaleString("fr-FR")} car.
                </span>
              </div>
              <p className="text-[10px] text-muted-foreground leading-snug">
                Compte-rendu déposé sur l'étagère d'artefacts (panneau de droite).
              </p>
              <Button
                variant="outline"
                size="sm"
                className="h-8 max-md:h-10 text-xs"
                onClick={() => {
                  if (msg.agentArtifact) {
                    onDownloadArtifact(msg.agentArtifact.id, msg.agentArtifact.title);
                  }
                }}
              >
                <Download className="h-3.5 w-3.5 mr-1" />
                Télécharger (.md)
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Sources web */}
        {msg.sources && msg.sources.length > 0 && (
          <div className="rounded-lg bg-muted/60 p-2 space-y-1">
            <p className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
              <Globe className="h-3 w-3" />
              Sources web ({msg.sources.length})
            </p>
            <ul className="space-y-0.5">
              {msg.sources.map((s, i) => (
                <li key={`${s.url}-${i}`} className="text-[11px] truncate">
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="underline hover:text-primary"
                  >
                    [{i + 1}] {s.title || s.url}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Méta */}
        {!isUser && !msg.error && (msg.model || msg.latencyMs) && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
            {msg.model && <span>{msg.model}</span>}
            {typeof msg.tokens === "number" && <span>{msg.tokens} tokens</span>}
            {typeof msg.costTokens === "number" && (
              <Badge variant="outline" className="text-[10px] h-4 px-1">
                {msg.costTokens === 0 ? "coût 0 token" : `${msg.costTokens} tokens APInex`}
              </Badge>
            )}
            {typeof msg.latencyMs === "number" && <span>{(msg.latencyMs / 1000).toFixed(1)} s</span>}
          </div>
        )}

        {/* Enregistrer ce message comme artefact (étagère, messages achevés) */}
        {!isUser &&
          !msg.error &&
          msg.content &&
          typeof msg.latencyMs === "number" &&
          onSaveArtifact && (
            <div className="flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                className="h-7 max-md:h-9 px-2 text-[10px] text-muted-foreground hover:text-foreground"
                onClick={() => onSaveArtifact(msg)}
                aria-label="Enregistrer ce message comme artefact"
                title="Enregistrer comme artefact"
              >
                <Save className="h-3 w-3 mr-1" />
                Enregistrer comme artefact
              </Button>
            </div>
          )}
      </div>
      {isUser && (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary">
          <User className="h-4 w-4" />
        </div>
      )}
    </div>
  );
}
