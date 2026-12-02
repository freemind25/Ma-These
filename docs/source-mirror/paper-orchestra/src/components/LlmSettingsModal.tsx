import React, { useState } from 'react';
import { X, Cpu, CheckCircle2, AlertCircle, Loader2, KeyRound } from 'lucide-react';
import { LlmConfig, LlmProvider, PROVIDER_PRESETS } from '../types/llm';

interface LlmSettingsModalProps {
  open: boolean;
  config: LlmConfig;
  onChange: (next: LlmConfig) => void;
  onClose: () => void;
}

export const LlmSettingsModal: React.FC<LlmSettingsModalProps> = ({
  open,
  config,
  onChange,
  onClose,
}) => {
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);

  if (!open) return null;

  const preset = PROVIDER_PRESETS[config.provider];

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/llm-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ llmConfig: config }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setTestResult({ ok: true, msg: `Connexion OK (${data.model}) : ${data.reply}` });
    } catch (err) {
      setTestResult({
        ok: false,
        msg: err instanceof Error ? err.message : 'Échec du test de connexion.',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#E2DFD7] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#EFECE6] bg-[#FAF9F6] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[#0F766E]" />
            <h3 className="text-sm font-bold text-[#14171A]">
              Configuration API LLM (BYOK) & Semantic Scholar
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#6E757E] hover:bg-[#EFECE6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          <div>
            <label className="mb-1.5 block font-semibold text-[#2B3036]">Fournisseur LLM</label>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {(Object.keys(PROVIDER_PRESETS) as LlmProvider[]).map((prov) => (
                <button
                  key={prov}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...config,
                      provider: prov,
                      model: PROVIDER_PRESETS[prov].defaultModel,
                      baseUrl: PROVIDER_PRESETS[prov].defaultBaseUrl ?? '',
                    })
                  }
                  className={`rounded-xl border px-2.5 py-2 text-left transition ${
                    config.provider === prov
                      ? 'border-[#0F766E] bg-teal-50 font-semibold text-teal-950'
                      : 'border-[#E2DFD7] bg-[#FAF9F6] text-[#4B525A] hover:bg-white'
                  }`}
                >
                  {prov.toUpperCase()}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-[#646B73]">{preset.helpText}</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-[#2B3036]">Modèle</label>
              <input
                type="text"
                list="po-model-options"
                value={config.model}
                onChange={(e) => onChange({ ...config, model: e.target.value })}
                className="w-full rounded-lg border border-[#DCD8CE] bg-white px-3 py-2 font-mono text-xs outline-none focus:border-[#0F766E]"
              />
              <datalist id="po-model-options">
                {preset.models.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#2B3036]">
                Température ({config.temperature})
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={config.temperature}
                onChange={(e) => onChange({ ...config, temperature: Number(e.target.value) })}
                className="mt-2 w-full accent-[#0F766E]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 font-semibold text-[#2B3036]">
              <KeyRound className="h-3.5 w-3.5 text-[#0F766E]" />
              Clé API ({preset.label})
            </label>
            <input
              type="password"
              value={config.apiKey}
              onChange={(e) => onChange({ ...config, apiKey: e.target.value })}
              placeholder={preset.placeholderKey}
              className="w-full rounded-lg border border-[#DCD8CE] bg-white px-3 py-2 font-mono text-xs outline-none focus:border-[#0F766E]"
            />
          </div>

          {(config.provider === 'ollama' || config.provider === 'openrouter') && (
            <div>
              <label className="mb-1 block font-semibold text-[#2B3036]">Base URL</label>
              <input
                type="text"
                value={config.baseUrl ?? ''}
                onChange={(e) => onChange({ ...config, baseUrl: e.target.value })}
                placeholder={preset.defaultBaseUrl}
                className="w-full rounded-lg border border-[#DCD8CE] bg-white px-3 py-2 font-mono text-xs outline-none focus:border-[#0F766E]"
              />
            </div>
          )}

          <div className="border-t border-[#EFECE6] pt-3">
            <label className="mb-1 block font-semibold text-[#2B3036]">
              Clé Semantic Scholar API (optionnelle — arXiv fonctionne sans clé)
            </label>
            <input
              type="password"
              value={config.semanticScholarApiKey ?? ''}
              onChange={(e) =>
                onChange({ ...config, semanticScholarApiKey: e.target.value })
              }
              placeholder="Laisser vide pour le quota public Semantic Scholar + arXiv"
              className="w-full rounded-lg border border-[#DCD8CE] bg-white px-3 py-2 font-mono text-xs outline-none focus:border-[#0F766E]"
            />
          </div>

          {testResult && (
            <div
              className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
                testResult.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              )}
              <span>{testResult.msg}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#EFECE6] bg-[#FAF9F6] px-5 py-3">
          <button
            type="button"
            disabled={testing}
            onClick={() => void handleTest()}
            className="flex items-center gap-1.5 rounded-xl border border-[#DCD8CE] bg-white px-3.5 py-2 text-xs font-semibold text-[#14171A] hover:bg-[#EFECE6] disabled:opacity-50"
          >
            {testing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Tester la connexion
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0D625B]"
          >
            Enregistrer & fermer
          </button>
        </div>
      </div>
    </div>
  );
};
