import React, { useState } from 'react';
import {
  FileCode2,
  Eye,
  BookMarked,
  Copy,
  Check,
  Download,
  Package,
  FileText,
} from 'lucide-react';
import {
  exportManuscriptMarkdown,
  generateManuscriptDocxBlob,
  generateOverleafZipBlob,
} from '../engine/orchestraExport';
import { OrchestraRunResult } from '../types/orchestra';

interface ManuscriptPreviewPanelProps {
  result: OrchestraRunResult;
}

function downloadArtifact(filename: string, data: Blob | string, mime?: string) {
  const blob =
    data instanceof Blob ? data : new Blob([data], { type: mime || 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const ManuscriptPreviewPanel: React.FC<ManuscriptPreviewPanelProps> = ({ result }) => {
  const [viewMode, setViewMode] = useState<'rendered' | 'latex' | 'bibtex' | 'outline'>('rendered');
  const [selectedVersion, setSelectedVersion] = useState<string>(
    result.refinementHistory[result.refinementHistory.length - 1]?.version ?? 'v2'
  );
  const [copied, setCopied] = useState(false);

  const activeIter =
    result.refinementHistory.find((it) => it.version === selectedVersion) ??
    result.refinementHistory[result.refinementHistory.length - 1];
  const displayedLatex = activeIter?.latexSnapshot ?? result.finalLatex;

  const slug = result.outline.shortTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-4">
      {/* Top Export & Mode Ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E2DA] bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E2DFD7] bg-[#FAF9F6] p-1">
          {[
            { id: 'rendered', icon: Eye, label: `Aperçu ${result.template.shortName} (${result.template.columns} col.)` },
            { id: 'latex', icon: FileCode2, label: 'Code LaTeX (main.tex)' },
            { id: 'bibtex', icon: BookMarked, label: `BibTeX (${result.literature.length})` },
            { id: 'outline', icon: FileText, label: 'outline.json' },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id as typeof viewMode)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === tab.id
                    ? 'bg-[#0F766E] text-white'
                    : 'text-[#525860] hover:text-[#14171A]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={async () => {
              const zipBlob = await generateOverleafZipBlob(result);
              downloadArtifact(`overleaf-${slug}-${result.template.id}.zip`, zipBlob);
            }}
            className="flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0D625B]"
          >
            <Package className="h-3.5 w-3.5" />
            Bundle Overleaf (.zip)
          </button>
          <button
            type="button"
            onClick={async () => {
              const docxBlob = await generateManuscriptDocxBlob(result);
              downloadArtifact(`manuscript-${slug}.docx`, docxBlob);
            }}
            className="flex items-center gap-1 rounded-xl border border-[#DCD8CE] bg-white px-3 py-2 text-xs font-semibold text-[#14171A] hover:bg-[#F3F1EC]"
          >
            <FileText className="h-3.5 w-3.5 text-indigo-600" />
            Word (.docx)
          </button>
          <button
            type="button"
            onClick={() => downloadArtifact(`main-${slug}.tex`, displayedLatex)}
            className="flex items-center gap-1 rounded-xl border border-[#DCD8CE] bg-white px-2.5 py-2 text-xs font-medium text-[#2B3036] hover:bg-[#F3F1EC]"
          >
            <Download className="h-3.5 w-3.5 text-[#0F766E]" />
            .tex
          </button>
          <button
            type="button"
            onClick={() => downloadArtifact(`references-${slug}.bib`, result.bibtex)}
            className="flex items-center gap-1 rounded-xl border border-[#DCD8CE] bg-white px-2.5 py-2 text-xs font-medium text-[#2B3036] hover:bg-[#F3F1EC]"
          >
            <Download className="h-3.5 w-3.5 text-[#0F766E]" />
            .bib
          </button>
          <button
            type="button"
            onClick={() =>
              downloadArtifact(`manuscript-${slug}.md`, exportManuscriptMarkdown(result), 'text/markdown')
            }
            className="flex items-center gap-1 rounded-xl border border-[#DCD8CE] bg-white px-2.5 py-2 text-xs font-medium text-[#2B3036] hover:bg-[#F3F1EC]"
          >
            .md
          </button>
        </div>
      </div>

      {/* Rendered Publication Sheet View */}
      {viewMode === 'rendered' && (
        <div className="mx-auto max-w-5xl rounded-2xl border border-[#DFDBD2] bg-white p-8 shadow-sm sm:p-12">
          {/* Conference Paper Header */}
          <div className="border-b border-[#E5E2DA] pb-6 text-center">
            <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-[#FAF9F6] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#5F666E] ring-1 ring-[#E2DFD7]">
              <span>{result.template.name}</span>
              <span>·</span>
              <span>{result.formattingAudit.estimatedPages} / {result.template.maxMainPages} pages est.</span>
              <span>·</span>
              <span className="text-[#0F766E]">AgentReview {result.finalReview.scores.overall}/10</span>
            </div>
            <h1 className="font-latex text-2xl font-bold leading-snug text-[#111418] sm:text-3xl">
              {result.outline.title}
            </h1>
            <p className="mt-2 font-latex text-sm italic text-[#525860]">
              {result.config.anonymize && result.template.doubleBlind
                ? 'Anonymous Authors — Paper under double-blind review'
                : result.config.authorLine}
            </p>
          </div>

          {/* Abstract Box */}
          <div className="mx-auto my-6 max-w-3xl rounded-xl border border-[#EFECE6] bg-[#FAF9F6]/70 p-5 font-latex">
            <h2 className="mb-1.5 text-center text-xs font-bold uppercase tracking-widest text-[#2B3036]">
              Abstract
            </h2>
            <p className="text-justify text-[13.5px] leading-relaxed text-[#1F2429]">
              {result.abstractText}
            </p>
          </div>

          {/* Body Columns (mirrors 2-column CVPR/IEEE/ACL vs 1-column ICLR/NeurIPS) */}
          <div
            className={`font-latex text-[13.5px] leading-relaxed text-[#1B1F24] ${
              result.template.columns === 2 ? 'lg:columns-2 lg:gap-8' : 'mx-auto max-w-3xl'
            }`}
          >
            {result.sections.map((sec) => (
              <section key={sec.id} className="mb-6 break-inside-avoid-column">
                <h3 className="mb-2 border-b border-[#EFECE6] pb-1 text-base font-bold text-[#111418]">
                  {sec.heading}
                </h3>
                <div className="space-y-2.5 text-justify">
                  {sec.markdownPreview
                    .split(/\n{2,}/)
                    .filter(Boolean)
                    .map((para, pIdx) => (
                      <p key={pIdx}>{para.replace(/\*\*/g, '')}</p>
                    ))}
                </div>
                {sec.citationsUsed.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1 font-sans">
                    {sec.citationsUsed.map((ck) => (
                      <span
                        key={ck}
                        className="rounded bg-teal-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-teal-900"
                      >
                        [{ck}]
                      </span>
                    ))}
                  </div>
                )}
              </section>
            ))}
          </div>

          {/* Booktabs Tables */}
          {result.tables.length > 0 && (
            <div className="mt-8 space-y-6 border-t border-[#EFECE6] pt-6">
              {result.tables.map((tbl) => (
                <div key={tbl.id} className="overflow-x-auto">
                  {result.template.tableCaptionPosition === 'above' && (
                    <p className="mb-2 text-center font-latex text-xs font-semibold text-[#2B3036]">
                      {tbl.label}: {tbl.caption}
                    </p>
                  )}
                  <table className="w-full border-y-2 border-[#14171A] text-left font-latex text-xs">
                    <thead>
                      <tr className="border-b border-[#14171A] bg-[#FAF9F6]">
                        {tbl.headers.map((h, i) => (
                          <th key={i} className="px-3 py-2 font-bold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ECE9E1]">
                      {tbl.rows.map((r, rIdx) => (
                        <tr
                          key={rIdx}
                          className={
                            rIdx === tbl.bestRowIndex
                              ? 'border-t border-[#14171A] bg-teal-50/40 font-bold'
                              : ''
                          }
                        >
                          {r.map((cell, cIdx) => (
                            <td key={cIdx} className="px-3 py-1.5">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {result.template.tableCaptionPosition === 'below' && (
                    <p className="mt-2 text-center font-latex text-xs font-semibold text-[#2B3036]">
                      {tbl.label}: {tbl.caption}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Embedded Generated SVG Figures */}
          {result.figures.length > 0 && (
            <div className="mt-8 grid gap-6 border-t border-[#EFECE6] pt-6 lg:grid-cols-2">
              {result.figures.map((fig, idx) => (
                <figure
                  key={fig.figureId}
                  className="rounded-xl border border-[#EAE7DF] bg-[#FAF9F6]/50 p-3"
                >
                  <div
                    className="overflow-hidden rounded-lg bg-white p-1"
                    dangerouslySetInnerHTML={{ __html: fig.svgContent }}
                  />
                  <figcaption className="mt-2 text-center font-latex text-xs text-[#3C4249]">
                    <strong>Figure {idx + 1}:</strong> {fig.caption}
                  </figcaption>
                </figure>
              ))}
            </div>
          )}

          {/* Formatted References */}
          <div className="mt-8 border-t border-[#EFECE6] pt-6 font-latex">
            <h3 className="mb-3 text-base font-bold text-[#111418]">References</h3>
            <ol className="space-y-1.5 pl-5 text-xs leading-relaxed text-[#252A30] list-decimal">
              {result.literature.map((ref) => (
                <li key={ref.citationKey}>
                  {ref.authors.join(', ')} ({ref.year}). <em>{ref.title}</em>. {ref.venue}.{' '}
                  <span className="font-mono text-[10px] text-[#0F766E]">@{ref.citationKey}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {/* Raw LaTeX Code Inspector with Version Switcher */}
      {viewMode === 'latex' && (
        <div className="overflow-hidden rounded-2xl border border-[#E5E2DA] bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE6] bg-[#FAF9F6] px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-[#2B3036]">Version :</span>
              {result.refinementHistory.map((it) => (
                <button
                  key={it.version}
                  type="button"
                  onClick={() => setSelectedVersion(it.version)}
                  className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                    selectedVersion === it.version
                      ? 'bg-[#14171A] text-white'
                      : 'border border-[#DCD8CE] bg-white text-[#4B525A] hover:bg-[#EFECE6]'
                  }`}
                >
                  {it.version} ({it.overallScore}/10)
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void handleCopy(displayedLatex)}
              className="flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0D625B]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'LaTeX copié !' : 'Copier main.tex'}
            </button>
          </div>
          <pre className="max-h-[620px] overflow-auto bg-[#14171A] p-5 font-mono text-[11.5px] leading-relaxed text-[#E7ECEF]">
            {displayedLatex}
          </pre>
        </div>
      )}

      {/* BibTeX View */}
      {viewMode === 'bibtex' && (
        <div className="overflow-hidden rounded-2xl border border-[#E5E2DA] bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-[#EFECE6] bg-[#FAF9F6] px-4 py-2.5">
            <span className="text-xs font-semibold text-[#2B3036]">
              references.bib — {result.literature.length} entrées BibTeX vérifiées
            </span>
            <button
              type="button"
              onClick={() => void handleCopy(result.bibtex)}
              className="flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0D625B]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'BibTeX copié !' : 'Copier references.bib'}
            </button>
          </div>
          <pre className="max-h-[580px] overflow-auto bg-[#FAF9F6] p-5 font-mono text-xs leading-relaxed text-[#1B1F24]">
            {result.bibtex}
          </pre>
        </div>
      )}

      {/* Outline JSON View */}
      {viewMode === 'outline' && (
        <div className="overflow-hidden rounded-2xl border border-[#E5E2DA] bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-[#EFECE6] bg-[#FAF9F6] px-4 py-2.5">
            <span className="text-xs font-semibold text-[#2B3036]">
              outline.json (OutlineAgent → HybridLiteratureAgent outline_v1.json)
            </span>
            <button
              type="button"
              onClick={() => void handleCopy(JSON.stringify(result.outline, null, 2))}
              className="flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0D625B]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              Copier JSON
            </button>
          </div>
          <pre className="max-h-[580px] overflow-auto bg-[#FAF9F6] p-5 font-mono text-[11px] leading-relaxed text-[#1B1F24]">
            {JSON.stringify(result.outline, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};
