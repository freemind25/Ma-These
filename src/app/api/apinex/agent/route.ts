// ═══════════════════════════════════════════════════════════════
// Ma Thèse — Agent à outils APInex (candidat P2-P3,
// trace AO DEERFLOW-ANALYSIS-20261210).
//
// Boucle agent BORNÉE à protocole TEXTE : chaque « jambe » est une
// complétion NON-streaming via generateCompletion (compatibilité universelle
// avec tout fournisseur OpenAI-compatible, sans function calling natif).
// Le modèle demande un outil en terminant son message par EXACTEMENT UN
// bloc ```tool {"tool":"nom","args":{...}} ``` ; la route exécute l'outil
// déterministe du registre (src/lib/ai/agent-tools.ts) puis relance une
// jambe avec le résultat injecté.
//
// Bornes strictes : MAX_ITERATIONS = 6 ; budget horloge global 235 s
// (vérifié avant CHAQUE jambe, bilan compris) ; timeout par jambe 60 s
// (renforcé par une course dure à 70 s pour garantir la borne) ;
// maxTokens 1 600 par jambe ; température du body clampée 0-1 ; résultat
// d'outil injecté tronqué à 20 000 caractères. Bilan final obligatoire si
// la borne est atteinte après un appel d'outil.
//
// Mémoire long terme : bloc mémoire injecté dans le prompt système ;
// après done, extraction en ARRIÈRE-PLAN non bloquant (jamais attendue,
// jamais bloquante).
//
// Étagère d'artefacts (candidat P4) : à done, si au moins un outil a été
// appelé et que la réponse finale est exploitable, un compte-rendu
// DÉTERMINISTE (markdown, sans LLM) est déposé sur l'étagère
// (model AgentArtifact) et signalé à l'UI via un événement SSE
// « artifact ». Défensif : l'étagère ne fait JAMAIS échouer le run.
// ═══════════════════════════════════════════════════════════════

import { NextRequest, NextResponse } from "next/server";
import { generateCompletion, type AiMessage } from "@/lib/ai/zai-client";
import { resolveAiConfig } from "@/lib/ai/resolve-ai-config";
import {
  createAgentTools,
  executeToolSafely,
  type AgentTool,
} from "@/lib/ai/agent-tools";
import {
  buildMemoryBlock,
  getActiveMemoryFacts,
  extractAndPersistFromTurns,
} from "@/lib/ai/memory";
import { saveAgentCompteRenduIfWorthy } from "@/lib/artifacts/shelf";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// ── Bornes de la boucle (imposées par la spec) ──

const MAX_ITERATIONS = 6;
const BUDGET_MS = 235_000;
const RESERVE_MS = 65_000;
const LEG_TIMEOUT_MS = 60_000;
/** Course dure de sécurité : une jambe ne peut JAMAIS dépasser 70 s. */
const LEG_HARD_CAP_MS = 70_000;
const LEG_MAX_TOKENS = 1_600;
const MAX_RESULT_CHARS = 20_000;
const PREVIEW_CHARS = 1_500;
const HEARTBEAT_INTERVAL_MS = 7_000;

// ── Validation d'entrée ──

const PROMPT_MIN = 2;
const PROMPT_MAX = 8_000;
const HISTORY_MAX_TURNS = 12;
const HISTORY_MAX_TURN_CHARS = 4_000;
const DEFAULT_TEMPERATURE = 0.3;

interface AgentHistoryTurn {
  role: "user" | "assistant";
  content: string;
}

const BILAN_SYSTEM_PROMPT =
  "Limite atteinte : rédige le bilan final en t'appuyant UNIQUEMENT sur les résultats déjà obtenus, sans appeler d'outil.";

// ── Prompt système (protocole texte du catalogue d'outils) ──

function buildSystemPrompt(tools: AgentTool[]): string {
  const catalogue = tools
    .map((t) => `- ${t.id} (« ${t.label} ») : ${t.description}\n  Arguments JSON : ${t.argsHint}`)
    .join("\n");

  return [
    "Tu es l'agent de recherche de Ma Thèse, l'assistant de thèse doctorale. Tu peux t'appuyer sur des outils académiques DÉTERMINISTES pour ancrer tes réponses sur des sources réelles et sur la thèse du doctorant.",
    "",
    "CATALOGUE DES OUTILS :",
    catalogue,
    "",
    "PROTOCOLE STRICT :",
    "- Pour appeler un outil, termine ton message par EXACTEMENT UN bloc de code :",
    "```tool",
    '{"tool":"nom_outil","args":{...}}',
    "```",
    "et n'écris RIEN après ce bloc. Un seul appel d'outil par message.",
    "- Les arguments VIDES ({}) sont REFUSÉS : chaque appel doit fournir les arguments exigés — au minimum « query » (ou « doi » pour citation_check), avec une requête pertinente rédigée par toi.",
    "- EXEMPLE D'APPEL VALIDE :",
    "```tool",
    '{"tool":"search_openalex","args":{"query":"urbanisme durable","max":5}}',
    "```",
    "- Après chaque appel, tu recevras un message « RÉSULTAT OUTIL <nom> : ... ». Tu peux alors appeler un autre outil (par exemple pour affiner la recherche) ou rédiger ta réponse.",
    "- Si aucun outil n'est nécessaire, ou après avoir reçu les résultats utiles, réponds directement et complètement à l'utilisateur (sans bloc tool).",
    "- N'appelle JAMAIS deux fois le même outil avec exactement les mêmes arguments.",
    "- Cite les références réelles renvoyées par les outils (titre, auteurs, année, DOI) — n'invente JAMAIS de référence.",
    "- Réponds toujours en français académique, clair et structuré.",
  ].join("\n");
}

// ── Parsing défensif d'une jambe ──

/** Dernier bloc ```tool ... ``` du message. */
function extractLastToolBlock(content: string): string | null {
  const matches = [...content.matchAll(/```tool\s*([\s\S]*?)```/g)];
  if (matches.length === 0) return null;
  const raw = (matches[matches.length - 1][1] ?? "").trim();
  return raw.length > 0 ? raw : null;
}

/** Retire tous les blocs tool (jambe relayée / bilan final). */
function stripToolBlocks(content: string): string {
  return content.replace(/```tool\s*[\s\S]*?```/g, "").trim();
}

interface ParsedToolCall {
  tool: AgentTool;
  args: Record<string, unknown>;
}

/**
 * Parse défensif du bloc tool : JSON valide, nom présent dans le registre,
 * args objet ≤ 2 000 caractères (et ≤ maxArgsChars de l'outil).
 * Tout échec = pas d'appel (le texte est relayé tel quel).
 */
function parseToolCall(rawBlock: string, registry: Map<string, AgentTool>): ParsedToolCall | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBlock);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const obj = parsed as Record<string, unknown>;
  const name = typeof obj.tool === "string" ? obj.tool.trim() : "";
  if (!name) return null;
  const tool = registry.get(name);
  if (!tool) return null;
  const args =
    obj.args && typeof obj.args === "object" && !Array.isArray(obj.args)
      ? (obj.args as Record<string, unknown>)
      : {};
  if (JSON.stringify(args).length > Math.min(2_000, tool.maxArgsChars)) return null;
  return { tool, args };
}

// ── Jambe : complétion non-streaming hard-cappée ──

async function runLeg(
  messages: AiMessage[],
  temperature: number,
  providerConfig: ReturnType<typeof resolveAiConfig>
): Promise<string> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      generateCompletion({
        messages,
        temperature,
        maxTokens: LEG_MAX_TOKENS,
        timeoutMs: LEG_TIMEOUT_MS,
        maxRetriesPerProvider: 1,
        providerConfig,
      }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Délai de la jambe dépassé (70 s)")),
          LEG_HARD_CAP_MS
        );
      }),
    ]);
    return typeof result?.content === "string" ? result.content : "";
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// ═══════════════════════════════════════════════════════════════
// POST /api/apinex/agent
// ═══════════════════════════════════════════════════════════════

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: { message: "JSON invalide", type: "invalid_request_error" } },
      { status: 400 }
    );
  }

  // prompt requis, 2..8 000 caractères
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (prompt.length < PROMPT_MIN || prompt.length > PROMPT_MAX) {
    return NextResponse.json(
      {
        error: {
          message: `Champ requis : prompt (2 à ${PROMPT_MAX} caractères)`,
          type: "invalid_request_error",
        },
      },
      { status: 400 }
    );
  }

  // history : ≤ 12 tours user/assistant, ≤ 4 000 caractères par tour
  const rawHistory = Array.isArray(body.history) ? (body.history as unknown[]) : [];
  const history: AgentHistoryTurn[] = rawHistory
    .filter(
      (t): t is { role: "user" | "assistant"; content: string } =>
        !!t &&
        typeof t === "object" &&
        ((t as Record<string, unknown>).role === "user" ||
          (t as Record<string, unknown>).role === "assistant")
    )
    .map((t) => ({
      role: t.role,
      content: typeof t.content === "string" ? t.content.slice(0, HISTORY_MAX_TURN_CHARS) : "",
    }))
    .filter((t) => t.content.trim().length > 0)
    .slice(-HISTORY_MAX_TURNS);

  // température : défaut 0.3, clamp 0-1
  const rawTemperature =
    typeof body.temperature === "number" && Number.isFinite(body.temperature)
      ? body.temperature
      : DEFAULT_TEMPERATURE;
  const temperature = Math.min(Math.max(rawTemperature, 0), 1);

  const providerConfig = resolveAiConfig(req, undefined);
  const tools = createAgentTools(providerConfig, body.tools);
  const registry = new Map(tools.map((t) => [t.id, t]));

  // ── Réponse SSE (en-têtes identiques au proxy /api/apinex/chat) ──
  const encoder = new TextEncoder();
  const sseHeaders = {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  };

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const safeEnqueue = (chunk: string | Uint8Array) => {
        if (closed) return;
        try {
          controller.enqueue(typeof chunk === "string" ? encoder.encode(chunk) : chunk);
        } catch {
          closed = true;
        }
      };

      // Battement de cœur immédiat puis périodique (identique au proxy chat)
      safeEnqueue(": ping\n\n");
      const heartbeat = setInterval(() => safeEnqueue(": ping\n\n"), HEARTBEAT_INTERVAL_MS);

      const finish = () => {
        if (heartbeat) clearInterval(heartbeat);
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // déjà fermé
          }
        }
      };

      const sendEvent = (event: Record<string, unknown>) => {
        safeEnqueue(`data: ${JSON.stringify(event)}\n\n`);
      };

      try {
        // ── Mémoire long terme (jamais bloquant) : bloc injecté au prompt ──
        let memoryBlock: string | null = null;
        try {
          memoryBlock = buildMemoryBlock(await getActiveMemoryFacts());
        } catch {
          // Échec mémoire ignoré : enrichissement optionnel.
        }

        const messages: AiMessage[] = [{ role: "system", content: buildSystemPrompt(tools) }];
        if (memoryBlock) {
          messages.push({ role: "system", content: memoryBlock });
        }
        for (const turn of history) {
          messages.push({ role: turn.role, content: turn.content });
        }
        messages.push({ role: "user", content: prompt });

        const startedAt = Date.now();
        const assistantTexts: string[] = [];
        const toolsUsed: string[] = [];
        let iterations = 0;
        let bilan = false;
        let doneEmitted = false;
        // Garde anti-dégénérescence : compte les échecs consecutifs d'appels
        // vides ou identiques (modele faible qui repète le même appel raté).
        let degenerateStreak = 0;
        let lastFailedCallKey = "";

        /** Contre-instruction formatée envoyée au modèle après un échec d'appel. */
        const correctiveObservation = (tool: AgentTool, errorSummary: string): string =>
          [
            `RÉSULTAT OUTIL ${tool.id} : ERREUR — ${errorSummary}`,
            "",
            "FORMAT EXIGÉ — soit réponds DIRECTEMENT et complètement à l'utilisateur sans aucun bloc tool, soit émets EXACTEMENT UN bloc au format :",
            "```tool",
            `{"tool":"${tool.id}","args":${tool.argsHint}}`,
            "```",
            "Un bloc avec des arguments vides {} est REFUSÉ. Ne répète JAMAIS un appel identique qui a échoué.",
          ].join("\n");

        // done : compte-rendu sur l'étagère (si mérité) + événement final
        // + extraction mémoire en ARRIÈRE-PLAN non bloquant
        const emitDone = async (note?: string) => {
          if (doneEmitted) return;
          doneEmitted = true;

          // Étagère d'artefacts : compte-rendu DÉTERMINISTE du run
          // (conditions : ≥ 1 appel d'outil + réponse exploitable).
          // Défensif : un échec d'étagère n'affecte jamais le run.
          try {
            const saved = await saveAgentCompteRenduIfWorthy({
              prompt,
              assistantTexts,
              toolsUsed,
              iterations,
              bilan,
            });
            if (saved) {
              sendEvent({
                type: "artifact",
                id: saved.id,
                title: saved.title,
                kind: saved.kind,
                charCount: saved.charCount,
              });
            }
          } catch {
            // Étagère indisponible : le compte-rendu n'est simplement pas
            // déposé — le run reste intact.
          }

          sendEvent({
            type: "done",
            iterations,
            toolsUsed,
            bilan,
            ...(note ? { note } : {}),
          });
          // Transcript mémoire : prompt user + textes assistant SANS les
          // observations d'outils ni les blocs tool. Jamais attendu.
          try {
            const turns = [
              { role: "user" as const, content: prompt },
              ...assistantTexts
                .filter((t) => t.trim().length > 0)
                .map((t) => ({ role: "assistant" as const, content: t })),
            ];
            void extractAndPersistFromTurns(turns).catch(() => {});
          } catch {
            // Silencieux : la mémoire est un enrichissement optionnel.
          }
        };

        // ── Boucle bornée ──
        for (let i = 1; i <= MAX_ITERATIONS; i++) {
          // Budget horloge : vérifié AVANT chaque jambe (réserve 65 s).
          const elapsed = Date.now() - startedAt;
          if (elapsed + RESERVE_MS > BUDGET_MS) {
            await emitDone(
              `Budget horloge épuisé (${Math.round(elapsed / 1000)} s écoulées) — arrêt avant la jambe ${i}${toolsUsed.length > 0 ? ", appuyez-vous sur les résultats d'outils déjà affichés" : ""}`
            );
            return;
          }

          sendEvent({ type: "leg", index: i, max: MAX_ITERATIONS });

          let content = "";
          try {
            content = await runLeg(messages, temperature, providerConfig);
          } catch (error) {
            const message = error instanceof Error ? error.message : "Échec de la complétion";
            // N.B. : la spec demandait {type:"error",message,type} — un objet
            // JS ne peut pas porter deux fois la clé « type » ; la catégorie
            // d'erreur voyage donc sous « errorType ».
            sendEvent({ type: "error", message, errorType: "provider_error" });
            return;
          }
          iterations = i;

          const call = parseToolCall(extractLastToolBlock(content) ?? "", registry);
          const legText = stripToolBlocks(content);
          if (legText) {
            sendEvent({ type: "text", content: legText });
            assistantTexts.push(legText);
          }

          if (!call) {
            // Réponse directe et complète : fin normale de la boucle.
            if (legText) {
              await emitDone();
              return;
            }
            // Dégénérescence : complétion VIDE sans appel d'outil. Un run
            // qui a obtenu des résultats d'outils ne doit JAMAIS se
            // terminer en silence — contre-instruction puis poursuite ;
            // deux vides consécutifs → bilan final immédiat.
            degenerateStreak += 1;
            lastFailedCallKey = "";
            if (degenerateStreak >= 2) break; // → bilan final immédiat
            messages.push({
              role: "user",
              content: [
                "Ta dernière complétion était VIDE. Réponds MAINTENANT directement et complètement à la demande du doctorant,",
                toolsUsed.length > 0
                  ? "en t'appuyant sur les RÉSULTAT OUTIL déjà reçus (cite les références réelles obtenues)."
                  : "sans outil si nécessaire.",
                "N'écris RIEN d'autre : pas de bloc tool, uniquement ta réponse.",
              ].join(" "),
            });
            continue;
          }

          // ── Exécution de l'outil (bornée, jamais de throw) ──
          const toolEventId = `${call.tool.id}-${i}-${Date.now()}`;
          const argsKey = `${call.tool.id}::${JSON.stringify(call.args)}`;
          const emptyArgs = Object.keys(call.args).length === 0;
          sendEvent({
            type: "tool_start",
            id: toolEventId,
            name: call.tool.id,
            label: call.tool.label,
            args: JSON.stringify(call.args),
          });

          // Court-circuit des arguments vides : pas d'exécution inutile, la
          // contre-instruction enseigne le format exact au modèle.
          if (emptyArgs) {
            sendEvent({
              type: "tool_end",
              id: toolEventId,
              name: call.tool.id,
              ok: false,
              elapsedMs: 0,
              preview: "",
              error: "Arguments vides ({}) refusés — fournir au minimum « query » (ou « doi » pour citation_check).",
            });
            toolsUsed.push(call.tool.id);
            degenerateStreak += 1;
            lastFailedCallKey = argsKey;
            messages.push({ role: "assistant", content });
            messages.push({
              role: "user",
              content: correctiveObservation(call.tool, "Argument invalide : « query » (chaîne non vide) est requis."),
            });
            if (degenerateStreak >= 2) break; // → bilan final immédiat
            continue;
          }

          const toolStartedAt = Date.now();
          const outcome = await executeToolSafely(call.tool, call.args);
          const elapsedMs = Date.now() - toolStartedAt;
          const previewSource = outcome.ok ? outcome.dataJson : outcome.summary;
          sendEvent({
            type: "tool_end",
            id: toolEventId,
            name: call.tool.id,
            ok: outcome.ok,
            elapsedMs,
            preview: previewSource.slice(0, PREVIEW_CHARS),
            ...(outcome.ok ? {} : { error: outcome.summary.slice(0, 500) }),
          });
          toolsUsed.push(call.tool.id);

          // Messages pour la jambe suivante : assistant tel quel (bloc
          // conservé) + résultat d'outil injecté (tronqué à 20 000 car).
          messages.push({ role: "assistant", content });
          messages.push({
            role: "user",
            content: outcome.ok
              ? `RÉSULTAT OUTIL ${call.tool.id} : ${outcome.dataJson.slice(0, MAX_RESULT_CHARS)}`
              : correctiveObservation(call.tool, outcome.summary),
          });

          // Garde anti-dégénérescence : deux échecs consecutifs (vides ou
          // identiques) → rupture vers le bilan final immédiat.
          if (!outcome.ok) {
            degenerateStreak = argsKey === lastFailedCallKey ? degenerateStreak + 1 : 1;
            lastFailedCallKey = argsKey;
            if (degenerateStreak >= 2) break; // → bilan final immédiat
          } else {
            degenerateStreak = 0;
            lastFailedCallKey = "";
          }
        }

        // ── BILAN FINAL : borne d'itérations atteinte après un appel d'outil ──
        const elapsedAfterLoop = Date.now() - startedAt;
        if (elapsedAfterLoop + RESERVE_MS > BUDGET_MS) {
          await emitDone(
            `Borne d'itérations (${MAX_ITERATIONS}) atteinte après un appel d'outil, budget horloge insuffisant pour le bilan final — appuyez-vous sur les résultats d'outils affichés`
          );
          return;
        }

        sendEvent({ type: "leg", index: MAX_ITERATIONS + 1, max: MAX_ITERATIONS + 1 });
        bilan = true;
        try {
          const bilanContent = await runLeg(
            [...messages, { role: "system", content: BILAN_SYSTEM_PROMPT }],
            temperature,
            providerConfig
          );
          const bilanText = stripToolBlocks(bilanContent); // bloc tool éventuel : STRIPPÉ sans exécution
          if (bilanText) {
            sendEvent({ type: "text", content: bilanText });
            assistantTexts.push(bilanText);
            await emitDone(
              `Borne d'itérations (${MAX_ITERATIONS}) atteinte : bilan final rédigé sans nouvel appel d'outil`
            );
          } else {
            await emitDone(
              `Borne d'itérations (${MAX_ITERATIONS}) atteinte : bilan final vide, appuyez-vous sur les résultats d'outils affichés`
            );
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : "Échec de la complétion";
          sendEvent({ type: "error", message, errorType: "provider_error" });
        }
      } catch (error) {
        // Filet de sécurité total : l'agent ne doit JAMAIS faire planter la page.
        const message = error instanceof Error ? error.message : "Erreur interne de l'agent";
        sendEvent({ type: "error", message, errorType: "agent_error" });
      } finally {
        finish();
      }
    },
  });

  return new Response(stream, { status: 200, headers: sseHeaders });
}
