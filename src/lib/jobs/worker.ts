// ═══════════════════════════════════════════════════════════════
// ThesisFrame — Worker de la file de tâches (A.8)
// Démarré par src/instrumentation.ts au lancement du serveur Node.
// Boucle : récupération des jobs orphelins → revendication du plus
// ancien job "pending" → exécution par le handler enregistré →
// done/failed persistés. Toutes les opérations longues doivent
// passer par cette file au lieu de nohup.
// ═══════════════════════════════════════════════════════════════

import { db } from "@/lib/db";
import {
  claimNextJob,
  completeJob,
  enqueueJob,
  failJob,
  requeueStaleJobs,
} from "@/lib/jobs/queue";
import { runDeepResearch } from "@/lib/research/deep-research-pipeline";
import {
  AUTO_CHECK_INTERVAL_MS,
  isDueForAutoCheck,
} from "@/lib/veille/check-core";
import { runCheckForSavedSearch } from "@/lib/veille/run-check";
import { detectScannedPages, type ExtractionLimit } from "@/lib/articles/extraction";
import { summarizeDocumentWindowed, parseSummaryMeta, type WindowedSummaryMeta } from "@/lib/articles/windowed-summary";
import {
  buildOcrBlock,
  isOcrLang,
  mergeOcrIntoLimits,
  mergeOcrIntoText,
  pickMainImage,
  planOcrPages,
  resolveOcrMaxPages,
  type OcrPageResult,
} from "@/lib/articles/ocr";

/** Registre des handlers — tout type de job long doit s'y enregistrer. */
type JobHandler = (
  payload: Record<string, unknown>,
  job: { id: string }
) => Promise<unknown>;

const HANDLERS: Record<string, JobHandler> = {
  // Job technique minimal (preuves de bout en bout de la file)
  noop: async (payload) => ({ ok: true, echo: payload }),

  // Recherche approfondie longue — exécutable hors requête HTTP
  "deep-research": async (payload, job) => {
    const prompt = String(payload.prompt ?? "");
    if (prompt.length < 10) throw new Error("prompt manquant (min 10 caractères)");
    const result = await runDeepResearch({
      prompt,
      context: typeof payload.context === "string" ? payload.context : undefined,
      sourceMode: payload.sourceMode === "academic" ? "academic" : "web",
      // Worker sans requête HTTP : configuration IA par défaut de l'instance
      providerConfig: undefined,
      // Traçabilité : la provenance persistée référence le job de la file
      jobId: job.id,
    });
    return result;
  },

  // Vérification automatique d'une veille (specs/veille-check-auto T4) —
  // même séquence que le check manuel (run-check) ; VeilleNotFoundError /
  // SourceFetchError sont enregistrées comme échecs de job (CA-2.3).
  "veille-check": async (payload) => {
    const savedSearchId = String(payload.savedSearchId ?? "");
    if (!savedSearchId) throw new Error("savedSearchId manquant");
    return runCheckForSavedSearch(savedSearchId, VEILLE_CHECK_ORIGIN);
  },

  // OCR des pages scannées d'un PDF importé (specs/article-ocr-async) —
  // séquentiel strict : 1 page à la fois, moteur terminé entre chaque page
  // (CA-1.5), progression écrite dans le job (CA-1.1), bloc marqué fusionné
  // au texte sans écraser le natif (CA-1.2), limites mises à jour (CA-1.3).
  "article-import-ocr": async (payload, job) => {
    const importedDocId = String(payload.importedDocId ?? "");
    if (!importedDocId) throw new Error("importedDocId manquant");
    const lang = isOcrLang(payload.lang) ? payload.lang : "fra";
    const maxPages = resolveOcrMaxPages(
      typeof payload.maxPages === "number" ? payload.maxPages : (process.env.OCR_MAX_PAGES ?? null)
    );

    const doc = await db.importedDoc.findUnique({ where: { id: importedDocId } });
    if (!doc) throw new Error("Document importé introuvable — il a peut-être été supprimé.");
    if (doc.fileType !== "pdf")
      throw new Error("L'OCR ne s'applique qu'aux documents PDF.");
    if (!doc.data)
      throw new Error(
        "Octets du PDF non conservés pour ce document (import antérieur à l'OCR) — réimportez le PDF puis relancez l'OCR."
      );

    // Pages réellement sans texte, recalculées depuis le fichier conservé
    const { extractPdf } = await import("@/lib/articles/extraction");
    const { pages } = await extractPdf(Buffer.from(doc.data));
    const { emptyPages } = detectScannedPages(pages);
    if (emptyPages.length === 0)
      throw new Error(
        "Aucune page scannée détectée — le texte est déjà extractible, l'OCR est inutile."
      );
    const plan = planOcrPages(emptyPages, maxPages);

    const { getDocumentProxy, extractImages } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(Buffer.from(doc.data)));
    const { bitmapToPng, ocrPage } = await import("@/lib/articles/ocr-engine");

    const results: OcrPageResult[] = [];
    const total = plan.pagesToOcr.length;
    for (let i = 0; i < total; i++) {
      const pageNo = plan.pagesToOcr[i];
      await db.job.update({
        where: { id: job.id },
        data: {
          progress: Math.round((i / total) * 100),
          progressNote: `Page ${i + 1}/${total} (page PDF ${pageNo}) en cours…`,
        },
      });
      try {
        const images = await extractImages(pdf, pageNo);
        const main = pickMainImage(
          images.map((img) => ({
            data: img.data,
            width: img.width,
            height: img.height,
            channels: img.channels,
          }))
        );
        if (!main) {
          results.push({
            page: pageNo,
            text: "",
            confidence: null,
            error: "aucune image exploitable sur cette page",
          });
          continue;
        }
        const png = await bitmapToPng(main);
        const ocr = await ocrPage(png, lang);
        results.push({
          page: pageNo,
          text: ocr.text,
          confidence: ocr.confidence,
          error: ocr.text.length === 0 ? "aucun texte reconnu" : null,
        });
      } catch (e) {
        // Honnêteté par page : l'échec d'une page n'annule pas les autres
        results.push({
          page: pageNo,
          text: "",
          confidence: null,
          error: e instanceof Error ? e.message.slice(0, 200) : "erreur inconnue",
        });
      } finally {
        // ── Correctif cycle ocr-rss-purge (T3) ──
        // Le proxy pdf.js (créé UNE fois par job) retient les données de
        // pages décodées au fil des extractImages — mémoire ATTEIGNABLE,
        // donc jamais collectée (mesuré 2026-10-08 : croissance monotone
        // +36 Mo/page, OOM kernel à la page 28/30 d'un job de 30 ; specs/
        // ocr-rss-purge/preuves.md). cleanup() libère les caches de page
        // entre deux pages → courbe RSS plate (2,2-2,4 Go constants sur
        // 30 pages, confiance inchangée). Garde `typeof` + tolérance
        // d'erreur : la suite du job ne dépend jamais du cleanup.
        try {
          const doc = pdf as unknown as { cleanup?: () => Promise<void> };
          if (typeof doc.cleanup === "function") await doc.cleanup();
        } catch {
          /* la suite du job ne dépend pas du cleanup */
        }
      }
    }

    const succeeded = results.filter((r) => r.error === null);
    if (total > 0 && succeeded.length === 0) {
      throw new Error(
        `OCR échoué sur toutes les pages (${total}) — premier motif : ${results[0]?.error ?? "inconnu"}`
      );
    }

    const avgConfidence =
      succeeded.length > 0
        ? succeeded.reduce((s, r) => s + (r.confidence ?? 0), 0) / succeeded.length
        : null;
    const block = buildOcrBlock(results, { lang });
    const newText = mergeOcrIntoText(doc.text, block);
    const limits = mergeOcrIntoLimits(parseLimitsSafe(doc.limits), {
      lang,
      pagesProcessed: results.length,
      pagesNoImage: results.filter((r) => r.error === "aucune image exploitable sur cette page").length,
      pagesNoText: results.filter((r) => r.error === "aucun texte reconnu").length,
      remaining: plan.remaining,
      overLimit: plan.remaining.length,
      avgConfidence,
    });
    await db.importedDoc.update({
      where: { id: importedDocId },
      data: { text: newText, limits: JSON.stringify(limits) },
    });

    // Clôture de la progression (CA-1.1) — le completeJob du worker ne
    // connaît pas la sémantique OCR de ces colonnes
    await db.job.update({
      where: { id: job.id },
      data: {
        progress: 100,
        progressNote: `Terminé — ${results.length} page(s) OCR (${lang}), confiance moyenne ${
          avgConfidence !== null ? `${Math.round(avgConfidence)} %` : "non calculable"
        }`,
      },
    });

    return {
      lang,
      pagesProcessed: results.length,
      pagesWithText: succeeded.filter((r) => r.text.length > 0).length,
      pagesFailed: results.filter((r) => r.error !== null).map((r) => r.page),
      remainingPages: plan.remaining.length,
      avgConfidence: avgConfidence !== null ? Math.round(avgConfidence) : null,
      textLength: newText.length,
    };
  },

  // Résumé fenêtré d'un document importé (pattern RLM — Feynman).
  // Longue opération (N fenêtres × passe LLM + consolidation) : file de
  // tâches obligatoire, progression par fenêtre, méta honnêtes
  // (fenêtres échouées/non lues → « Lacunes de couverture ») persistées.
  "article-import-summary": async (payload, job) => {
    const importedDocId = String(payload.importedDocId ?? "");
    if (!importedDocId) throw new Error("importedDocId manquant");

    const doc = await db.importedDoc.findUnique({ where: { id: importedDocId } });
    if (!doc) throw new Error("Document importé introuvable — il a peut-être été supprimé.");
    if (doc.text.trim().length < 400) {
      throw new Error(
        "Le document ne contient pas assez de texte à résumer (extraction vide ou trop courte)."
      );
    }

    // Lacunes héritées de l'extraction (OCR partiel, pages manquantes) —
    // reportées honnêtement dans les « Lacunes de couverture » du résumé.
    const extraGaps: string[] = [];
    for (const limit of parseLimitsSafe(doc.limits)) {
      if (limit.kind === "scanned" || limit.kind === "ocr") {
        extraGaps.push(`Extraction : ${limit.detail}`);
      }
    }

    const result = await summarizeDocumentWindowed(doc.text, {
      label: doc.filename,
      providerConfig: undefined,
      extraCoverageGaps: extraGaps.slice(0, 5),
      onProgress: async (done, total, note) => {
        await db.job.update({
          where: { id: job.id },
          data: {
            progress: Math.round((done / total) * 100),
            progressNote: note,
          },
        });
      },
    });

    // Le résumé précédent (s'il existait) est écrasé — meta garde la trace.
    const previous = parseSummaryMeta(doc.summaryMeta);
    await db.importedDoc.update({
      where: { id: importedDocId },
      data: {
        summary: result.summary,
        summaryMeta: JSON.stringify({
          ...result.meta,
          regeneratedAt: new Date().toISOString(),
          previousRun: previous
            ? { tier: previous.tier, windowsSummarized: previous.windowsSummarized }
            : null,
        } satisfies WindowedSummaryMeta & { regeneratedAt: string; previousRun: unknown }),
      },
    });

    // Clôture de la progression
    await db.job.update({
      where: { id: job.id },
      data: {
        progress: 100,
        progressNote: `Terminé — ${result.meta.windowsSummarized}/${result.meta.windowsPlanned} fenêtre(s) résumée(s), tier ${result.meta.tier}${result.meta.windowsUnread > 0 ? `, ${result.meta.windowsUnread} fenêtre(s) non lue(s)` : ""}`,
      },
    });

    return {
      tier: result.meta.tier,
      windowsPlanned: result.meta.windowsPlanned,
      windowsSummarized: result.meta.windowsSummarized,
      windowsFailed: result.meta.windowsFailed,
      windowsUnread: result.meta.windowsUnread,
      summaryChars: result.summary.length,
      durationMs: result.meta.durationMs,
    };
  },
};

function parseLimitsSafe(limitsJson: string): ExtractionLimit[] {
  try {
    const parsed = JSON.parse(limitsJson || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((l) => l && typeof l.kind === "string" && typeof l.detail === "string")
      .map((l) => ({ kind: l.kind as ExtractionLimit["kind"], detail: l.detail as string }));
  } catch {
    return [];
  }
}

export function getRegisteredJobTypes(): string[] {
  return Object.keys(HANDLERS);
}

const POLL_INTERVAL_MS = 3_000;
const STALE_SWEEP_EVERY_MS = 60_000;
const VEILLE_SWEEP_EVERY_MS = 60_000; // specs/veille-check-auto — balayage de planification

/** Origine interne pour les auto-fetch du worker (aucune requête HTTP entrante ici). */
const VEILLE_CHECK_ORIGIN = `http://127.0.0.1:${process.env.PORT ?? 3000}`;

interface WorkerState {
  started: boolean;
  timer: NodeJS.Timeout | null;
  lastSweep: number;
  lastVeilleSweep: number;
}

// Cache global — survit aux recompilations HMR du module
const globalForWorker = globalThis as unknown as {
  __tfJobWorker?: WorkerState;
};

/**
 * Balayage de planification des vérifications automatiques (specs/veille-check-auto T4).
 * Chaque veille `autoCheck=true` échue reçoit AU PLUS UN job "veille-check" en
 * attente/en cours (garde anti-empilement CA-2.2) — le handler exécute exactement
 * la même séquence que le check manuel (CA-2.1).
 */
async function sweepDueVeilleChecks(): Promise<void> {
  const now = new Date();
  const candidates = await db.savedSearch.findMany({
    where: { autoCheck: true },
    select: { id: true, lastCheckedAt: true },
  });
  for (const veille of candidates) {
    if (!isDueForAutoCheck(true, veille.lastCheckedAt, now, AUTO_CHECK_INTERVAL_MS)) {
      continue;
    }
    // Anti-empilement : un job pending/running pour cette veille suffit.
    const inFlight = await db.job.findFirst({
      where: {
        type: "veille-check",
        status: { in: ["pending", "running"] },
        payload: { contains: veille.id },
      },
      select: { id: true },
    });
    if (inFlight) continue;
    await enqueueJob("veille-check", { savedSearchId: veille.id });
    console.warn(`[job-worker] Vérification automatique programmée pour la veille ${veille.id}`);
  }
}

async function processOneJob(): Promise<boolean> {
  const job = await claimNextJob();
  if (!job) return false;

  const handler = HANDLERS[job.type];
  if (!handler) {
    await failJob(job.id, `Type de job inconnu : ${job.type}`);
    return true;
  }

  console.warn(`[job-worker] Exécution du job ${job.id} (${job.type})`);
  try {
    const payload = JSON.parse(job.payload || "{}") as Record<string, unknown>;
    const result = await handler(payload, { id: job.id });
    await completeJob(job.id, result);
    console.warn(`[job-worker] Job ${job.id} (${job.type}) terminé`);
  } catch (error) {
    await failJob(job.id, error);
    console.error(`[job-worker] Job ${job.id} (${job.type}) échoué :`, error);
  }
  return true;
}

export function startJobWorker(): void {
  const state: WorkerState = (globalForWorker.__tfJobWorker ??= {
    started: false,
    timer: null,
    lastSweep: 0,
    lastVeilleSweep: 0,
  });
  if (state.started) return;
  state.started = true;

  console.warn("[job-worker] Démarrage — file de tâches persistante (A.8)");

  // Reprise des jobs orphelins dès le démarrage (crash / redémarrage)
  requeueStaleJobs()
    .then((n) => {
      if (n > 0) console.warn(`[job-worker] ${n} job(s) orphelin(s) requalifié(s) en attente`);
    })
    .catch(() => undefined);

  const tick = async () => {
    try {
      const now = Date.now();
      if (now - state.lastSweep > STALE_SWEEP_EVERY_MS) {
        state.lastSweep = now;
        const n = await requeueStaleJobs();
        if (n > 0) console.warn(`[job-worker] ${n} job(s) orphelin(s) requalifié(s) en attente`);
      }
      if (now - state.lastVeilleSweep > VEILLE_SWEEP_EVERY_MS) {
        state.lastVeilleSweep = now;
        await sweepDueVeilleChecks();
      }
      // Traite au plus un job par tick — la boucle suivante enchaîne s'il y en a d'autres
      await processOneJob();
    } catch (error) {
      console.error("[job-worker] Erreur de boucle :", error);
    }
  };

  state.timer = setInterval(tick, POLL_INTERVAL_MS);
  // Ne bloque pas l'arrêt propre du processus
  if (typeof state.timer.unref === "function") state.timer.unref();
}
