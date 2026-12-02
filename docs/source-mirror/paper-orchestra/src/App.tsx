import React, { useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Settings,
  Cpu,
  Play,
  Loader2,
  Upload,
  FileCode2,
  BookOpen,
  Award,
  Terminal,
  Package,
  CheckCircle2,
  Clock,
  ImagePlus,
  Trash2,
  Copy,
  Check,
  Music,
} from 'lucide-react';
import { AutoratersPanel } from './components/AutoratersPanel';
import { LiteratureAndPlotsPanel } from './components/LiteratureAndPlotsPanel';
import { LlmSettingsModal } from './components/LlmSettingsModal';
import { ManuscriptPreviewPanel } from './components/ManuscriptPreviewPanel';
import { CONFERENCE_TEMPLATE_LIST, CONFERENCE_TEMPLATES } from './data/conferenceTemplates';
import { ORCHESTRA_SAMPLE_KITS } from './data/orchestraSamples';
import { buildReferencesBibTeX } from './engine/literatureEngine';
import { generateOverleafZipBlob } from './engine/orchestraExport';
import { runPaperOrchestraPipeline } from './engine/orchestraPipeline';
import { EngineMode, LlmConfig, PROVIDER_PRESETS } from './types/llm';
import {
  ConferenceTemplateId,
  LiteraturePaper,
  OrchestraConfig,
  OrchestraRunResult,
  UploadedFigure,
} from './types/orchestra';

const DEFAULT_LLM_CONFIG: LlmConfig = {
  provider: 'gemini',
  apiKey: '',
  model: PROVIDER_PRESETS.gemini.defaultModel,
  baseUrl: '',
  temperature: 0.4,
  semanticScholarApiKey: '',
};

const DEFAULT_ORCHESTRA_CONFIG: OrchestraConfig = {
  templateId: 'cvpr2025',
  researchCutoff: '2026-11',
  usePlotting: true,
  plottingMaxCriticRounds: 3,
  maxRefinements: 2,
  language: 'en',
  anonymize: true,
  liveLiteratureSearch: false,
  authorLine: 'Ambitious AI Researcher, AI Research Institute',
};

function isOfflineStandalone(): boolean {
  if (import.meta.env.VITE_SINGLEFILE === 'true') return true;
  if (typeof window === 'undefined') return false;
  return !window.location.host || window.location.protocol === 'file:';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<
    'materials' | 'manuscript' | 'literature' | 'autoraters' | 'prompts'
  >('materials');

  const [engineMode, setEngineMode] = useState<EngineMode>('local');
  const [llmConfig, setLlmConfig] = useState<LlmConfig>(DEFAULT_LLM_CONFIG);
  const [llmModalOpen, setLlmModalOpen] = useState(false);

  const [ideaMd, setIdeaMd] = useState<string>(ORCHESTRA_SAMPLE_KITS[0].ideaMd);
  const [experimentalLogMd, setExperimentalLogMd] = useState<string>(
    ORCHESTRA_SAMPLE_KITS[0].experimentalLogMd
  );
  const [config, setConfig] = useState<OrchestraConfig>(DEFAULT_ORCHESTRA_CONFIG);
  const [uploadedFigures, setUploadedFigures] = useState<UploadedFigure[]>([]);

  const [result, setResult] = useState<OrchestraRunResult>(() =>
    runPaperOrchestraPipeline({
      ideaMd: ORCHESTRA_SAMPLE_KITS[0].ideaMd,
      experimentalLogMd: ORCHESTRA_SAMPLE_KITS[0].experimentalLogMd,
      config: DEFAULT_ORCHESTRA_CONFIG,
    })
  );

  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedPromptKey, setCopiedPromptKey] = useState<string | null>(null);

  const ideaFileRef = useRef<HTMLInputElement>(null);
  const logFileRef = useRef<HTMLInputElement>(null);
  const figFileRef = useRef<HTMLInputElement>(null);

  const activeTemplate = useMemo(
    () => CONFERENCE_TEMPLATES[config.templateId],
    [config.templateId]
  );

  const handleLoadSample = (sampleId: string) => {
    const kit = ORCHESTRA_SAMPLE_KITS.find((s) => s.id === sampleId);
    if (!kit) return;
    const nextCfg: OrchestraConfig = {
      ...config,
      templateId: kit.venue,
      language: kit.language,
    };
    setIdeaMd(kit.ideaMd);
    setExperimentalLogMd(kit.experimentalLogMd);
    setConfig(nextCfg);
    setErrorMsg(null);
    const immediate = runPaperOrchestraPipeline({
      ideaMd: kit.ideaMd,
      experimentalLogMd: kit.experimentalLogMd,
      config: nextCfg,
      uploadedFigures,
    });
    setResult(immediate);
  };

  const handleRunOrchestra = async () => {
    if (!ideaMd.trim() || !experimentalLogMd.trim()) {
      setErrorMsg('Veuillez fournir à la fois idea.md et experimental_log.md.');
      return;
    }

    if (engineMode === 'llm' && llmConfig.provider !== 'ollama' && !llmConfig.apiKey.trim()) {
      setLlmModalOpen(true);
      setErrorMsg('Configurez votre clé API LLM ou basculez en mode Local Multi-Agents.');
      return;
    }

    setErrorMsg(null);
    setIsRunning(true);

    if (engineMode === 'local' && (!config.liveLiteratureSearch || isOfflineStandalone())) {
      const localRes = runPaperOrchestraPipeline({
        ideaMd,
        experimentalLogMd,
        config,
        uploadedFigures,
      });
      setResult(localRes);
      setActiveTab('manuscript');
      setIsRunning(false);
      return;
    }

    try {
      const res = await fetch('/api/orchestra/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ideaMd,
          experimentalLogMd,
          config,
          uploadedFigures,
          engineMode,
          llmConfig: engineMode === 'llm' ? llmConfig : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Erreur serveur (${res.status})`);
      setResult(data.result);
      setActiveTab('manuscript');
    } catch (err) {
      if (engineMode === 'local') {
        const fallback = runPaperOrchestraPipeline({
          ideaMd,
          experimentalLogMd,
          config,
          uploadedFigures,
        });
        setResult(fallback);
        setActiveTab('manuscript');
      } else {
        setErrorMsg(err instanceof Error ? err.message : "Échec de l'orchestration.");
      }
    } finally {
      setIsRunning(false);
    }
  };

  const handleUploadText = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (txt: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setter(String(reader.result ?? ''));
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleUploadFigure = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    for (const file of files) {
      const reader = new FileReader();
      reader.onload = () => {
        setUploadedFigures((prev) => [
          ...prev,
          {
            id: `uf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            name: file.name,
            caption: `Figure utilisateur (${file.name})`,
            dataUrl: String(reader.result ?? ''),
          },
        ]);
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const handleAddLiteraturePaper = (paper: LiteraturePaper) => {
    setResult((prev) => {
      if (prev.literature.some((p) => p.citationKey === paper.citationKey)) return prev;
      const nextLit = [...prev.literature, paper];
      return {
        ...prev,
        literature: nextLit,
        bibtex: buildReferencesBibTeX(nextLit),
      };
    });
  };

  return (
    <div className="min-h-screen bg-[#F6F4EE] text-[#14171A]">
      {/* Top Studio Header */}
      <header className="sticky top-0 z-30 border-b border-[#E5E2DA] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E] text-white shadow-xs">
              <Music className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-editorial text-lg font-bold tracking-tight text-[#14171A]">
                  PaperOrchestra Studio
                </h1>
                <span className="rounded-full bg-teal-50 px-2 py-0.5 font-mono text-[10px] font-bold text-teal-900 ring-1 ring-teal-200">
                  5 Agents · LaTeX + Autoraters
                </span>
              </div>
              <p className="text-[11px] text-[#646B73]">
                Reverse-engineered d’après <code>google-research/paper-orchestra</code> · Outline →
                Littérature ‖ Plots → Sections → AgentReview & SxS
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Local vs BYOK LLM Toggle */}
            <div className="flex items-center rounded-xl border border-[#E2DFD7] bg-[#FAF9F6] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setEngineMode('local')}
                className={`rounded-lg px-2.5 py-1.5 font-semibold transition ${
                  engineMode === 'local'
                    ? 'bg-[#14171A] text-white'
                    : 'text-[#525860] hover:text-[#14171A]'
                }`}
              >
                Local (0 €)
              </button>
              <button
                type="button"
                onClick={() => setEngineMode('llm')}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold transition ${
                  engineMode === 'llm'
                    ? 'bg-[#0F766E] text-white'
                    : 'text-[#525860] hover:text-[#14171A]'
                }`}
              >
                <Cpu className="h-3.5 w-3.5" />
                BYOK LLM
              </button>
            </div>

            <button
              type="button"
              onClick={() => setLlmModalOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-[#DCD8CE] bg-white px-3 py-1.5 text-xs font-semibold text-[#2B3036] hover:bg-[#F3F1EC]"
            >
              <Settings className="h-3.5 w-3.5 text-[#0F766E]" />
              API / S2
            </button>

            <button
              type="button"
              onClick={async () => {
                const blob = await generateOverleafZipBlob(result);
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `paper-orchestra-overleaf-${result.template.id}.zip`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0D625B]"
            >
              <Package className="h-3.5 w-3.5" />
              Overleaf (.zip)
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-4 px-4 py-5 sm:px-6">
        {/* 5-Agent Live Pipeline Stepper */}
        <div className="grid gap-2 sm:grid-cols-5">
          {result.stageLogs.map((stage, idx) => (
            <div
              key={stage.stageId}
              className="rounded-xl border border-[#E5E2DA] bg-white p-3 shadow-2xs"
            >
              <div className="flex items-center justify-between text-[10px] font-mono">
                <span className="font-bold text-[#0F766E]">
                  ÉTAPE {idx === 1 ? '2A' : idx === 2 ? '2B' : idx === 3 ? '3' : idx === 4 ? '4' : '1'}
                </span>
                <span className="flex items-center gap-1 text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" /> {stage.durationMs}ms
                </span>
              </div>
              <div className="mt-1 truncate text-xs font-bold text-[#14171A]">
                {stage.agentName}
              </div>
              <p className="mt-0.5 line-clamp-2 text-[10.5px] leading-snug text-[#646B73]">
                {stage.headline}
              </p>
            </div>
          ))}
        </div>

        {/* Main Studio Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5E2DA] bg-white p-2 shadow-xs">
          <div className="flex flex-wrap gap-1">
            {[
              { id: 'materials', icon: Sparkles, label: '1. Matériaux & Orchestration' },
              { id: 'manuscript', icon: FileCode2, label: `2. Manuscrit LaTeX (${result.template.shortName})` },
              {
                id: 'literature',
                icon: BookOpen,
                label: `3. Littérature (${result.literature.length}) & Plots (${result.figures.length})`,
              },
              {
                id: 'autoraters',
                icon: Award,
                label: `4. AgentReview (${result.finalReview.scores.overall}/10) & SxS`,
              },
              { id: 'prompts', icon: Terminal, label: '5. Prompts & Logs' },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    activeTab === tab.id
                      ? 'bg-[#0F766E] text-white shadow-xs'
                      : 'text-[#525860] hover:bg-[#FAF9F6] hover:text-[#14171A]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={isRunning}
            onClick={() => void handleRunOrchestra()}
            className="flex items-center gap-1.5 rounded-xl bg-[#14171A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0F766E] disabled:opacity-50"
          >
            {isRunning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            {isRunning ? 'Orchestration en cours...' : 'Lancer les 5 Agents'}
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900">
            <strong>Attention :</strong> {errorMsg}
          </div>
        )}

        {/* ==================== TAB 1: MATERIALS & ORCHESTRATION ==================== */}
        {activeTab === 'materials' && (
          <div className="grid gap-4 lg:grid-cols-12">
            {/* Left: Conference Template + Multi-Agent Parameters */}
            <div className="space-y-4 lg:col-span-4">
              {/* Sample Kits */}
              <div className="rounded-2xl border border-[#E5E2DA] bg-white p-4 shadow-xs">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#2B3036]">
                  Kits de Recherche Prêts en 1 Clic
                </h2>
                <div className="mt-2.5 space-y-2">
                  {ORCHESTRA_SAMPLE_KITS.map((kit) => (
                    <button
                      key={kit.id}
                      type="button"
                      onClick={() => handleLoadSample(kit.id)}
                      className="flex w-full items-center justify-between rounded-xl border border-[#E5E2DA] bg-[#FAF9F6] px-3 py-2.5 text-left transition hover:border-[#0F766E] hover:bg-teal-50/40"
                    >
                      <div>
                        <div className="text-xs font-bold text-[#14171A]">{kit.label}</div>
                        <div className="text-[10.5px] text-[#646B73]">
                          Template {kit.venue.toUpperCase()} · Langue {kit.language.toUpperCase()}
                        </div>
                      </div>
                      <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[#0F766E] ring-1 ring-teal-200">
                        {kit.badge}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Pipeline Configuration */}
              <div className="space-y-3.5 rounded-2xl border border-[#E5E2DA] bg-white p-4 shadow-xs text-xs">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#2B3036]">
                  Configuration du Pipeline (CLI Parity)
                </h2>

                <div>
                  <label className="mb-1 block font-semibold text-[#3C4249]">
                    Template de Conférence LaTeX (<code>--latex_template_dir</code>)
                  </label>
                  <select
                    value={config.templateId}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        templateId: e.target.value as ConferenceTemplateId,
                      }))
                    }
                    className="w-full rounded-lg border border-[#DCD8CE] bg-[#FAF9F6] px-3 py-2 text-xs font-medium outline-none focus:border-[#0F766E]"
                  >
                    {CONFERENCE_TEMPLATE_LIST.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.columns} col., max {t.maxMainPages} p.)
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[10.5px] text-[#646B73]">
                    Citations <code>{activeTemplate.citationCommand}</code> · Légendes tableaux :{' '}
                    <strong>{activeTemplate.tableCaptionPosition === 'above' ? 'au-dessus' : 'en dessous'}</strong>
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block font-semibold text-[#3C4249]">
                      Date Cutoff (<code>--research_cutoff</code>)
                    </label>
                    <input
                      type="month"
                      value={config.researchCutoff}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, researchCutoff: e.target.value }))
                      }
                      className="w-full rounded-lg border border-[#DCD8CE] bg-[#FAF9F6] px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#3C4249]">
                      Langue du Manuscrit
                    </label>
                    <select
                      value={config.language}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          language: e.target.value as 'en' | 'fr',
                        }))
                      }
                      className="w-full rounded-lg border border-[#DCD8CE] bg-[#FAF9F6] px-2.5 py-1.5 text-xs"
                    >
                      <option value="en">English (Conference)</option>
                      <option value="fr">Français académique</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block font-semibold text-[#3C4249]">
                      Tours Critique Plots
                    </label>
                    <select
                      value={config.plottingMaxCriticRounds}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          plottingMaxCriticRounds: Number(e.target.value),
                        }))
                      }
                      className="w-full rounded-lg border border-[#DCD8CE] bg-[#FAF9F6] px-2.5 py-1.5 font-mono text-xs"
                    >
                      {[1, 2, 3].map((n) => (
                        <option key={n} value={n}>
                          {n} tour(s)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-[#3C4249]">
                      Boucles Refinement
                    </label>
                    <select
                      value={config.maxRefinements}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          maxRefinements: Number(e.target.value),
                        }))
                      }
                      className="w-full rounded-lg border border-[#DCD8CE] bg-[#FAF9F6] px-2.5 py-1.5 font-mono text-xs"
                    >
                      {[1, 2, 3].map((n) => (
                        <option key={n} value={n}>
                          {n} itération(s)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2 border-t border-[#EFECE6] pt-3">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={config.usePlotting}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, usePlotting: e.target.checked }))
                      }
                      className="accent-[#0F766E]"
                    />
                    <span>Activer <strong>PlottingAgent</strong> (diagrammes & graphes SVG + .py)</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={config.liveLiteratureSearch}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          liveLiteratureSearch: e.target.checked,
                        }))
                      }
                      className="accent-[#0F766E]"
                    />
                    <span>Recherche bibliographique en direct (Semantic Scholar / arXiv)</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={config.anonymize}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, anonymize: e.target.checked }))
                      }
                      className="accent-[#0F766E]"
                    />
                    <span>Soumission double-aveugle (anonymisation CVPR/ICLR)</span>
                  </label>
                </div>

                {/* Optional User Figures Upload */}
                <div className="border-t border-[#EFECE6] pt-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#3C4249]">
                      Figures fournies ({uploadedFigures.length})
                    </span>
                    <input
                      ref={figFileRef}
                      type="file"
                      multiple
                      accept="image/png,image/jpeg,image/svg+xml"
                      onChange={handleUploadFigure}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => figFileRef.current?.click()}
                      className="flex items-center gap-1 rounded-lg border border-[#DCD8CE] bg-[#FAF9F6] px-2.5 py-1 text-[11px] font-semibold hover:bg-[#EFECE6]"
                    >
                      <ImagePlus className="h-3.5 w-3.5 text-[#0F766E]" />
                      Ajouter figure
                    </button>
                  </div>
                  {uploadedFigures.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      {uploadedFigures.map((uf) => (
                        <div
                          key={uf.id}
                          className="flex items-center justify-between rounded-lg border border-[#EAE7DF] bg-[#FAF9F6] px-2.5 py-1.5 text-[11px]"
                        >
                          <span className="truncate font-mono">{uf.name}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setUploadedFigures((prev) => prev.filter((x) => x.id !== uf.id))
                            }
                            className="text-rose-600 hover:text-rose-800"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Raw Materials Editors (idea.md + experimental_log.md) */}
            <div className="space-y-4 lg:col-span-8">
              <div className="overflow-hidden rounded-2xl border border-[#E5E2DA] bg-white shadow-xs">
                <div className="flex items-center justify-between border-b border-[#EFECE6] bg-[#FAF9F6] px-4 py-2.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#2B3036]">
                    1. Idée & Méthodologie (<code>idea.md</code>)
                  </span>
                  <div>
                    <input
                      ref={ideaFileRef}
                      type="file"
                      accept=".md,.txt"
                      onChange={(e) => handleUploadText(e, setIdeaMd)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => ideaFileRef.current?.click()}
                      className="flex items-center gap-1 rounded-lg border border-[#DCD8CE] bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-[#EFECE6]"
                    >
                      <Upload className="h-3 w-3 text-[#0F766E]" />
                      Importer .md/.txt
                    </button>
                  </div>
                </div>
                <textarea
                  rows={10}
                  value={ideaMd}
                  onChange={(e) => setIdeaMd(e.target.value)}
                  placeholder="Collez ici votre problème de recherche, hypothèse centrale, méthodologie et contributions attendues..."
                  className="w-full resize-y p-4 font-mono text-xs leading-relaxed text-[#1B1F24] outline-none"
                />
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#E5E2DA] bg-white shadow-xs">
                <div className="flex items-center justify-between border-b border-[#EFECE6] bg-[#FAF9F6] px-4 py-2.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#2B3036]">
                    2. Journal Expérimental & Tableaux Bruts (<code>experimental_log.md</code>)
                  </span>
                  <div>
                    <input
                      ref={logFileRef}
                      type="file"
                      accept=".md,.txt,.csv"
                      onChange={(e) => handleUploadText(e, setExperimentalLogMd)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => logFileRef.current?.click()}
                      className="flex items-center gap-1 rounded-lg border border-[#DCD8CE] bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-[#EFECE6]"
                    >
                      <Upload className="h-3 w-3 text-[#0F766E]" />
                      Importer .md/.csv
                    </button>
                  </div>
                </div>
                <textarea
                  rows={11}
                  value={experimentalLogMd}
                  onChange={(e) => setExperimentalLogMd(e.target.value)}
                  placeholder="Collez ici votre protocole expérimental, tableaux Markdown de résultats, ablations et limites observées..."
                  className="w-full resize-y p-4 font-mono text-xs leading-relaxed text-[#1B1F24] outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: MANUSCRIPT & LATEX ==================== */}
        {activeTab === 'manuscript' && <ManuscriptPreviewPanel result={result} />}

        {/* ==================== TAB 3: LITERATURE & PLOTTING ==================== */}
        {activeTab === 'literature' && (
          <LiteratureAndPlotsPanel
            result={result}
            semanticScholarApiKey={llmConfig.semanticScholarApiKey}
            onAddLiteraturePaper={handleAddLiteraturePaper}
          />
        )}

        {/* ==================== TAB 4: AUTORATERS & PEER REVIEW ==================== */}
        {activeTab === 'autoraters' && <AutoratersPanel result={result} />}

        {/* ==================== TAB 5: PROMPTS & EXECUTION LOGS ==================== */}
        {activeTab === 'prompts' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#E5E2DA] bg-white p-5 shadow-xs">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#14171A]">
                <Clock className="h-4 w-4 text-[#0F766E]" />
                Journal d’Exécution Multi-Agents ({result.modelUsed})
              </h3>
              <div className="space-y-2.5">
                {result.stageLogs.map((st, idx) => (
                  <div
                    key={`${st.stageId}-${idx}`}
                    className="rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between font-bold text-[#14171A]">
                      <span>{st.agentName}</span>
                      <span className="font-mono text-[11px] text-[#0F766E]">{st.durationMs} ms</span>
                    </div>
                    <p className="mt-1 text-[#2B3036]">{st.headline}</p>
                    <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[11px] text-[#5F666E]">
                      {st.details.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              {[
                { key: 'outlinePrompt', label: '1. OutlineAgent System Prompt' },
                { key: 'literaturePrompt', label: '2a. HybridLiteratureAgent Prompt' },
                { key: 'plottingPrompt', label: '2b. PlottingAgent (PaperBanana) Prompt' },
                { key: 'sectionWritingPrompt', label: '3. SectionWritingAgent Prompt' },
                { key: 'refinementPrompt', label: '4. ContentRefinementAgent Prompt' },
                { key: 'agentReviewPrompt', label: '5. AgentReview Peer-Reviewer Prompt' },
              ].map((item) => {
                const promptText =
                  result.agentPrompts[item.key as keyof typeof result.agentPrompts];
                return (
                  <div
                    key={item.key}
                    className="overflow-hidden rounded-2xl border border-[#E5E2DA] bg-white shadow-xs"
                  >
                    <div className="flex items-center justify-between border-b border-[#EFECE6] bg-[#FAF9F6] px-4 py-2">
                      <span className="text-xs font-bold text-[#14171A]">{item.label}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(promptText);
                          } catch {
                            /* fallback */
                          }
                          setCopiedPromptKey(item.key);
                          setTimeout(() => setCopiedPromptKey(null), 1600);
                        }}
                        className="flex items-center gap-1 rounded-lg border border-[#DCD8CE] bg-white px-2 py-1 text-[10px] font-semibold text-[#2B3036] hover:bg-[#EFECE6]"
                      >
                        {copiedPromptKey === item.key ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3 text-[#0F766E]" />
                        )}
                        {copiedPromptKey === item.key ? 'Copié' : 'Copier'}
                      </button>
                    </div>
                    <pre className="max-h-56 overflow-auto p-3.5 font-mono text-[10.5px] leading-relaxed text-[#252A30] whitespace-pre-wrap">
                      {promptText}
                    </pre>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      <LlmSettingsModal
        open={llmModalOpen}
        config={llmConfig}
        onChange={setLlmConfig}
        onClose={() => setLlmModalOpen(false)}
      />
    </div>
  );
}
