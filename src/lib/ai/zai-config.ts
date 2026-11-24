// ═══════════════════════════════════════════════════════════════
// Ma Thèse — Lecture de config z.ai + création de client SDK validé
//
// Pourquoi ce module existe : le loadConfig interne de
// z-ai-web-dev-sdk n'exige que baseUrl + apiKey — il accepte donc une
// config SANS token. Or la passerelle sandbox régénère /etc/.z-ai-config
// à chaque session : un client créé pendant cette fenêtre (fichier
// absent, ou présent mais tokenless) envoie des requêtes sans le header
// X-Token → 401 « missing X-Token header » en rafale.
//
// Ici on exige les TROIS champs (baseUrl, apiKey, token) et on tolère la
// course de régénération (retries espacées) avant d'instancier
// directement la classe ZAI exportée par le SDK.
//
// Sans dépendance à ai-provider / gateway-fetch : importable partout
// (routes, pipelines) sans alourdir les graphes de mocks des tests.
// ═══════════════════════════════════════════════════════════════

import fs from "node:fs";
import path from "node:path";
import os from "node:os";

/** Chemins de config du SDK — même priorité que z-ai-web-dev-sdk. */
export const SDK_CONFIG_PATHS = [
  path.join(process.cwd(), ".z-ai-config"),
  path.join(os.homedir(), ".z-ai-config"),
  "/etc/.z-ai-config",
];

export interface SdkConfig {
  baseUrl?: string;
  apiKey?: string;
  token?: string;
  chatId?: string;
  userId?: string;
  [key: string]: unknown;
}

export interface SdkConfigRead {
  cfg: SdkConfig;
  path: string;
  token: string;
}

/**
 * Lit la config du SDK (lecture directe, sans dépendre du SDK) en EXIGEANT
 * les trois champs réellement nécessaires : baseUrl, apiKey ET token.
 */
export function readSdkConfig(): SdkConfigRead | null {
  for (const p of SDK_CONFIG_PATHS) {
    try {
      const cfg = JSON.parse(fs.readFileSync(p, "utf-8")) as SdkConfig;
      if (cfg.baseUrl && cfg.apiKey && cfg.token) {
        return { cfg, path: p, token: String(cfg.token) };
      }
    } catch {
      // fichier absent ou illisible → chemin suivant
    }
  }
  return null;
}

/**
 * Lit le token de session courant depuis la config du SDK : la passerelle
 * sandbox régénère ce fichier à chaque session — le comparer permet de
 * détecter un token devenu obsolète.
 */
export function readSdkToken(): string | null {
  return readSdkConfig()?.token ?? null;
}

/** Token de session (JWT) expiré ? — décodage du champ exp sans validation. */
export function sdkTokenExpired(token: string): boolean {
  try {
    const payloadPart = token.split(".")[1];
    if (!payloadPart) return false;
    const payload = JSON.parse(
      Buffer.from(payloadPart, "base64").toString("utf-8")
    ) as { exp?: number };
    return typeof payload.exp === "number" && payload.exp * 1000 < Date.now();
  } catch {
    return false;
  }
}

/**
 * Surface du SDK z.ai chargé dynamiquement : le module est externalisé du
 * bundle standalone (serverExternalPackages), sa forme réelle n'est garantie
 * qu'à l'exécution et les mocks de test n'implémentent qu'une fraction de la
 * surface (chat, webSearch, embeddings…). Tout typage structurel fort serait
 * faux dans au moins un environnement. Point d'union documenté partagé par
 * zai-client, zai-config et la route ai-test.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- frontière SDK dynamique : justification dans le doc-bloc ci-dessus */
export type SdkModuleLike = any;
export type SdkClientLike = any;
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * Crée un client SDK avec une config VALIDÉE (token exigé) : quelques
 * retries espacées pour tolérer la régénération du fichier par la
 * passerelle, puis instanciation directe de la classe ZAI exportée —
 * équivalent exact de SDK.default.create() mais sans sa validation
 * laxiste (qui accepte une config sans token).
 *
 * Si l'export par défaut n'est pas un constructeur (mock de test,
 * export inhabituel), repli immédiat sur SDK.default.create().
 */
export async function createSdkClient(
  SDK: SdkModuleLike
): Promise<{ client: SdkClientLike; token: string }> {
  // Cas non-constructeur (typiquement un mock de test { default: { create } })
  if (typeof SDK?.default !== "function") {
    const client = await SDK.default.create();
    return { client, token: readSdkToken() ?? "" };
  }

  const ATTEMPTS = 5;
  const RETRY_DELAY_MS = 400;
  let lastIssue = "aucune config lisible";
  for (let i = 0; i < ATTEMPTS; i++) {
    const read = readSdkConfig();
    if (read) {
      try {
        // La classe ZAI est exportée par défaut : new ZAI(config) reproduit
        // ZAI.create() avec une config dont on GARANTIT la présence du token.
        const client = new SDK.default(read.cfg);
        console.log(
          `[zai-config] client SDK créé (config: ${read.path}, token présent, len ${read.token.length})`
        );
        return { client, token: read.token };
      } catch (err) {
        lastIssue = `instanciation impossible: ${(err as Error).message}`;
      }
    } else {
      lastIssue = "config sans baseUrl/apiKey/token";
    }
    if (i < ATTEMPTS - 1) {
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    }
  }
  // Dernier recours : comportement historique du SDK. Si la config est
  // toujours tokenless, l'appel échouera en 401 et la relance auth de
  // generateWithSDK retentera ici avec un fichier entre-temps régénéré.
  console.warn(
    `[zai-config] config SDK invalide après ${ATTEMPTS} lectures (${lastIssue}) → repli sur SDK.default.create()`
  );
  const client = await SDK.default.create();
  return { client, token: readSdkToken() ?? "" };
}
