// ═══════════════════════════════════════════════════════════════
// Ma Thèse — Client HTTP commun aux registres académiques (v1.11.0)
// Serveur uniquement — jamais importer côté client.
// v1.11.0 : pacing outbound systématique — chaque requête passe par la
// porte séquentielle par hôte (scholarly/pacer.ts, pattern Feynman) pour
// éviter les 429 quand plusieurs registres sont interrogés en parallèle.
// ═══════════════════════════════════════════════════════════════

import { withHostRateLimitUrl } from "./pacer";

/** UA de l'application — identifie Ma Thèse auprès des registres (polite pool) */
export const SCHOLARLY_UA = "MaThese/1.10 (mailto:contact@mathese.app)";

/**
 * GET JSON avec timeout — null si HTTP != 2xx, réseau indisponible ou erreur de parsing.
 * Les registres académiques (DataCite, ORCID, Unpaywall) sont sondés et répondent
 * correctement à Node fetch (undici) — pas besoin de gatewayFetch (contrairement
 * à codecraftapi, cf. src/lib/ai/gateway-fetch.ts).
 */
export async function scholarlyJsonFetch<T>(
  url: string,
  options: { timeoutMs?: number; accept?: string } = {}
): Promise<T | null> {
  const { timeoutMs = 15_000, accept = "application/json" } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    // Pacing par hôte : espace les DÉMARRAGES (cf. pacer.ts) — le timeout
    // couvre l'ensemble attente + requête, d'où un délai légèrement majoré
    // en cas de burst ; c'est voulu (mieux vaut attendre qu'un 429).
    const res = await withHostRateLimitUrl(url, () =>
      fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent": SCHOLARLY_UA,
          Accept: accept,
        },
      })
    );
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * GET texte (XML SRU…) avec timeout — null si HTTP != 2xx, réseau indisponible.
 */
export async function scholarlyTextFetch(
  url: string,
  options: { timeoutMs?: number; accept?: string } = {}
): Promise<string | null> {
  const { timeoutMs = 15_000, accept = "application/xml, text/xml;q=0.9, */*;q=0.8" } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await withHostRateLimitUrl(url, () =>
      fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent": SCHOLARLY_UA,
          Accept: accept,
        },
      })
    );
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Normalise un DOI : retire le préfixe https://doi.org/, la casse est conservée */
export function normalizeDoi(doi: string): string {
  return doi.replace(/^https?:\/\/doi\.org\//i, "").trim();
}

/** Heuristique : la chaîne ressemble-t-elle à un ORCID iD (0000-0002-1825-0097) ? */
export function looksLikeOrcidId(value: string): boolean {
  return /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(value.trim().toUpperCase());
}
