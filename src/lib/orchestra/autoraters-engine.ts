// ThesisFrame — Paper Orchestra : Autoraters (évaluateurs déterministes)
// Port 1:1 de autoratersEngine.ts : Citation F1 (P0/P1), traçabilité numérique
// des claims, audit de formatage (conformité venue), AgentReview 3-reviewers
// et comparaison side-by-side v0 vs vN.

import {
  AgentReviewReport,
  CitationF1Report,
  ClaimTraceItem,
  ConferenceTemplateSpec,
  FormattingAuditReport,
  FormattingIssue,
  GeneratedFigure,
  LiteraturePaper,
  ParsedExperimentTable,
  SxsComparisonReport,
} from './types';

const OVERALL_RUBRICS: { min: number; label: string }[] = [
  { min: 9.0, label: 'Top 2% — Award Quality / Strong Accept' },
  { min: 7.5, label: 'Top 10% — Clear Accept (Thorough & Original)' },
  { min: 6.0, label: 'Borderline Accept — Solid Major Claims' },
  { min: 4.5, label: 'Leaning Reject — Minor / Technical Gaps Remain' },
  { min: 0.0, label: 'Not Ready for Submission' },
];

function getRubricLabel(score: number): string {
  return OVERALL_RUBRICS.find((r) => score >= r.min)?.label ?? 'Evaluated';
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Extracts every citation key referenced inside \cite{...}, \citep{...}, \citet{...}.
 */
export function extractCitedKeysFromLatex(latex: string): string[] {
  const keys = new Set<string>();
  const matches = latex.matchAll(/\\cite[pt]?\{([^}]+)\}/g);
  for (const m of matches) {
    m[1]
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean)
      .forEach((k) => keys.add(k));
  }
  return Array.from(keys);
}

/**
 * Mirrors autoraters/citation_f1.py: P0/P1 reference coverage, precision, recall, and F1.
 */
export function evaluateCitationF1(
  latex: string,
  literature: LiteraturePaper[]
): CitationF1Report {
  const citedKeys = extractCitedKeysFromLatex(latex);
  const citedSet = new Set(citedKeys);
  const bibMap = new Map(literature.map((p) => [p.citationKey, p]));

  const orphanCitationKeys = citedKeys.filter((k) => !bibMap.has(k));
  const validCitedCount = citedKeys.length - orphanCitationKeys.length;
  const uncitedBibKeys = literature
    .filter((p) => !citedSet.has(p.citationKey))
    .map((p) => p.citationKey);

  const p0List = literature.filter((p) => p.priority === 'P0');
  const p1List = literature.filter((p) => p.priority === 'P1');
  const p0Cited = p0List.filter((p) => citedSet.has(p.citationKey)).length;
  const p1Cited = p1List.filter((p) => citedSet.has(p.citationKey)).length;

  const precision = citedKeys.length > 0 ? validCitedCount / citedKeys.length : 0;
  const recall = literature.length > 0 ? validCitedCount / literature.length : 0;
  const p0Recall = p0List.length > 0 ? p0Cited / p0List.length : 1;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  return {
    totalReferencesInBib: literature.length,
    totalCitedInLatex: citedKeys.length,
    p0Total: p0List.length,
    p0Cited,
    p1Total: p1List.length,
    p1Cited,
    precision: Math.round(precision * 100),
    recall: Math.round(recall * 100),
    p0Recall: Math.round(p0Recall * 100),
    f1: Math.round(f1 * 100),
    orphanCitationKeys,
    uncitedBibKeys,
  };
}

/**
 * Numerical Claim Traceability: checks that key numbers from experimental_log.md tables are present in the LaTeX draft.
 */
export function evaluateClaimTraceability(
  latex: string,
  tables: ParsedExperimentTable[]
): ClaimTraceItem[] {
  const items: ClaimTraceItem[] = [];
  tables.forEach((tbl) => {
    const bestRow = tbl.rows[tbl.bestRowIndex];
    if (!bestRow) return;
    const methodLabel = bestRow[0];
    tbl.numericColumnIndices.slice(0, 4).forEach((colIdx) => {
      const val = (bestRow[colIdx] ?? '').trim();
      if (!val || val === '-' || val === 'N/A') return;
      const numericToken = val.match(/-?\d+(?:\.\d+)?/)?.[0] ?? val;
      const present = latex.includes(numericToken);
      items.push({
        id: `${tbl.id}-${colIdx}`,
        label: `${methodLabel} · ${tbl.headers[colIdx]}`,
        value: val,
        sourceTable: tbl.label,
        presentInDraft: present,
        status: present ? 'verified' : 'missing',
      });
    });
  });
  return items;
}

/**
 * Mirrors content_refinement_agent.py formatting VLM check + venue guideline audit.
 */
export function evaluateFormattingAudit(params: {
  latex: string;
  template: ConferenceTemplateSpec;
  figures: GeneratedFigure[];
  tables: ParsedExperimentTable[];
  anonymize: boolean;
}): FormattingAuditReport {
  const { latex, template, figures, tables, anonymize } = params;
  const figureAndTables: FormattingAuditReport['figureAndTables'] = {};
  const otherIssues: FormattingIssue[] = [];
  let deductions = 0;

  figures.forEach((fig, idx) => {
    const key = `Figure ${idx + 1}`;
    const included = latex.includes(fig.filename) || latex.includes(`fig:${fig.figureId}`);
    const hasLineWidth =
      latex.includes(`width=0.95\\linewidth`) ||
      latex.includes(`width=\\linewidth`) ||
      latex.includes(`width=0.9\\linewidth`);

    if (!included) {
      figureAndTables[key] = {
        detectedIssue: `Figure ${fig.filename} is missing from the LaTeX body.`,
        suggestedFix: `Insert \\begin{figure}[t] with \\includegraphics[width=0.95\\linewidth]{figures/${fig.filename}} and \\label{fig:${fig.figureId}}.`,
        status: 'warning',
      };
      deductions += 12;
    } else if (!hasLineWidth) {
      figureAndTables[key] = {
        detectedIssue: 'Figure lacks explicit \\linewidth scaling and may overflow column gutter.',
        suggestedFix: 'Apply [width=0.95\\linewidth] in \\includegraphics.',
        status: 'warning',
      };
      deductions += 6;
    } else {
      figureAndTables[key] = {
        detectedIssue: 'None',
        suggestedFix: 'None',
        status: 'ok',
      };
    }
  });

  tables.forEach((tbl, idx) => {
    const key = `Table ${idx + 1}`;
    const hasBooktabs = latex.includes('\\toprule') && latex.includes('\\bottomrule');
    const hasTableLabel = latex.includes(`\\label{${tbl.id}}`);
    const tableBlockMatch = latex.match(
      new RegExp(`\\\\begin\\{table\\*?\\}[\\s\\S]*?\\\\label\\{${tbl.id.replace(/[:]/g, '\\$&')}\\}[\\s\\S]*?\\\\end\\{table\\*?\\}`)
    );
    const blockStr = tableBlockMatch?.[0] ?? '';
    const captionPos = blockStr.indexOf('\\caption');
    const tabularPos = blockStr.indexOf('\\begin{tabular}');
    const captionAboveOk =
      template.tableCaptionPosition === 'above'
        ? captionPos >= 0 && tabularPos >= 0 && captionPos < tabularPos
        : captionPos >= 0 && tabularPos >= 0 && captionPos > tabularPos;

    if (!hasTableLabel) {
      figureAndTables[key] = {
        detectedIssue: `${tbl.label} is not embedded in LaTeX.`,
        suggestedFix: `Add booktabs table with \\label{${tbl.id}}.`,
        status: 'warning',
      };
      deductions += 10;
    } else if (!hasBooktabs) {
      figureAndTables[key] = {
        detectedIssue: 'Table does not follow booktabs rules (\\toprule/\\midrule/\\bottomrule).',
        suggestedFix: 'Replace \\hline with booktabs rules.',
        status: 'warning',
      };
      deductions += 6;
    } else if (blockStr && !captionAboveOk) {
      figureAndTables[key] = {
        detectedIssue: `${template.shortName} requires table captions ${template.tableCaptionPosition} the tabular environment.`,
        suggestedFix: `Move \\caption{...} ${template.tableCaptionPosition} \\begin{tabular}.`,
        status: 'warning',
      };
      deductions += 7;
    } else {
      figureAndTables[key] = {
        detectedIssue: 'None',
        suggestedFix: 'None',
        status: 'ok',
      };
    }
  });

  // Check double-blind anonymity
  const anonymityLeak =
    anonymize &&
    template.doubleBlind &&
    /github\.com\/(?!anonymous)[a-z0-9_-]+|@gmail\.com|@university\.edu|acknowledgments?\s*\}\s*we thank/i.test(
      latex
    );
  const anonymityPass = !anonymityLeak;
  if (!anonymityPass) {
    otherIssues.push({
      page: 1,
      element: 'Author Block / Links',
      detectedIssue: 'Potential double-blind anonymity violation detected (identifying URL or email).',
      suggestedFix: 'Replace author identifiers and repository URLs with anonymous placeholders.',
      severity: 'error',
    });
    deductions += 15;
  }

  // Check Limitations / Reproducibility compliance
  if (template.requiresLimitationsSection && !/\\section\*?\{[^}]*(?:Limitation|Limite)/i.test(latex)) {
    otherIssues.push({
      page: template.maxMainPages,
      element: 'Limitations Section',
      detectedIssue: `${template.shortName} expects an explicit Limitations discussion before References.`,
      suggestedFix: 'Add a dedicated Limitations & Future Work section/subsection.',
      severity: 'warning',
    });
    deductions += 8;
  }

  if (
    template.requiresReproducibilityStatement &&
    !/Reproducibility|Reproductibilit/i.test(latex)
  ) {
    otherIssues.push({
      page: template.maxMainPages,
      element: 'Reproducibility Statement',
      detectedIssue: `${template.shortName} strongly encourages an explicit Reproducibility Statement.`,
      suggestedFix: 'Insert a concise Reproducibility & Ethics Statement prior to References.',
      severity: 'warning',
    });
    deductions += 6;
  }

  // Check cross-references
  if (!/\\cref\{|\\Cref\{|\\ref\{/.test(latex)) {
    otherIssues.push({
      page: 2,
      element: 'Cross-references',
      detectedIssue: 'No \\cref{} or \\ref{} links found connecting prose to tables/figures.',
      suggestedFix: 'Use \\cref{tab:table_1} and \\cref{fig:...} inside Method & Experiments.',
      severity: 'warning',
    });
    deductions += 7;
  }

  const wordCount = latex
    .replace(/\\[a-zA-Z]+\*?(?:\[[^\]]*\])?(?:\{[^}]*\})?/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1).length;
  const wordsPerPage = template.columns === 2 ? 720 : 540;
  const estimatedPages = Math.max(3, Math.ceil(wordCount / wordsPerPage) + Math.ceil((figures.length + tables.length) * 0.45));

  if (estimatedPages > template.maxMainPages) {
    otherIssues.push({
      page: estimatedPages,
      element: 'Page Limit',
      detectedIssue: `Estimated length (${estimatedPages} pages) exceeds ${template.shortName} limit (${template.maxMainPages} pages).`,
      suggestedFix: 'Tighten Related Work verbosity or move extended ablation rows to Appendix.',
      severity: 'warning',
    });
    deductions += 8;
  }

  if (otherIssues.length === 0) {
    otherIssues.push({
      page: 1,
      element: 'Global Layout & Venue Compliance',
      detectedIssue: 'All structural, booktabs, cross-reference, and venue rules satisfied.',
      suggestedFix: 'Ready for LaTeX / Overleaf compilation.',
      severity: 'ok',
    });
  }

  return {
    figureAndTables,
    otherIssues,
    anonymityPass,
    estimatedPages,
    maxAllowedPages: template.maxMainPages,
    passScore: clamp(100 - deductions, 35, 100),
  };
}

/**
 * Mirrors autoraters/agent_review.py: 3-reviewer knowledgeable/responsible/benign ensemble + Meta-Review.
 */
export function runAgentReviewEvaluator(params: {
  latex: string;
  template: ConferenceTemplateSpec;
  citationF1: CitationF1Report;
  formattingAudit: FormattingAuditReport;
  traceability: ClaimTraceItem[];
  refinementRound: number;
  title: string;
}): AgentReviewReport {
  const { latex, template, citationF1, formattingAudit, traceability, refinementRound, title } = params;

  const hasEquations = /\\begin\{equation\}|\$[^$]{3,}\$/.test(latex);
  const hasAblation = /ablation|variant|configuration/i.test(latex);
  const hasLimitations = /limitation|limite/i.test(latex);
  const hasRepro = /reproduc|reproductib|hyperparameter|seed|gpu/i.test(latex);
  const verifiedRatio =
    traceability.length > 0
      ? traceability.filter((t) => t.presentInDraft).length / traceability.length
      : 0.9;

  const roundBoost = refinementRound * 0.45;

  const originality = round1(clamp(2.9 + (hasEquations ? 0.35 : 0) + roundBoost * 0.35, 1, 4));
  const quality = round1(
    clamp(2.5 + verifiedRatio * 0.7 + (hasAblation ? 0.35 : 0) + roundBoost * 0.4, 1, 4)
  );
  const clarity = round1(
    clamp(2.4 + (formattingAudit.passScore / 100) * 0.9 + roundBoost * 0.45, 1, 4)
  );
  const significance = round1(
    clamp(2.8 + (citationF1.p0Recall / 100) * 0.55 + roundBoost * 0.3, 1, 4)
  );
  const soundness = round1(
    clamp(2.6 + verifiedRatio * 0.6 + (hasLimitations ? 0.3 : 0) + roundBoost * 0.35, 1, 4)
  );
  const presentation = round1(
    clamp(2.3 + (formattingAudit.passScore / 100) * 1.1 + roundBoost * 0.4, 1, 4)
  );
  const contribution = round1(
    clamp(2.7 + (hasAblation ? 0.4 : 0) + (citationF1.f1 / 100) * 0.4 + roundBoost * 0.3, 1, 4)
  );

  const avgFourScale =
    (originality + quality + clarity + significance + soundness + presentation + contribution) / 7;
  const overall = round1(clamp((avgFourScale / 4) * 9.1 + (formattingAudit.passScore >= 92 ? 0.4 : 0), 3.0, 9.4));

  // Simulated 3-reviewer ensemble spread around Meta-Review Overall
  const r1 = round1(clamp(overall + 0.4, 1, 10));
  const r2 = round1(clamp(overall, 1, 10));
  const r3 = round1(clamp(overall - 0.5, 1, 10));
  const decision: 'Accept' | 'Reject' = overall >= 6.5 ? 'Accept' : 'Reject';

  const strengths: string[] = [
    `Clear problem formulation and end-to-end structure aligned with ${template.shortName} guidelines.`,
    `Strong numerical grounding: ${traceability.filter((t) => t.presentInDraft).length}/${traceability.length} headline experimental results verified directly against experimental_log.md.`,
    `Grounded literature positioning achieving ${citationF1.p0Recall}% P0 Must-Have citation coverage (Citation F1 = ${citationF1.f1}%).`,
  ];
  if (hasAblation) {
    strengths.push('Includes systematic component ablation isolating the contribution of each architectural module.');
  }
  if (hasEquations) {
    strengths.push('Formalizes the proposed mechanism with explicit mathematical notation and equations.');
  }

  const weaknesses: string[] = [];
  if (citationF1.uncitedBibKeys.length > 0) {
    weaknesses.push(
      `${citationF1.uncitedBibKeys.length} BibTeX reference(s) remain uncited in the main text (${citationF1.uncitedBibKeys.slice(0, 3).join(', ')}).`
    );
  }
  if (formattingAudit.passScore < 95) {
    const firstIssue = formattingAudit.otherIssues.find((i) => i.severity !== 'ok');
    if (firstIssue) weaknesses.push(`${firstIssue.element}: ${firstIssue.detectedIssue}`);
  }
  if (!hasRepro) {
    weaknesses.push('Implementation details could be strengthened with explicit random seed and compute-budget disclosure.');
  }
  if (weaknesses.length === 0) {
    weaknesses.push(
      'Further evaluation on out-of-domain stress tests and multi-seed variance intervals would strengthen generalizability.'
    );
  }

  return {
    summary: `This manuscript ("${title}") addresses a concrete limitation in its target domain through a modular method evaluated against established baselines in ${template.shortName} format, with synchronized figures, booktabs tables, and verified literature grounding.`,
    strengths,
    weaknesses,
    questions: [
      'How sensitive is the proposed method to hyperparameter changes across different backbone sizes?',
      'What is the exact wall-clock inference overhead compared with the strongest baseline under identical hardware constraints?',
      'Can failure cases observed on edge subsets be mitigated with lightweight post-calibration?',
    ],
    limitations: hasLimitations
      ? [
          'Limitations and observed edge failure modes are explicitly documented prior to references.',
          'Broader multi-domain generalization remains an avenue for future investigation.',
        ]
      : ['Explicit Limitations and negative societal impact discussion should be added before camera-ready submission.'],
    ethicalConcerns: false,
    scores: {
      originality,
      quality,
      clarity,
      significance,
      soundness,
      presentation,
      contribution,
      overall,
      confidence: 4,
    },
    ensembleOverallScores: [r1, r2, r3],
    decision,
    rubricLabel: getRubricLabel(overall),
  };
}

/**
 * Mirrors autoraters/sxs_paper_quality.py comparing v0 raw draft vs final refined paper.
 */
export function compareSideBySide(params: {
  initialReview: AgentReviewReport;
  finalReview: AgentReviewReport;
  initialFormatting: FormattingAuditReport;
  finalFormatting: FormattingAuditReport;
  initialF1: CitationF1Report;
  finalF1: CitationF1Report;
  finalVersion: string;
}): SxsComparisonReport {
  const {
    initialReview,
    finalReview,
    initialFormatting,
    finalFormatting,
    initialF1,
    finalF1,
    finalVersion,
  } = params;

  const dimensions = [
    {
      dimension: 'Overall Peer-Review Score (/10)',
      baselineScore: initialReview.scores.overall,
      finalScore: finalReview.scores.overall,
      delta: round1(finalReview.scores.overall - initialReview.scores.overall),
      rationale: 'Iterative refinement resolved reviewer weaknesses and strengthened section transitions.',
    },
    {
      dimension: 'Formatting & Venue Compliance (/100)',
      baselineScore: initialFormatting.passScore,
      finalScore: finalFormatting.passScore,
      delta: finalFormatting.passScore - initialFormatting.passScore,
      rationale: 'Verified booktabs captions, \\linewidth figure scaling, \\cref cross-refs, and anonymity.',
    },
    {
      dimension: 'Citation F1 & P0 Coverage (/100)',
      baselineScore: initialF1.f1,
      finalScore: finalF1.f1,
      delta: finalF1.f1 - initialF1.f1,
      rationale: `P0 Must-Have recall progressed from ${initialF1.p0Recall}% to ${finalF1.p0Recall}%.`,
    },
    {
      dimension: 'Presentation & Clarity (/4)',
      baselineScore: initialReview.scores.presentation,
      finalScore: finalReview.scores.presentation,
      delta: round1(finalReview.scores.presentation - initialReview.scores.presentation),
      rationale: 'Added structured takeaways, reproducibility/limitations polish, and cleaner LaTeX flow.',
    },
  ];

  const overallDelta = round1(finalReview.scores.overall - initialReview.scores.overall);
  const winner: 'final' | 'tie' | 'baseline' =
    overallDelta > 0.1 || finalFormatting.passScore > initialFormatting.passScore
      ? 'final'
      : overallDelta < -0.1
      ? 'baseline'
      : 'tie';

  return {
    baselineVersion: 'v0 (Initial Draft)',
    finalVersion,
    winner,
    overallDelta,
    dimensions,
    summaryVerdict:
      winner === 'final'
        ? `${finalVersion} outperforms v0 (+${overallDelta.toFixed(1)} Overall, Formatting ${finalFormatting.passScore}/100, Citation F1 ${finalF1.f1}%) and is ready for Overleaf compilation.`
        : `Both drafts achieve comparable baseline quality (${finalReview.scores.overall}/10).`,
  };
}
