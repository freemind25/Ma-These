import React from 'react';
import {
  Award,
  CheckCircle2,
  AlertTriangle,
  GitCompareArrows,
  ShieldCheck,
  FileSearch,
  TrendingUp,
} from 'lucide-react';
import { OrchestraRunResult } from '../types/orchestra';

interface AutoratersPanelProps {
  result: OrchestraRunResult;
}

export const AutoratersPanel: React.FC<AutoratersPanelProps> = ({ result }) => {
  const { finalReview, formattingAudit, citationF1, claimTraceability, refinementHistory, sxsComparison } =
    result;

  const fourPointAxes: { label: string; score: number }[] = [
    { label: 'Originality', score: finalReview.scores.originality },
    { label: 'Quality', score: finalReview.scores.quality },
    { label: 'Clarity', score: finalReview.scores.clarity },
    { label: 'Significance', score: finalReview.scores.significance },
    { label: 'Soundness', score: finalReview.scores.soundness },
    { label: 'Presentation', score: finalReview.scores.presentation },
    { label: 'Contribution', score: finalReview.scores.contribution },
  ];

  const verifiedClaims = claimTraceability.filter((c) => c.presentInDraft).length;

  return (
    <div className="space-y-5">
      {/* Row 1: AgentReview Meta-Review Card + SxS Comparison */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* AgentReview Ensemble */}
        <div className="rounded-2xl border border-[#E5E2DA] bg-white p-5 shadow-xs lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-teal-900">
                <Award className="h-3 w-3" /> AgentReview · 3-Reviewer Ensemble
              </span>
              <h3 className="mt-1 text-base font-bold text-[#14171A]">
                Évaluation Simulée par les Pairs ({result.template.shortName})
              </h3>
              <p className="mt-0.5 text-xs text-[#646B73]">{finalReview.rubricLabel}</p>
            </div>

            <div className="flex items-center gap-2">
              <div className="rounded-xl border border-[#E2DFD7] bg-[#FAF9F6] px-3 py-1.5 text-center">
                <div className="font-mono text-lg font-extrabold text-[#0F766E]">
                  {finalReview.scores.overall}/10
                </div>
                <div className="font-mono text-[9px] uppercase text-[#6E757E]">
                  Ensemble : {finalReview.ensembleOverallScores.join(' · ')}
                </div>
              </div>
              <span
                className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
                  finalReview.decision === 'Accept'
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-rose-100 text-rose-900'
                }`}
              >
                {finalReview.decision.toUpperCase()}
              </span>
            </div>
          </div>

          {/* 7 Criteria Bars (/4) */}
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {fourPointAxes.map((ax) => (
              <div key={ax.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#2B3036]">{ax.label}</span>
                  <span className="font-mono font-bold text-[#0F766E]">{ax.score.toFixed(1)} / 4</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFECE6]">
                  <div
                    className="h-full rounded-full bg-[#0F766E]"
                    style={{ width: `${(ax.score / 4) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 grid gap-3 border-t border-[#EFECE6] pt-4 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3">
              <div className="mb-1.5 font-bold uppercase tracking-wider text-emerald-900 text-[10px]">
                Points forts (Strengths)
              </div>
              <ul className="space-y-1 text-[11px] leading-relaxed text-emerald-950 list-disc pl-4">
                {finalReview.strengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3">
              <div className="mb-1.5 font-bold uppercase tracking-wider text-amber-900 text-[10px]">
                Points à surveiller (Weaknesses & Questions)
              </div>
              <ul className="space-y-1 text-[11px] leading-relaxed text-amber-950 list-disc pl-4">
                {finalReview.weaknesses.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
                {finalReview.questions.slice(0, 2).map((q, i) => (
                  <li key={`q-${i}`} className="italic">
                    Q: {q}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* SxS Quality Comparator + Refinement Trajectory */}
        <div className="flex flex-col justify-between space-y-4 rounded-2xl border border-[#E5E2DA] bg-white p-5 shadow-xs lg:col-span-5">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#14171A]">
              <GitCompareArrows className="h-4 w-4 text-[#0F766E]" />
              Autorater SxS (v0 Initial vs {sxsComparison.finalVersion})
            </h3>
            <p className="mt-1 rounded-xl border border-teal-200 bg-teal-50/50 p-2.5 text-xs text-teal-950">
              {sxsComparison.summaryVerdict}
            </p>

            <div className="mt-3 space-y-2">
              {sxsComparison.dimensions.map((d) => (
                <div
                  key={d.dimension}
                  className="rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between font-semibold">
                    <span className="text-[#14171A]">{d.dimension}</span>
                    <span className="font-mono text-[#0F766E]">
                      {d.baselineScore} → {d.finalScore}{' '}
                      <span className="text-emerald-700">
                        ({d.delta >= 0 ? `+${d.delta}` : d.delta})
                      </span>
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10.5px] text-[#646B73]">{d.rationale}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-[#EFECE6] pt-3">
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5F666E]">
              <TrendingUp className="h-3.5 w-3.5 text-[#0F766E]" />
              Historique ContentRefinementAgent
            </div>
            <div className="space-y-1.5">
              {refinementHistory.map((it) => (
                <div
                  key={it.version}
                  className="rounded-lg border border-[#EAE7DF] bg-white px-3 py-2 text-[11px]"
                >
                  <div className="flex items-center justify-between font-mono font-bold">
                    <span className="text-[#14171A]">{it.version} · {it.label}</span>
                    <span className="text-[#0F766E]">{it.overallScore}/10</span>
                  </div>
                  <p className="mt-0.5 text-[#525860]">{it.changesApplied.join(' ')}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Formatting & Venue Audit + Numerical Claim Traceability */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Formatting Audit */}
        <div className="rounded-2xl border border-[#E5E2DA] bg-white p-5 shadow-xs lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#14171A]">
              <ShieldCheck className="h-4 w-4 text-[#0F766E]" />
              Audit Formatage & Règles {result.template.shortName}
            </h3>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-900">
              {formattingAudit.passScore}/100
            </span>
          </div>

          <div className="mb-3 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-2.5">
              <div className="font-mono font-bold text-[#14171A]">
                {formattingAudit.estimatedPages} / {formattingAudit.maxAllowedPages}
              </div>
              <div className="text-[10px] text-[#646B73]">Pages estimées</div>
            </div>
            <div className="rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-2.5">
              <div className="font-mono font-bold text-[#0F766E]">
                {formattingAudit.anonymityPass ? 'CONFORME' : 'ALERTE'}
              </div>
              <div className="text-[10px] text-[#646B73]">Double-aveugle</div>
            </div>
            <div className="rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-2.5">
              <div className="font-mono font-bold text-[#0F766E]">
                {citationF1.f1}% (P0: {citationF1.p0Recall}%)
              </div>
              <div className="text-[10px] text-[#646B73]">Citation F1</div>
            </div>
          </div>

          <div className="space-y-2">
            {Object.entries(formattingAudit.figureAndTables).map(([el, info]) => (
              <div
                key={el}
                className="flex items-center justify-between rounded-xl border border-[#EFECE6] bg-[#FAF9F6]/60 px-3 py-2 text-xs"
              >
                <span className="font-semibold text-[#14171A]">{el}</span>
                {info.status === 'ok' ? (
                  <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Conforme ({result.template.shortName})
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-[11px] text-amber-800">
                    <AlertTriangle className="h-3.5 w-3.5" /> {info.detectedIssue}
                  </span>
                )}
              </div>
            ))}
            {formattingAudit.otherIssues.map((iss, idx) => (
              <div
                key={idx}
                className={`rounded-xl border px-3 py-2 text-xs ${
                  iss.severity === 'ok'
                    ? 'border-emerald-200 bg-emerald-50/40 text-emerald-900'
                    : 'border-amber-200 bg-amber-50/50 text-amber-950'
                }`}
              >
                <strong>{iss.element} :</strong> {iss.detectedIssue}
              </div>
            ))}
          </div>
        </div>

        {/* Numerical Claim Traceability */}
        <div className="rounded-2xl border border-[#E5E2DA] bg-white p-5 shadow-xs lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#14171A]">
              <FileSearch className="h-4 w-4 text-[#0F766E]" />
              Traçabilité Numérique (Claims ↔ experimental_log.md)
            </h3>
            <span className="rounded-full bg-teal-50 px-2.5 py-0.5 font-mono text-xs font-bold text-teal-900">
              {verifiedClaims}/{claimTraceability.length} vérifiés
            </span>
          </div>
          <p className="mb-3 text-xs text-[#646B73]">
            Contrôle anti-omission inspiré des audits PaperOrchestra : chaque métrique phare issue
            de vos tableaux bruts est vérifiée dans le code LaTeX généré.
          </p>

          <div className="max-h-[320px] space-y-1.5 overflow-y-auto">
            {claimTraceability.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl border border-[#EFECE6] bg-[#FAF9F6]/60 px-3 py-2 text-xs"
              >
                <div>
                  <div className="font-semibold text-[#14171A]">{item.label}</div>
                  <div className="font-mono text-[10px] text-[#646B73]">
                    {item.sourceTable} · Valeur mesurée : <strong>{item.value}</strong>
                  </div>
                </div>
                {item.presentInDraft ? (
                  <span className="flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    <CheckCircle2 className="h-3 w-3" /> Vérifié dans .tex
                  </span>
                ) : (
                  <span className="flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                    <AlertTriangle className="h-3 w-3" /> Absent
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
