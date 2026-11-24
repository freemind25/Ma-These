"use client";

// ═══════════════════════════════════════════════════════════════
// Ma Thèse — Badges d'état des services externes (quotas)
// Sonde GET /api/quota-status (cache serveur 60 s) : GitHub (lecture
// de dépôts), OpenAlex, CrossRef. Honnêteté : un service injoignable
// ou épuisé est affiché comme tel, jamais masqué.
// ═══════════════════════════════════════════════════════════════

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

interface QuotaServiceStatus {
  provider: "github" | "openalex" | "crossref";
  ok: boolean;
  authMode?: "token" | "anonymous";
  quota?: { limit: number; used: number; remaining: number; resetInMin?: number };
  note: string;
  latencyMs: number;
}

interface QuotaStatusResponse {
  checkedAt: string;
  cached: boolean;
  services: QuotaServiceStatus[];
}

const LABELS: Record<QuotaServiceStatus["provider"], string> = {
  github: "GitHub",
  openalex: "OpenAlex",
  crossref: "CrossRef",
};

function badgeClasses(ok: boolean, hasData: boolean): string {
  if (!hasData) return "border-border bg-muted text-muted-foreground";
  if (ok) return "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-emerald-300";
  return "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-300";
}

export function ServiceQuotaBadges() {
  const [data, setData] = useState<QuotaStatusResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const res = await fetch("/api/quota-status", { signal: AbortSignal.timeout(15_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setData((await res.json()) as QuotaStatusResponse);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label="État des services externes">
      {failed && (
        <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-300">
          État des services indisponible
        </span>
      )}
      {(data?.services ?? []).map((s) => (
        <span
          key={s.provider}
          title={`${s.note}${s.latencyMs ? ` (${s.latencyMs} ms)` : ""}`}
          className={`inline-flex max-w-full items-center gap-1 truncate rounded-md border px-2 py-0.5 text-[11px] ${badgeClasses(s.ok, true)}`}
        >
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${s.ok ? "bg-emerald-500" : "bg-amber-500"}`}
            aria-hidden="true"
          />
          <span className="font-medium">{LABELS[s.provider]}</span>
          <span className="truncate opacity-80">
            {s.provider === "github" && s.authMode === "token" ? "· jeton" : ""}
            {s.provider === "github" && s.authMode !== "token" ? "· anonyme" : ""}
            {" · "}
            {s.ok && s.provider === "github" && s.quota
              ? `${s.quota.remaining}/${s.quota.limit} req${s.quota.resetInMin !== undefined ? ` · ~${s.quota.resetInMin} min` : ""}`
              : s.ok
                ? "opérationnel"
                : s.provider === "openalex"
                  ? "repli CrossRef/HAL"
                  : "dégradé"}
          </span>
        </span>
      ))}
      {!data && !failed && (
        <span className="text-[11px] text-muted-foreground">État des services…</span>
      )}
      <button
        type="button"
        onClick={() => void load()}
        disabled={loading}
        className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
        aria-label="Rafraîchir l'état des services"
        title="Rafraîchir l'état des services"
      >
        <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
      </button>
    </div>
  );
}
