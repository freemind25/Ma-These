// ═══════════════════════════════════════════════════════════════
// Ma Thèse — GET /api/quota-status
// État des services externes (quotas) utilisés par la recherche et
// la reproduction : GitHub (lecture de dépôts P3-12), OpenAlex et
// CrossRef (recherche académique, mécanisme de repli A.2).
// HONNÊTETÉ : chaque sonde est bornée (timeout 8 s), un échec est
// signalé comme tel (jamais « opérationnel » par défaut). Le point
// d'accès rate_limit de GitHub ne consomme PAS le quota core.
// Cache mémoire 60 s pour éviter de marteler les sondes.
// Serveur uniquement (fetch sortant + process.env).
// ═══════════════════════════════════════════════════════════════

import { NextRequest } from "next/server";

// ─── Types ──────────────────────────────────────────────────────

export interface QuotaServiceStatus {
  provider: "github" | "openalex" | "crossref";
  ok: boolean;
  /** "token" si un jeton d'environnement a été utilisé, sinon "anonymous" */
  authMode?: "token" | "anonymous";
  quota?: { limit: number; used: number; remaining: number; resetInMin?: number };
  note: string;
  latencyMs: number;
}

interface CacheEntry {
  checkedAt: string;
  services: QuotaServiceStatus[];
  expiresAt: number;
}

const CACHE_TTL_MS = 60_000;
const PROBE_TIMEOUT_MS = 8_000;
let cache: CacheEntry | null = null;

// ─── Sondes ─────────────────────────────────────────────────────

async function probeGitHub(): Promise<QuotaServiceStatus> {
  const started = Date.now();
  const token = (
    process.env.GITHUB_REPO_TOKEN ||
    process.env.GITHUB_TOKEN ||
    ""
  ).trim();
  const authMode: "token" | "anonymous" = token ? "token" : "anonymous";
  try {
    // rate_limit : appel léger, hors quota core.
    const res = await fetch("https://api.github.com/rate_limit", {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "ThesisFrame/1.0 (quota probe)",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    if (!res.ok) {
      return {
        provider: "github",
        ok: false,
        authMode,
        note:
          res.status === 401
            ? "jeton GitHub invalide ou expiré — lecture de dépôts en repli anonyme dégradée"
            : `HTTP ${res.status}`,
        latencyMs: Date.now() - started,
      };
    }
    const data = (await res.json()) as {
      resources?: { core?: { limit: number; used: number; remaining: number; reset: number } };
    };
    const core = data.resources?.core;
    if (!core) {
      return {
        provider: "github",
        ok: false,
        authMode,
        note: "réponse rate_limit inattendue (pas de ressources core)",
        latencyMs: Date.now() - started,
      };
    }
    const resetInMin = Math.max(0, Math.round((core.reset * 1000 - Date.now()) / 60_000));
    return {
      provider: "github",
      ok: core.remaining > 0,
      authMode,
      quota: { limit: core.limit, used: core.used, remaining: core.remaining, resetInMin },
      note:
        core.remaining > 0
          ? `${core.remaining}/${core.limit} requêtes restantes${resetInMin !== undefined ? ` · réinitialisation dans ~${resetInMin} min` : ""}`
          : "quota épuisé — attendre la réinitialisation (lecture de dépôts dégradée)",
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    return {
      provider: "github",
      ok: false,
      authMode,
      note: `injoignable : ${err instanceof Error ? err.message : "erreur réseau"}`,
      latencyMs: Date.now() - started,
    };
  }
}

async function probeOpenAlex(): Promise<QuotaServiceStatus> {
  const started = Date.now();
  // Sonde alignée sur la bibliothèque openalex.ts : la clé est passée en
  // query param quand elle est configurée — la sonde reflète alors le
  // quota DÉDIÉ réellement utilisé par les recherches (sinon elle testerait
  // le pool anonyme partagé et afficherait un repli alors que les
  // recherches authentifiées fonctionnent).
  const apiKey = (process.env.OPENALEX_API_KEY || "").trim();
  const probeUrl = new URL("https://api.openalex.org/works");
  probeUrl.searchParams.set("per-page", "1");
  if (apiKey) probeUrl.searchParams.set("api_key", apiKey);
  try {
    const res = await fetch(probeUrl.toString(), {
      headers: { "User-Agent": "ThesisFrame/1.0 (quota probe)" },
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    if (res.status === 429) {
      return {
        provider: "openalex",
        ok: false,
        note: apiKey
          ? "quota de la clé épuisé pour aujourd'hui — repli automatique CrossRef + HAL actif (A.2)"
          : "quota quotidien épuisé — repli automatique CrossRef + HAL actif (A.2)",
        latencyMs: Date.now() - started,
      };
    }
    if (!res.ok) {
      const invalidKey = apiKey && (res.status === 401 || res.status === 403);
      return {
        provider: "openalex",
        ok: false,
        note: invalidKey
          ? `clé refusée (HTTP ${res.status}) — vérifiez OPENALEX_API_KEY ; repli CrossRef + HAL actif`
          : `HTTP ${res.status} — repli CrossRef + HAL si la recherche échoue`,
        latencyMs: Date.now() - started,
      };
    }
    const remaining = res.headers.get("X-RateLimit-Remaining");
    if (apiKey) {
      return {
        provider: "openalex",
        ok: true,
        note: remaining
          ? `opérationnel (clé authentifiée) · ~${remaining} requêtes restantes aujourd'hui`
          : "opérationnel (clé authentifiée — quota dédié)",
        latencyMs: Date.now() - started,
      };
    }
    return {
      provider: "openalex",
      ok: true,
      note: remaining
        ? `opérationnel (anonyme) · ~${remaining} requêtes restantes`
        : "opérationnel (anonyme) — repli CrossRef + HAL si quota atteint",
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    return {
      provider: "openalex",
      ok: false,
      note: `injoignable : ${err instanceof Error ? err.message : "erreur réseau"}`,
      latencyMs: Date.now() - started,
    };
  }
}

async function probeCrossRef(): Promise<QuotaServiceStatus> {
  const started = Date.now();
  try {
    const res = await fetch("https://api.crossref.org/heartbeat", {
      headers: { "User-Agent": "ThesisFrame/1.0 (quota probe)" },
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    if (!res.ok) {
      return {
        provider: "crossref",
        ok: false,
        note: `HTTP ${res.status}`,
        latencyMs: Date.now() - started,
      };
    }
    const data = (await res.json()) as { "overall-status"?: string };
    const alive = data["overall-status"] === "ok";
    return {
      provider: "crossref",
      ok: alive,
      note: alive
        ? "opérationnel — source de repli de la recherche académique"
        : `statut : ${data["overall-status"] ?? "inconnu"}`,
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    return {
      provider: "crossref",
      ok: false,
      note: `injoignable : ${err instanceof Error ? err.message : "erreur réseau"}`,
      latencyMs: Date.now() - started,
    };
  }
}

// ─── Handler ────────────────────────────────────────────────────

export async function GET(_request: NextRequest) {
  if (cache && Date.now() < cache.expiresAt) {
    return Response.json({ checkedAt: cache.checkedAt, cached: true, services: cache.services });
  }
  const [github, openalex, crossref] = await Promise.allSettled([
    probeGitHub(),
    probeOpenAlex(),
    probeCrossRef(),
  ]);
  const services: QuotaServiceStatus[] = [
    github.status === "fulfilled"
      ? github.value
      : {
          provider: "github",
          ok: false,
          note: "sonde en échec",
          latencyMs: 0,
        },
    openalex.status === "fulfilled"
      ? openalex.value
      : { provider: "openalex", ok: false, note: "sonde en échec", latencyMs: 0 },
    crossref.status === "fulfilled"
      ? crossref.value
      : { provider: "crossref", ok: false, note: "sonde en échec", latencyMs: 0 },
  ];
  cache = { checkedAt: new Date().toISOString(), services, expiresAt: Date.now() + CACHE_TTL_MS };
  return Response.json({ checkedAt: cache.checkedAt, cached: false, services });
}
