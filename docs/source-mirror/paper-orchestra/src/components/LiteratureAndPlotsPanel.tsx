import React, { useState } from 'react';
import {
  BookOpen,
  Search,
  ExternalLink,
  BarChart3,
  Code2,
  Download,
  CheckCircle2,
  Loader2,
  PlusCircle,
} from 'lucide-react';
import { LiteraturePaper, OrchestraRunResult } from '../types/orchestra';

interface LiteratureAndPlotsPanelProps {
  result: OrchestraRunResult;
  semanticScholarApiKey?: string;
  onAddLiteraturePaper: (paper: LiteraturePaper) => void;
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const LiteratureAndPlotsPanel: React.FC<LiteratureAndPlotsPanelProps> = ({
  result,
  semanticScholarApiKey,
  onAddLiteraturePaper,
}) => {
  const [liveQuery, setLiveQuery] = useState(result.outline.shortTitle);
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<LiteraturePaper[]>([]);
  const [searchInfo, setSearchInfo] = useState<string | null>(null);
  const [openCodeId, setOpenCodeId] = useState<string | null>(null);

  const handleLiveSearch = async () => {
    if (!liveQuery.trim()) return;
    setSearching(true);
    setSearchInfo(null);
    try {
      const res = await fetch('/api/orchestra/search-literature', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: liveQuery,
          cutoffDate: result.config.researchCutoff,
          limit: 5,
          semanticScholarApiKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setSearchResults(data.papers ?? []);
      setSearchInfo(
        data.papers?.length
          ? `${data.papers.length} articles récupérés via ${data.sourceUsed} (≤ ${result.config.researchCutoff}).`
          : 'Aucun article trouvé pour cette requête avant la date limite.'
      );
    } catch (err) {
      setSearchInfo(
        err instanceof Error
          ? err.message
          : 'La recherche live nécessite le serveur local (npm run dev).'
      );
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* HybridLiteratureAgent Section */}
      <div className="rounded-2xl border border-[#E5E2DA] bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#14171A]">
              <BookOpen className="h-4 w-4 text-[#0F766E]" />
              HybridLiteratureAgent — Références P0 / P1 & Recherche Semantic Scholar / arXiv
            </h3>
            <p className="mt-0.5 text-xs text-[#646B73]">
              Date limite respectée : <strong>{result.config.researchCutoff}</strong> · Citation F1 :{' '}
              <strong className="text-[#0F766E]">{result.citationF1.f1}%</strong> · Couverture P0
              Must-Have : <strong>{result.citationF1.p0Recall}%</strong> ({result.citationF1.p0Cited}/
              {result.citationF1.p0Total})
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={liveQuery}
              onChange={(e) => setLiveQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void handleLiveSearch()}
              placeholder="Rechercher Semantic Scholar / arXiv..."
              className="w-64 rounded-lg border border-[#DCD8CE] bg-[#FAF9F6] px-3 py-1.5 text-xs outline-none focus:border-[#0F766E] focus:bg-white"
            />
            <button
              type="button"
              disabled={searching}
              onClick={() => void handleLiveSearch()}
              className="flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0D625B] disabled:opacity-50"
            >
              {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
              Chercher Live
            </button>
          </div>
        </div>

        {searchInfo && (
          <p className="mt-2.5 rounded-lg bg-teal-50/70 px-3 py-1.5 text-[11px] font-medium text-teal-900">
            {searchInfo}
          </p>
        )}

        {searchResults.length > 0 && (
          <div className="mt-3 space-y-2 rounded-xl border border-teal-200 bg-teal-50/30 p-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-teal-900">
              Résultats en direct (cliquez pour ajouter à references.bib)
            </div>
            {searchResults.map((p) => {
              const alreadyIn = result.literature.some((x) => x.citationKey === p.citationKey);
              return (
                <div
                  key={p.citationKey}
                  className="flex items-start justify-between gap-3 rounded-lg border border-[#E2DFD7] bg-white p-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#14171A]">{p.title}</div>
                    <div className="text-[11px] text-[#646B73]">
                      {p.authors.join(', ')} ({p.year}) · {p.venue} ·{' '}
                      <code className="font-mono text-[#0F766E]">@{p.citationKey}</code>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={alreadyIn}
                    onClick={() => onAddLiteraturePaper(p)}
                    className="flex shrink-0 items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-900 hover:bg-[#0F766E] hover:text-white disabled:opacity-40"
                  >
                    <PlusCircle className="h-3 w-3" />
                    {alreadyIn ? 'Déjà cité' : 'Ajouter'}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Active Citation Table */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5E2DA] bg-[#FAF9F6] text-[10px] uppercase tracking-wider text-[#5F666E]">
                <th className="px-3 py-2">Priorité</th>
                <th className="px-3 py-2">Clé BibTeX</th>
                <th className="px-3 py-2">Article & Auteurs</th>
                <th className="px-3 py-2">Venue / Année</th>
                <th className="px-3 py-2">Source</th>
                <th className="px-3 py-2 text-right">Lien</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6]">
              {result.literature.map((paper) => (
                <tr key={paper.citationKey} className="align-top hover:bg-[#FAF9F6]/60">
                  <td className="px-3 py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                        paper.priority === 'P0'
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-[#EFECE6] text-[#4B525A]'
                      }`}
                    >
                      {paper.priority}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] font-semibold text-[#0F766E]">
                    @{paper.citationKey}
                  </td>
                  <td className="max-w-md px-3 py-2.5">
                    <div className="font-semibold text-[#14171A]">{paper.title}</div>
                    <div className="mt-0.5 text-[11px] text-[#646B73]">
                      {paper.authors.join(', ')}
                    </div>
                    <div className="mt-0.5 text-[10px] italic text-[#7A8189]">{paper.reason}</div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-[11px] text-[#3C4249]">
                    {paper.venue} ({paper.year})
                    {paper.citationCount > 0 && (
                      <div className="font-mono text-[10px] text-[#7A8189]">
                        {paper.citationCount.toLocaleString()} citations
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="rounded bg-[#FAF9F6] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#525860] ring-1 ring-[#E2DFD7]">
                      {paper.source}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {paper.url && (
                      <a
                        href={paper.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-[#DCD8CE] bg-white px-2 py-1 text-[10px] font-semibold text-[#2B3036] hover:bg-[#EFECE6]"
                      >
                        Ouvrir <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* PlottingAgent (PaperBanana) Section */}
      <div className="rounded-2xl border border-[#E5E2DA] bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#14171A]">
              <BarChart3 className="h-4 w-4 text-[#0F766E]" />
              PlottingAgent (Workflow PaperBanana + Boucle Critique Visuelle)
            </h3>
            <p className="mt-0.5 text-xs text-[#646B73]">
              Figures vectorielles SVG générées directement depuis <code>idea.md</code> et les
              tableaux numériques de <code>experimental_log.md</code>, accompagnées de leurs scripts
              Python <code>matplotlib</code> 300 DPI.
            </p>
          </div>
          <span className="rounded-full bg-teal-50 px-3 py-1 font-mono text-[11px] font-semibold text-teal-900">
            {result.figures.length} figure(s) · {result.config.plottingMaxCriticRounds} tours critiques
          </span>
        </div>

        {result.figures.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#DCD8CE] p-6 text-center text-xs text-[#6E757E]">
            PlottingAgent était désactivé pour cette exécution. Activez-le dans l’onglet Matériaux
            pour générer les diagrammes et graphiques automatiquement.
          </p>
        ) : (
          <div className="space-y-5">
            {result.figures.map((fig, idx) => (
              <div
                key={fig.figureId}
                className="overflow-hidden rounded-2xl border border-[#E2DFD7] bg-[#FAF9F6]/60"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE7DF] bg-white px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-teal-100 px-2 py-0.5 font-mono text-[10px] font-bold text-teal-900">
                      Figure {idx + 1} · {fig.taskName.toUpperCase()}
                    </span>
                    <span className="text-xs font-bold text-[#14171A]">{fig.title}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenCodeId((cur) => (cur === fig.figureId ? null : fig.figureId))
                      }
                      className="flex items-center gap-1 rounded-lg border border-[#DCD8CE] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#2B3036] hover:bg-[#EFECE6]"
                    >
                      <Code2 className="h-3 w-3 text-[#0F766E]" />
                      {openCodeId === fig.figureId ? 'Masquer Python' : 'Code matplotlib (.py)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadFile(fig.filename, fig.svgContent, 'image/svg+xml')}
                      className="flex items-center gap-1 rounded-lg border border-[#DCD8CE] bg-white px-2.5 py-1 text-[11px] font-medium text-[#2B3036] hover:bg-[#EFECE6]"
                    >
                      <Download className="h-3 w-3 text-[#0F766E]" />
                      .svg
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadFile(
                          fig.filename.replace(/\.svg$/, '.py'),
                          fig.pythonCode,
                          'text/x-python'
                        )
                      }
                      className="flex items-center gap-1 rounded-lg border border-[#DCD8CE] bg-white px-2.5 py-1 text-[11px] font-medium text-[#2B3036] hover:bg-[#EFECE6]"
                    >
                      .py
                    </button>
                  </div>
                </div>

                <div className="grid gap-4 p-4 lg:grid-cols-12">
                  <div className="rounded-xl border border-[#EAE7DF] bg-white p-3 lg:col-span-8">
                    <div dangerouslySetInnerHTML={{ __html: fig.svgContent }} />
                    <p className="mt-2.5 text-center font-latex text-xs text-[#3C4249]">
                      <strong>Caption:</strong> {fig.caption}
                    </p>
                  </div>

                  {/* Critic Loop History */}
                  <div className="space-y-2 lg:col-span-4">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#5F666E]">
                      Journal de la boucle Critique Visuelle
                    </div>
                    {fig.criticHistory.map((cr) => (
                      <div
                        key={cr.round}
                        className={`rounded-xl border p-2.5 text-[11px] ${
                          cr.status === 'approved'
                            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                            : 'border-[#E2DFD7] bg-white text-[#2B3036]'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between font-mono text-[10px] font-bold">
                          <span>Round {cr.round}</span>
                          {cr.status === 'approved' ? (
                            <span className="flex items-center gap-1 text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" /> Validé
                            </span>
                          ) : (
                            <span className="text-amber-700">Révisé</span>
                          )}
                        </div>
                        <p className="leading-relaxed">{cr.suggestions}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {openCodeId === fig.figureId && (
                  <pre className="border-t border-[#E2DFD7] bg-[#14171A] p-4 font-mono text-[11px] leading-relaxed text-[#E7ECEF] overflow-x-auto">
                    {fig.pythonCode}
                  </pre>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
