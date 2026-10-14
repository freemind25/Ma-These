/**
 * Transfert C2-R2 vers la machine Windows du propriétaire (2026-10-14).
 *
 * Objet : permettre au propriétaire de récupérer, depuis son interface
 * (panneau d'aperçu), les CINQ fichiers du paquet C2-R2 situés dans
 * /home/z/c2-r2-20261014/ — sans SSH, sans accès au système de
 * fichiers interne. Patron répliqué de /api/secours-download (vague 50).
 *
 * RÉVISION GO v2 (2026-10-14, décision propriétaire) : le script de
 * pré-contrôles v1 est remplacé par c2-r2-precontroles-v2.sh (CLI
 * Prisma épinglée 6.19.2 — évite le faux-FAIL d'une CLI non épinglée
 * dans un clone nu) et le compagnon d'exécution est mis à jour en
 * conséquence. Les 3 autres fichiers du paquet sont inchangés.
 *
 * Garanties :
 * - LECTURE PURE : les octets sont diffusés à la volée depuis les
 *   originaux (createReadStream). Aucune copie, aucun déplacement,
 *   aucune modification, aucune recréation, aucune archive nouvelle.
 * - WHITELIST FERMÉE : seuls les cinq noms exacts ci-dessous sont
 *   servis. Aucun paramètre ne peut élargir le chemin (pas de
 *   construction de chemin depuis l'entrée utilisateur).
 * - AUCUNE MESURE : les SHA-256 affichés sont ceux relevés à la
 *   préparation du paquet (2026-10-14). Aucun hachage n'est recalculé
 *   par cet endpoint ; la validation finale reste la vérification
 *   locale du propriétaire sur sa machine Windows.
 * - Gel respecté : zéro opération Git, zéro toucher aux bases,
 *   sauvegardes, preuves d'audit, worklog, tags, candidats.
 */

import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import type { NextRequest } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const BASE_DIR = "/home/z/c2-r2-20261014";

type TransferEntry = {
  /** Nom exact du fichier (sert aussi de nom de téléchargement). */
  name: string;
  /** Chemin absolu fixe — jamais dérivé de l'entrée utilisateur. */
  path: string;
  /** SHA-256 relevé à la préparation du paquet (2026-10-14), non recalculé ici. */
  sha256: string;
  contentType: string;
  /** Rôle descriptif affiché sur la page d'index. */
  role: string;
};

const WHITELIST: TransferEntry[] = [
  {
    name: "candidat-r2-13810b7.bundle",
    path: `${BASE_DIR}/candidat-r2-13810b7.bundle`,
    sha256: "dc4639130a6eb11622c5727e01b2c21bb63c3ccecb455e22554946be38571b3c",
    contentType: "application/octet-stream",
    role: "Transfert du candidat R2 13810b7 (Ma Thèse 1.10.9) — historique complet + 2 tags annotés R2. NE JAMAIS BUILDER sur e109b82 (commit documentaire).",
  },
  {
    name: "c2-r2-precontroles-v2.sh",
    path: `${BASE_DIR}/c2-r2-precontroles-v2.sh`,
    sha256: "770916065b3a7f71ddca36e98e181a09e99ef7e5c8eaf93528e22793a3ed7a40",
    contentType: "text/x-shellscript; charset=utf-8",
    role: "Pré-contrôles §2 du doc 24 automatisés (checkout + identité + drift DB, arrêt sur écart) — v2 GO propriétaire 2026-10-14 : CLI Prisma épinglée 6.19.2 (bunx prisma@6.19.2). À exécuter en Git Bash APRÈS le clone du bundle. Aucun build tant que ce n'est pas tout PASS.",
  },
  {
    name: "C2-R2-compagnon-execution.md",
    path: `${BASE_DIR}/C2-R2-compagnon-execution.md`,
    sha256: "6b01d75e7842c62574643f99614fe75d96d307c4706ef9183c84c64ce52db21a",
    contentType: "text/markdown; charset=utf-8",
    role: "Compagnon d'exécution C2-R2 (révision GO v2) — substitutions par rapport au doc 24 + valeurs CSP/capabilities + empreintes des 5 fichiers + rappels critiques.",
  },
  {
    name: "c2-build-windows-R2.json",
    path: `${BASE_DIR}/c2-build-windows-R2.json`,
    sha256: "0ac46dc575a1ab839690b4560855007ff8a605dad1e816a4d49837160ffa5ee1",
    contentType: "application/json; charset=utf-8",
    role: "Gabarit de preuve §8 pré-rempli R2 — à compléter sur la machine Windows (champs [À COMPLÉTER]).",
  },
  {
    name: "env-releve-blocage.txt",
    path: `${BASE_DIR}/env-releve-blocage.txt`,
    sha256: "68cb974ad8bae58216cdb478be56e6acd4fc578b79742c0164949022569a23bf",
    contentType: "text/plain; charset=utf-8",
    role: "Relevé environnement Dev (2026-10-14) — constat du blocage C2 : Rust/Windows/affichage absents, build impossible hors machine Windows réelle.",
  },
];

function findEntry(name: string | null): TransferEntry | undefined {
  if (!name) return undefined;
  return WHITELIST.find((e) => e.name === name);
}

function baseHeaders(entry: TransferEntry, size: number): Record<string, string> {
  return {
    "content-type": entry.contentType,
    "content-length": String(size),
    "content-disposition": `attachment; filename="${entry.name}"`,
    "cache-control": "no-store",
    "x-c2-sha256": entry.sha256,
  };
}

async function buildIndexHtml(): Promise<string> {
  const rows = await Promise.all(
    WHITELIST.map(async (entry) => {
      let sizeLabel = "taille indisponible";
      try {
        const st = await stat(entry.path);
        if (st.isFile()) {
          sizeLabel = `${st.size.toLocaleString("fr-FR")} octets`;
        }
      } catch {
        sizeLabel = "INTRUVABLE sur le canal (ne pas télécharger)";
      }
      return `
        <tr>
          <td><a href="/api/c2-transfer?file=${encodeURIComponent(entry.name)}">${entry.name}</a></td>
          <td>${sizeLabel}</td>
          <td><code>${entry.sha256}</code></td>
          <td>${entry.role}</td>
        </tr>`;
    }),
  );

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>C2-R2 — transfert du candidat vers Windows</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 2rem auto; max-width: 64rem; padding: 0 1rem; color: #1c1917; line-height: 1.55; }
    h1 { font-size: 1.25rem; } h2 { font-size: 1rem; margin-top: 1.75rem; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border: 1px solid #d6d3d1; padding: 0.5rem; text-align: left; vertical-align: top; font-size: 0.8125rem; }
    th { background: #f5f5f4; }
    code { word-break: break-all; font-size: 0.75rem; background: #f5f5f4; padding: 0.1rem 0.25rem; }
    pre { background: #f5f5f4; padding: 0.75rem; overflow-x: auto; font-size: 0.8rem; }
    .note { background: #fefce8; border: 1px solid #fde047; padding: 0.75rem; font-size: 0.875rem; }
    .stop { background: #fef2f2; border: 1px solid #fca5a5; padding: 0.75rem; font-size: 0.875rem; }
    .ok { background: #f0fdf4; border: 1px solid #86efac; padding: 0.75rem; font-size: 0.875rem; }
  </style>
</head>
<body>
  <h1>C2-R2 — transfert du candidat vers la machine Windows (2026-10-14)</h1>
  <p>
    Candidat applicatif R2 : <strong>commit <code>13810b7f39310307b5c3da1dfe1dfc38c24eb4b4</code></strong>
    (court <code>13810b7</code>, tag annoté <code>candidat-app-audit-v1.2-R2</code>) —
    produit « Ma Thèse » <strong>version 1.10.9</strong>.
    Référence de procédure : <code>audit/baseline/24_C2_WINDOWS_CHECKLIST_PREPAREE.md</code> (doc 24) +
    compagnon d'exécution joint.
  </p>
  <p class="note">
    Ces liens servent en <strong>lecture pure</strong> les originaux de
    <code>${BASE_DIR}/</code> — aucune copie intermédiaire n'est créée, aucun fichier
    n'est modifié, aucune opération Git n'est réalisée. Les empreintes affichées sont celles
    <strong>relevées à la préparation du paquet</strong> ; aucune mesure n'est recalculée par ce canal.
    La validation finale = votre vérification locale des SHA-256 sur la machine Windows.
    Le bundle pèse ≈ 113 Mo : en cas de téléchargement interrompu, retéléchargez et recontrôlez.
  </p>
  <table>
    <thead><tr><th>Fichier (cliquer = télécharger)</th><th>Taille</th><th>SHA-256 relevé (2026-10-14)</th><th>Contenu</th></tr></thead>
    <tbody>${rows.join("")}</tbody>
  </table>

  <h2>1. Vérification sur la machine Windows</h2>
  <p>Placer les 5 fichiers dans un même dossier, puis (PowerShell, cmd ou Git Bash) :</p>
  <pre># PowerShell :
Get-FileHash .\\candidat-r2-13810b7.bundle -Algorithm SHA256
# cmd :
certutil -hashfile candidat-r2-13810b7.bundle SHA256
# Git Bash :
sha256sum candidat-r2-13810b7.bundle

# Attendu EXACT :
# dc4639130a6eb11622c5727e01b2c21bb63c3ccecb455e22554946be38571b3c</pre>

  <h2>2. Si (et seulement si) l'empreinte concorde — clone du candidat (Git Bash)</h2>
  <pre>git clone candidat-r2-13810b7.bundle c2-r2
# Le message « unable to checkout » est ATTENDU (bundle sans HEAD) — sans effet.
cd c2-r2
bash ../c2-r2-precontroles-v2.sh</pre>
  <p>
    Script <strong>v2</strong> (GO propriétaire 2026-10-14 — ne pas utiliser une v1 éventuellement encore présente) :
    la CLI Prisma est <strong>épinglée à <code>6.19.2</code></strong> (<code>bunx prisma@6.19.2</code>), version résolue du
    pin candidat — sans épinglage, un clone nu résoudrait une CLI 8.x incompatible et l'étape 5 échouerait à tort.
    Le script affiche son propre bilan : arbre propre · <code>HEAD</code> = <code>13810b7…</code> exact ·
    empreinte d'arbre = <code>8f6b4ea335f5ff833db34b156753b7dcf5b371a8945d03d10a3345f89b84f2a3</code> ·
    drift DB exit 0 ×2 (<code>db/custom.db</code>, <code>db/urbanisme-test.db</code>).
  </p>

  <h2>3. Suite de la procédure (doc 24 — inchangée)</h2>
  <div class="ok">
    <strong>Pré-contrôles tous PASS</strong> → build doc 24 §3 : <code>bun install</code> puis
    <code>bun run tauri build</code> (phases [1/6]→[6/6], <code>targets=["nsis"]</code>, aucun .msi attendu),
    installeur attendu ≈ <code>Ma Thèse_1.10.9_x64-setup.exe</code> (confirmer le nom exact) ;
    puis §4 démarrage (1400×900) et §5 smoke : 8 parcours, CSP/capabilities, arrêt sans processus orphelin ;
    preuves <code>c2-01</code>→<code>c2-13</code> + gabarit <code>c2-build-windows-R2.json</code> complété.
  </div>
  <div class="stop">
    <strong>Toute divergence d'empreinte, tout FAIL de pré-contrôle (exit 2) = ARRÊT immédiat + signalement.
    AUCUN build, aucun correctif à la main.</strong>
    Rappel : ne jamais builder sur le commit documentaire <code>e109b82</code> ; base de test ≠ base réelle ;
    aucun push, aucune diffusion du binaire.
  </div>
  <p>
    Les preuves C2 obtenues seront ensuite examinées en vue de la décision de mise en production,
    sans refaire les audits R2 déjà validés.
  </p>
</body>
</html>`;
}

async function handle(request: NextRequest): Promise<Response> {
  const requested = request.nextUrl.searchParams.get("file");

  if (requested === null) {
    // Pas de paramètre : page d'index des cinq fichiers autorisés.
    return new Response(await buildIndexHtml(), {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
    });
  }

  const entry = findEntry(requested);
  if (!entry) {
    return Response.json(
      { error: "paramètre file inconnu", autorisés: WHITELIST.map((e) => e.name) },
      { status: 400 },
    );
  }

  let size: number;
  try {
    const st = await stat(entry.path);
    if (!st.isFile()) throw new Error("pas un fichier régulier");
    size = st.size;
  } catch {
    return Response.json(
      { error: "fichier introuvable sur le canal", path: `${BASE_DIR}/${entry.name}` },
      { status: 404 },
    );
  }

  const headers = baseHeaders(entry, size);
  if (request.method === "HEAD") {
    return new Response(null, { status: 200, headers });
  }

  // Lecture pure : flux direct depuis l'original, octet pour octet.
  const webStream = Readable.toWeb(
    createReadStream(entry.path),
  ) as unknown as ReadableStream<Uint8Array>;
  return new Response(webStream, { status: 200, headers });
}

export async function GET(request: NextRequest): Promise<Response> {
  return handle(request);
}

export async function HEAD(request: NextRequest): Promise<Response> {
  return handle(request);
}
