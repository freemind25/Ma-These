// ═══════════════════════════════════════════════════════════════
// ThesisFrame — Contexte de dépôt GitHub de référence (P3-12)
// (inspiration : agent Feynman, MIT — « read the reference repo
// before reimplementing » : l'implémentation officielle prime sur
// les suppositions d'un plan LLM)
// ═══════════════════════════════════════════════════════════════
// Quand l'article fourni possède un dépôt GitHub officiel, le pipeline
// de reproduction s'en nourrit AVANT de planifier :
//   • arborescence (arbre Git récursif, plafonné) ;
//   • README (décodé base64, plafonné) ;
//   • extraits des fichiers clés (train/model/main/config/requirements)
//     via raw.githubusercontent.com, chacun et le total plafonnés.
// HONNÊTETÉ : tout échec réseau/authentification est renvoyé comme
// status "unavailable" avec son motif — le pipeline continue SANS le
// dépôt et le signale (aucune prétention d'avoir lu ce qui n'a pas
// été lu). AUTHENTIFICATION : un jeton GitHub facultatif est lu depuis
// l'environnement (GITHUB_REPO_TOKEN, sinon GITHUB_TOKEN) et envoyé via
// Authorization: Bearer — quota authentifié (5 000 req/h, dépôts
// privés accessibles au jeton inclus) ; sans jeton, repli anonyme
// (60 req/h). Chaque demande reste bornée par des timeouts courts.
// Serveur uniquement (fetch sortant + Buffer + process.env).
// ═══════════════════════════════════════════════════════════════

// ── Types ────────────────────────────────────────────────────────

export interface RepoKeyFile {
  path: string;
  /** extrait plafonné du fichier */
  content: string;
  truncated: boolean;
}

export interface RepoContext {
  status: "ok" | "unavailable";
  /** owner/repo@branche */
  label?: string;
  /** arborescence plafonnée (une ligne par chemin) */
  structure?: string;
  readme?: string;
  keyFiles?: RepoKeyFile[];
  stats?: { filesListed: number; keyFilesFetched: number; charsTotal: number };
  /** "token" si un jeton d'environnement a été utilisé, sinon "anonymous" */
  authMode?: "token" | "anonymous";
  /** motif honnête si unavailable */
  note?: string;
  latencyMs: number;
}

export interface ParsedRepo {
  owner: string;
  repo: string;
  branch?: string;
}

// ── Plafonds ─────────────────────────────────────────────────────

const TREE_MAX_ENTRIES = 120;
const README_MAX_CHARS = 6_000;
const KEY_FILE_MAX_CHARS = 8_000;
const KEY_FILES_TOTAL_MAX = 32_000;
const KEY_FILES_MAX_COUNT = 5;
const FETCH_TIMEOUT_MS = 15_000;

/** Fichiers prioritaires pour comprendre une reproduction (racine ou ~1 niveau). */
const KEY_FILE_PATTERN =
  /^(train|model|main|run|evaluate|config|requirements|network|dataset|data_loader|dataloader|utils)\.(py|ya?ml|txt)$/i;

// ── Parsing d'URL ────────────────────────────────────────────────

/**
 * Accepte les formes :
 *   https://github.com/{owner}/{repo}
 *   https://github.com/{owner}/{repo}/tree/{branch}
 *   http(s)://www.github.com/… (+ .git final ignoré)
 */
export function parseGitHubUrl(rawUrl: string): ParsedRepo | null {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol)) return null;
  if (!/(^|\.)github\.com$/i.test(url.hostname)) return null;
  const segments = url.pathname.split("/").filter((s) => s.length > 0);
  if (segments.length < 2) return null;
  const owner = segments[0];
  const repo = segments[1].replace(/\.git$/i, "");
  if (!/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(repo)) return null;
  let branch: string | undefined;
  if (segments.length >= 4 && segments[2] === "tree") {
    const candidate = segments.slice(3).join("/");
    if (candidate.length > 0 && candidate.length <= 120) branch = candidate;
  }
  return { owner, repo, branch };
}

// ── Fetch bornés ─────────────────────────────────────────────────

const GH_HEADERS: Record<string, string> = {
  Accept: "application/vnd.github+json",
  "User-Agent": "ThesisFrame/1.0 (reproduction helper)",
  "X-GitHub-Api-Version": "2022-11-28",
};

/**
 * Jeton GitHub facultatif : GITHUB_REPO_TOKEN (spécifique lecture de
 * dépôts) sinon GITHUB_TOKEN (jeton GitHub général de l'environnement).
 * Vide → accès anonyme.
 */
function ghToken(): string {
  return (
    process.env.GITHUB_REPO_TOKEN || process.env.GITHUB_TOKEN || ""
  ).trim();
}

/**
 * En-têtes GitHub : avec Authorization Bearer si un jeton est disponible
 * ET accepté (useToken), sinon anonyme. Le repli est décidé par
 * fetchRepoContext quand GitHub renvoie 401 (jeton rejeté).
 */
function ghHeaders(useToken: boolean): Record<string, string> {
  const token = ghToken();
  return useToken && token
    ? { ...GH_HEADERS, Authorization: `Bearer ${token}` }
    : GH_HEADERS;
}

async function ghJson<T>(url: string, useToken: boolean): Promise<T> {
  const res = await fetch(url, {
    headers: ghHeaders(useToken),
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) {
    const detail =
      res.status === 401
        ? "jeton GitHub invalide ou expiré"
        : res.status === 403 || res.status === 429
          ? "quota GitHub atteint ou taux limité"
          : res.status === 404
            ? "dépôt ou ressource introuvable"
            : `HTTP ${res.status}`;
    throw new Error(detail);
  }
  return (await res.json()) as T;
}

/** Tronque avec marqueur honnête. */
function capText(s: string, max: number): { text: string; truncated: boolean } {
  if (s.length <= max) return { text: s, truncated: false };
  return {
    text: `${s.slice(0, max)}\n[… extrait tronqué : ${(s.length - max).toLocaleString("fr-FR")} caractères omis …]`,
    truncated: true,
  };
}

// ── Collecte du contexte ─────────────────────────────────────────

/**
 * Collecte du contexte d'un dépôt GitHub. Jamais d'exception : tout
 * échec → { status: "unavailable", note }.
 * useToken=false force la voie anonyme (repli après rejet du jeton).
 */
async function collectRepoContext(
  rawUrl: string,
  useToken: boolean
): Promise<RepoContext> {
  const started = Date.now();
  const parsed = parseGitHubUrl(rawUrl);
  if (!parsed) {
    return {
      status: "unavailable",
      note: "URL GitHub non reconnue (attendu : https://github.com/owner/repo)",
      latencyMs: Date.now() - started,
    };
  }
  const { owner, repo } = parsed;
  const labelBase = `${owner}/${repo}`;
  const authMode: "token" | "anonymous" =
    useToken && ghToken() ? "token" : "anonymous";

  try {
    // 1) Métadonnées → branche par défaut
    const meta = await ghJson<{ default_branch?: string; private?: boolean; message?: string }>(
      `https://api.github.com/repos/${owner}/${repo}`,
      useToken
    );
    if (meta.private) {
      return {
        status: "unavailable",
        note:
          authMode === "token"
            ? `dépôt ${labelBase} privé — le jeton fourni n'y a pas accès (scopes insuffisants ?)`
            : `dépôt ${labelBase} privé — la lecture anonyme est impossible (fournir GITHUB_REPO_TOKEN)`,
        latencyMs: Date.now() - started,
      };
    }
    const branch = parsed.branch || meta.default_branch || "main";
    const label = `${labelBase}@${branch}`;

    // 2) Arborescence (récursive, plafonnée) — en parallèle du README
    const treePromise = ghJson<{
      tree?: Array<{ path: string; type: string }>;
      truncated?: boolean;
    }>(`https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`, useToken)
      .then((t) => t)
      .catch(() => null);

    const readmePromise = ghJson<{ content?: string; encoding?: string }>(
      `https://api.github.com/repos/${owner}/${repo}/readme`,
      useToken
    )
      .then((r) => r)
      .catch(() => null);

    const [treeRes, readmeRes] = await Promise.all([treePromise, readmePromise]);

    // Arborescence : fichiers d'abord, prioritise .py/.yaml/.md, plafond
    let structure = "";
    let filesListed = 0;
    if (treeRes?.tree) {
      const files = treeRes.tree.filter((n) => n.type === "blob");
      filesListed = files.length;
      const prioritized = [
        ...files.filter((f) => /\.(py|ya?ml|txt|md)$/i.test(f.path)),
        ...files.filter((f) => !/\.(py|ya?ml|txt|md)$/i.test(f.path)),
      ].slice(0, TREE_MAX_ENTRIES);
      structure = prioritized.map((f) => f.path).join("\n");
      if (treeRes.truncated || files.length > TREE_MAX_ENTRIES) {
        structure += `\n[… arborescence plafonnée à ${TREE_MAX_ENTRIES} entrées sur ${files.length} fichiers …]`;
      }
    }

    // README : base64 → UTF-8
    let readme = "";
    if (readmeRes?.content) {
      try {
        const decoded =
          readmeRes.encoding === "base64"
            ? Buffer.from(readmeRes.content, "base64").toString("utf-8")
            : readmeRes.content;
        readme = capText(decoded, README_MAX_CHARS).text;
      } catch {
        readme = "";
      }
    }

    // 3) Fichiers clés via raw.githubusercontent.com (sélection depuis l'arbre)
    const keyFiles: RepoKeyFile[] = [];
    let charsTotal = (structure.length + readme.length);
    if (treeRes?.tree) {
      const candidates = treeRes.tree
        .filter((n) => n.type === "blob" && KEY_FILE_PATTERN.test(n.path.split("/").pop() ?? ""))
        .sort((a, b) => a.path.split("/").length - b.path.split("/").length) // racine d'abord
        .slice(0, KEY_FILES_MAX_COUNT);

      for (const candidate of candidates) {
        if (charsTotal >= KEY_FILES_TOTAL_MAX || keyFiles.length >= KEY_FILES_MAX_COUNT) break;
        try {
          const res = await fetch(
            `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(branch)}/${candidate.path
              .split("/")
              .map(encodeURIComponent)
              .join("/")}`,
            { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) }
          );
          if (!res.ok) continue;
          const body = await res.text();
          const capped = capText(body, Math.min(KEY_FILE_MAX_CHARS, KEY_FILES_TOTAL_MAX - charsTotal));
          if (capped.text.trim().length === 0) continue;
          keyFiles.push({ path: candidate.path, content: capped.text, truncated: capped.truncated });
          charsTotal += capped.text.length;
        } catch {
          // fichier clé raté — non bloquant, l'arborescence reste utile
        }
      }
    }

    const enough = structure.length > 0 || readme.length > 0 || keyFiles.length > 0;
    if (!enough) {
      return {
        status: "unavailable",
        note: `dépôt ${labelBase} atteignable mais vide de signaux utiles (arborescence/README indisponibles)`,
        latencyMs: Date.now() - started,
      };
    }

    return {
      status: "ok",
      label,
      structure: structure || undefined,
      readme: readme || undefined,
      keyFiles,
      stats: { filesListed, keyFilesFetched: keyFiles.length, charsTotal },
      authMode,
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    return {
      status: "unavailable",
      note: `lecture de ${labelBase} impossible : ${err instanceof Error ? err.message : "erreur réseau"}`,
      latencyMs: Date.now() - started,
    };
  }
}

// ── Point d'entrée + repli anonyme sur jeton rejeté ─────────────

/**
 * Wrapper public : tente la voie authentifiée si un jeton existe ; si
 * GitHub renvoie 401 (jeton invalide ou expiré — cas des clés jetables),
 * réessaie UNE fois en anonyme pour que les dépôts PUBLICS restent
 * lisibles au lieu d'échouer par la faute d'un jeton mort. Le mode réel
 * utilisé est reflété honnêtement (authMode + note).
 */
export async function fetchRepoContext(rawUrl: string): Promise<RepoContext> {
  if (!ghToken()) return collectRepoContext(rawUrl, false);

  const authed = await collectRepoContext(rawUrl, true);
  const tokenRejected =
    authed.status === "unavailable" &&
    authed.note?.includes("jeton GitHub invalide ou expiré");
  if (!tokenRejected) return authed;

  const anon = await collectRepoContext(rawUrl, false);
  if (anon.status === "ok") {
    return {
      ...anon,
      note: `jeton GitHub rejeté (invalide ou expiré) — lecture anonyme en repli, 60 req/h au lieu de 5 000`,
    };
  }
  return {
    ...authed,
    note: `${authed.note} — le repli anonyme échoue aussi : ${anon.note ?? "indisponible"}`,
  };
}

// ── Injection dans les prompts ───────────────────────────────────

/**
 * Section « dépôt de référence » pour le prompt de planification.
 * Borné (~40 k caractères) : structure + README + extraits clés.
 */
export function repoContextForPrompt(ctx: RepoContext): string {
  if (ctx.status !== "ok" || !ctx.label) return "";
  const parts: string[] = [
    `## OFFICIAL REFERENCE REPOSITORY (GitHub)`,
    `Dépôt : ${ctx.label} — l'implémentation OFFICIELLE des auteurs. En cas de doute entre ta supposition et ce dépôt, le dépôt PRIME (architecture, hyperparamètres par défaut, organisation des fichiers).`,
  ];
  if (ctx.structure) {
    parts.push(`\n### Arborescence (${ctx.stats?.filesListed ?? "?"} fichiers côté dépôt)\n${ctx.structure}`);
  }
  if (ctx.readme) {
    parts.push(`\n### README (extrait)\n${ctx.readme}`);
  }
  for (const kf of ctx.keyFiles ?? []) {
    parts.push(`\n### Fichier clé : ${kf.path}${kf.truncated ? " (extrait)" : ""}\n\`\`\`\n${kf.content}\n\`\`\``);
  }
  parts.push(
    `\nUtilise ces informations pour calibrer overview/config_yaml/file_list : ne réinvente pas des noms de modules ou des valeurs par défaut que le dépôt officiel contredit. Mentionne dans "overview" les choix alignés sur le dépôt.`
  );
  return parts.join("\n");
}
