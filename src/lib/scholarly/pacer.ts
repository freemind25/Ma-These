// ═══════════════════════════════════════════════════════════════
// Ma Thèse — Porte séquentielle par hôte (pacing outbound)
// Inspirée du gate NCBI de l'agent de recherche Feynman (MIT,
// extensions/research-tools/ncbi-rate-limit.ts) — pattern adapté :
//   • le délai est mesuré au DÉMARRAGE réel de chaque requête, pas à la
//     réservation — mesurer au moment où le tour arrive évite qu'un
//     tick long n'accumule des réservations en retard qui exploseraient
//     ensuite toutes en même temps ;
//   • la file ne porte QUE les attentes, jamais les requêtes — une
//     requête lente ou échouée ne peut pas retarder les démarrages
//     suivants (les appels se chevauchent sur le fil, seul le départ
//     est espacé) ;
//   • le gap dépend de la requête elle-même (clé API présente dans
//     l'URL ou non), pas de l'environnement — un appelant sans clé reste
//     cadencé au débit anonyme.
// Objectif : éviter les 429 quand plusieurs libellés savants sont
// appelés en parallèle dans un même tour (citation-check interroge
// jusqu'à 9 registres par citation, batchs concurrents).
// ═══════════════════════════════════════════════════════════════

/**
 * Gaps par hôte — valeurs empiriques, volontairement sous les plafonds
 * publiés (cf. Feynman : 400 ms anonyme laissait passer une rafale, car
 * deux départs peuvent tomber dans une même seconde glissante).
 * anon = sans clé API ; keyed = clé présente dans l'URL.
 */
export const SCHOLARLY_HOST_GAPS_MS: Record<string, { anon: number; keyed: number }> = {
  // NCBI E-utilities : 3 req/s/IP sans clé, 10 req/s avec clé
  "eutils.ncbi.nlm.nih.gov": { anon: 500, keyed: 125 },
  "pmc.ncbi.nlm.nih.gov": { anon: 500, keyed: 125 },
  // Semantic Scholar : pool partagé — 429 fréquents sans clé dédiée
  "api.semanticscholar.org": { anon: 1_200, keyed: 150 },
  // Crossref : polite pool (mailto) — 50 req/s théorique MAIS les IP partagées
  // se font throtller bien avant (constaté : 429 après ~3 requêtes rapprochées
  // sur une IP de sandbox) — d'où un gap empirique prudent
  "api.crossref.org": { anon: 1_000, keyed: 300 },
  // OpenAlex : 100 000 req/j (10 req/s en burst) — le client dédié a déjà
  // un backoff ; le pacer ne fait qu'espacer les départs
  "api.openalex.org": { anon: 120, keyed: 100 },
  // Europe PMC REST (EBI)
  "www.ebi.ac.uk": { anon: 400, keyed: 100 },
  "www.europepmc.org": { anon: 400, keyed: 100 },
  // DataCite / Zenodo / Unpaywall / ORCID — pas de plafond dur publié,
  // gap de courtoisie
  "api.datacite.org": { anon: 300, keyed: 100 },
  "doi.org": { anon: 300, keyed: 100 },
  "api.zenodo.org": { anon: 400, keyed: 100 },
  "api.unpaywall.org": { anon: 400, keyed: 100 },
  "pub.orcid.org": { anon: 400, keyed: 100 },
  // arXiv (Atom) : plafond officiel de courtoisie ≈ 1 req / 3 s
  "export.arxiv.org": { anon: 1_000, keyed: 1_000 },
};

/** Override global optionnel (déploiements derrière IP partagée) : SCHOLARLY_MIN_GAP_MS */
function globalOverrideMs(): number | undefined {
  const override = Number(process.env.SCHOLARLY_MIN_GAP_MS);
  return Number.isFinite(override) && override >= 0 ? override : undefined;
}

/** Gap applicable à cette URL : override env > clé API > anonyme. */
export function hostGapMs(url: URL): number {
  const override = globalOverrideMs();
  if (override !== undefined) return override;
  const gap = SCHOLARLY_HOST_GAPS_MS[url.hostname];
  if (!gap) return 0;
  const hasKey = url.searchParams.has("api_key") || url.searchParams.has("apikey");
  return hasKey ? gap.keyed : gap.anon;
}

// Chaîne de waits partagée par hôte — ne contient que les attentes.
const chains = new Map<string, Promise<void>>();
const lastStartedAt = new Map<string, number>();

function chainFor(host: string): { chain: Promise<void>; startedAt: number } {
  return {
    chain: chains.get(host) ?? Promise.resolve(),
    startedAt: lastStartedAt.get(host) ?? Number.NEGATIVE_INFINITY,
  };
}

/**
 * Cadence le DÉMARRAGE de `start()` pour l'hôte de `url`.
 * Hôtes inconnus : pas de gap (comportement inchangé).
 * Le gap est mesuré depuis le départ RÉEL du précédent, lu quand le tour
 * arrive — cf. commentaire d'en-tête.
 */
export function withHostRateLimit<T>(url: URL, start: () => Promise<T>): Promise<T> {
  const gap = hostGapMs(url);
  if (gap <= 0) return start();
  const host = url.hostname;
  const { chain, startedAt } = chainFor(host);
  const slot = chain.then(async () => {
    const wait = startedAt + gap - performance.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastStartedAt.set(host, performance.now());
  });
  // La chaîne ne retient que le wait — pas la requête (qui court sur la
  // branche ci-dessous). Une requête lente n'empêche pas le départ suivant.
  chains.set(host, slot);
  return slot.then(start);
}

/** Commodity : variante qui accepte une chaîne d'URL. */
export function withHostRateLimitUrl<T>(url: string, start: () => Promise<T>): Promise<T> {
  try {
    return withHostRateLimit(new URL(url), start);
  } catch {
    return start();
  }
}

/** Seam de test : réinitialise les horaires enregistrés. */
export function resetHostRateLimitsForTests(): void {
  chains.clear();
  lastStartedAt.clear();
}
