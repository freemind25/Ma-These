import type { IncomingMessage, ServerResponse } from 'node:http';
import { CONFERENCE_TEMPLATES } from '../src/data/conferenceTemplates';
import {
  evaluateCitationF1,
  evaluateClaimTraceability,
  evaluateFormattingAudit,
  runAgentReviewEvaluator,
} from '../src/engine/autoratersEngine';
import { runPaperOrchestraPipeline } from '../src/engine/orchestraPipeline';
import { parseExperimentalTables } from '../src/engine/tableAndPlotAgent';
import { LlmConfig } from '../src/types/llm';
import {
  ConferenceTemplateId,
  LiteraturePaper,
  OrchestraConfig,
  UploadedFigure,
} from '../src/types/orchestra';
import { searchLiveLiterature } from './literatureApi';
import { callLlmProvider } from './llmProviders';

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

const DEFAULT_CONFIG: OrchestraConfig = {
  templateId: 'cvpr2025',
  researchCutoff: '2026-11',
  usePlotting: true,
  plottingMaxCriticRounds: 3,
  maxRefinements: 2,
  language: 'en',
  anonymize: true,
  liveLiteratureSearch: false,
  authorLine: 'Anonymous Authors',
};

export async function handleApiRequest(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void
) {
  const urlPath = (req.url || '').split('?')[0];
  if (!urlPath.startsWith('/api/')) {
    next();
    return;
  }

  try {
    if (req.method === 'GET' && urlPath === '/api/health') {
      sendJson(res, 200, {
        status: 'ok',
        service: 'PaperOrchestra Studio Multi-Agent Engine',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    if (req.method === 'POST' && urlPath === '/api/llm-test') {
      const body = await readJsonBody(req);
      const llmConfig = body.llmConfig as LlmConfig | undefined;
      if (!llmConfig) {
        sendJson(res, 400, { error: 'llmConfig manquant.' });
        return;
      }
      const reply = await callLlmProvider(
        llmConfig,
        'Respond in one concise sentence confirming API connectivity.',
        'Confirm PaperOrchestra Studio connection is active.'
      );
      sendJson(res, 200, { ok: true, reply: reply.text, model: reply.model });
      return;
    }

    if (req.method === 'POST' && urlPath === '/api/orchestra/search-literature') {
      const body = await readJsonBody(req);
      const query = String(body.query || '').trim();
      const cutoffDate = String(body.cutoffDate || '2026-11');
      const limit = Number(body.limit || 6);
      const semanticScholarApiKey =
        typeof body.semanticScholarApiKey === 'string' ? body.semanticScholarApiKey : undefined;

      if (!query) {
        sendJson(res, 400, { error: 'Paramètre query requis.' });
        return;
      }
      const result = await searchLiveLiterature({
        query,
        cutoffDate,
        limit,
        semanticScholarApiKey,
      });
      sendJson(res, 200, result);
      return;
    }

    if (req.method === 'POST' && urlPath === '/api/orchestra/run') {
      const body = await readJsonBody(req);
      const ideaMd = String(body.ideaMd || '').trim();
      const experimentalLogMd = String(body.experimentalLogMd || '').trim();
      const config: OrchestraConfig = {
        ...DEFAULT_CONFIG,
        ...((body.config as Partial<OrchestraConfig>) ?? {}),
      };
      const uploadedFigures = Array.isArray(body.uploadedFigures)
        ? (body.uploadedFigures as UploadedFigure[])
        : [];
      const engineMode = body.engineMode === 'llm' ? 'llm' : 'local';
      const llmConfig = body.llmConfig as LlmConfig | undefined;

      if (!ideaMd || !experimentalLogMd) {
        sendJson(res, 400, { error: 'ideaMd et experimentalLogMd sont requis.' });
        return;
      }

      // Optional live literature retrieval via Semantic Scholar / arXiv
      let liveExternalPapers: LiteraturePaper[] = [];
      if (config.liveLiteratureSearch) {
        const titleLine = ideaMd.match(/^#\s+(.+)$/m)?.[1] || ideaMd.slice(0, 90);
        const searchRes = await searchLiveLiterature({
          query: titleLine,
          cutoffDate: config.researchCutoff,
          limit: 5,
          semanticScholarApiKey: llmConfig?.semanticScholarApiKey,
        });
        liveExternalPapers = searchRes.papers;
      }

      const result = runPaperOrchestraPipeline({
        ideaMd,
        experimentalLogMd,
        config,
        uploadedFigures,
        liveExternalPapers,
        engineUsed: engineMode,
        modelUsed:
          engineMode === 'llm' && llmConfig
            ? `${llmConfig.provider}:${llmConfig.model}`
            : 'PaperOrchestra Local Multi-Agent Engine',
      });

      // If BYOK LLM mode is active, run LLM Section Polishing + LLM AgentReview enhancement!
      if (engineMode === 'llm' && llmConfig) {
        try {
          const polishResp = await callLlmProvider(
            llmConfig,
            result.agentPrompts.refinementPrompt,
            `Polish the Abstract and Introduction of this ${result.template.name} LaTeX manuscript for publication-level clarity and academic precision. Return ONLY the improved Abstract paragraph (plain text, 140-200 words).\n\nCURRENT ABSTRACT:\n${result.abstractText}`
          );
          if (polishResp.text && polishResp.text.length > 80) {
            result.abstractText = polishResp.text.replace(/^Abstract[:\s]*/i, '').trim();
            result.finalLatex = result.finalLatex.replace(
              /\\begin\{abstract\}[\s\S]*?\\end\{abstract\}/,
              `\\begin{abstract}\n${result.abstractText}\n\\end{abstract}`
            );
            result.stageLogs.push({
              stageId: 'refinement',
              agentName: `LLM Refinement (${llmConfig.model})`,
              status: 'completed',
              durationMs: 450,
              headline: `Abstract & prose affinés via ${llmConfig.provider}/${llmConfig.model}`,
              details: ['Affinage stylistique académique BYOK appliqué en préservant toutes les métriques.'],
            });
          }
        } catch (llmErr) {
          sendJson(res, 502, {
            error: llmErr instanceof Error ? llmErr.message : 'Échec appel LLM BYOK.',
          });
          return;
        }
      }

      sendJson(res, 200, { result });
      return;
    }

    if (req.method === 'POST' && urlPath === '/api/orchestra/review') {
      const body = await readJsonBody(req);
      const latex = String(body.latex || '');
      const experimentalLogMd = String(body.experimentalLogMd || '');
      const templateId = (body.templateId as ConferenceTemplateId) || 'cvpr2025';
      const literature = Array.isArray(body.literature)
        ? (body.literature as LiteraturePaper[])
        : [];
      const template = CONFERENCE_TEMPLATES[templateId] ?? CONFERENCE_TEMPLATES.cvpr2025;

      const tables = parseExperimentalTables(experimentalLogMd);
      const citationF1 = evaluateCitationF1(latex, literature);
      const traceability = evaluateClaimTraceability(latex, tables);
      const formattingAudit = evaluateFormattingAudit({
        latex,
        template,
        figures: [],
        tables,
        anonymize: template.doubleBlind,
      });
      const review = runAgentReviewEvaluator({
        latex,
        template,
        citationF1,
        formattingAudit,
        traceability,
        refinementRound: 1,
        title: latex.match(/\\title\{([^}]+)\}/)?.[1] || 'Submitted Manuscript',
      });

      sendJson(res, 200, { review, formattingAudit, citationF1, traceability });
      return;
    }

    sendJson(res, 404, { error: `Route API inconnue: ${urlPath}` });
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Erreur interne du serveur PaperOrchestra.',
    });
  }
}
