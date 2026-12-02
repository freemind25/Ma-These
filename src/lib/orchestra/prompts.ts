// ThesisFrame — Paper Orchestra : prompts des agents
// Port 1:1 de agentPrompts.ts (buildAllAgentPrompts).

import {
  ConferenceTemplateSpec,
  OrchestraConfig,
  PaperOutline,
  LiteraturePaper,
} from './types';

export function buildAllAgentPrompts(params: {
  ideaMd: string;
  experimentalLogMd: string;
  template: ConferenceTemplateSpec;
  config: OrchestraConfig;
  outline?: PaperOutline;
  literature?: LiteraturePaper[];
}) {
  const { ideaMd, experimentalLogMd, template, config, outline, literature } = params;

  const outlinePrompt = `You are the OutlineAgent of PaperOrchestra (Google Research).
Research Cutoff Date: ${config.researchCutoff}
Target Conference: ${template.name} (${template.columns}-column, max ${template.maxMainPages} pages, ${
    template.doubleBlind ? 'double-blind' : 'single-blind'
  })

TASK:
Given raw pre-writing materials ('idea.md' and 'experimental_log.md') and the target conference guidelines, produce a structured JSON outline containing:
1. "title" and "abstract_strategy" (context, gap, method, headline quantitative result)
2. "intro_related_work_plan" (hook_hypothesis, problem_gap_hypothesis, search_directions, and related_work subsections with limitation_search_queries strictly respecting cutoff <= ${config.researchCutoff})
3. "sections" (ordered IMRaD/conference sections with target word budgets and evidence slots)
4. "tables_plan" (all quantitative tables from experimental_log.md)
5. "plotting_plan" (conceptual architecture diagrams + data plots with figure_id, plot_type, data_source, objective, aspect_ratio)

--- CONFERENCE GUIDELINES ---
${template.guidelinesMd}

--- IDEA.MD ---
${ideaMd.slice(0, 1800)}

--- EXPERIMENTAL_LOG.MD ---
${experimentalLogMd.slice(0, 1800)}`;

  const literaturePrompt = `You are the HybridLiteratureAgent of PaperOrchestra.
Research Cutoff Date: ${config.researchCutoff}
Target Citation Syntax: ${template.citationCommand}{key} / ${template.narrativeCitationCommand}{key}

TASK:
1. Execute literature discovery tasks derived from outline.json (Introduction macro-tasks + Related Work micro-tasks).
2. Filter strictly to publications published on or before ${config.researchCutoff}.
3. Enrich candidates via Semantic Scholar / arXiv metadata and classify every citation as:
   - P0 (Must-Have): baselines directly compared in experiments, datasets utilized, core methods extended.
   - P1 (Good-To-Have): broader background and contextual related work.
4. Generate references.bib, citation_map.json, inject verified citation keys into outline_v1.json, and draft Introduction & Related Work.

SEARCH DIRECTIONS:
${
  outline
    ? outline.introRelatedWorkPlan.introductionStrategy.searchDirections
        .map((d, i) => `${i + 1}. ${d}`)
        .join('\n')
    : '(Derived from OutlineAgent)'
}`;

  const plottingPrompt = `You are the PlottingAgent of PaperOrchestra (PaperBanana iterative workflow).
Max Visual Critic Rounds: ${config.plottingMaxCriticRounds}

TASK:
For each item in outline.plotting_plan:
1. Retrieve visual layout guidelines & colorblind-safe academic palette (Okabe-Ito / CVPR compliant).
2. Plan figure content faithfully from experimental_log.md / idea.md (zero fabricated numbers).
3. Style typography, axis labels, legends, and annotations for ${template.columns}-column print legibility.
4. Generate clean vector SVG + reproducible Python matplotlib script.
5. Execute up to ${config.plottingMaxCriticRounds} Critic Rounds inspecting label clipping, value alignment, contrast, and caption precision until "No changes needed."`;

  const sectionWritingPrompt = `You are the SectionWritingAgent of PaperOrchestra.
Target Template: ${template.name} (${template.documentClass})
Table Captions: ${template.tableCaptionPosition.toUpperCase()} table | Double-Blind: ${
    config.anonymize ? 'YES (strict anonymization)' : 'NO'
  }

TASK:
1. Complete all manuscript sections following outline_v1.json and conference guidelines.
2. Construct booktabs LaTeX tables directly from experimental_log.md without omitting or altering any reported number.
3. Insert figures using \\includegraphics[width=0.95\\linewidth]{figures/...} and reference every figure/table with \\cref{...}.
4. Cite ONLY verified keys from citation_map.json (${literature?.length ?? 0} verified papers available).
5. Include explicit Limitations${
    template.requiresReproducibilityStatement ? ', Ethics Statement, and Reproducibility Statement' : ''
  }.`;

  const refinementPrompt = `You are the ContentRefinementAgent of PaperOrchestra (max_reflections=${config.maxRefinements}).

TASK:
Iteratively refine the compiled LaTeX manuscript based on:
1. AgentReview 3-reviewer ensemble peer review (Originality, Quality, Clarity, Significance, Soundness, Presentation, Contribution, Overall / 10).
2. Formatting & Layout VLM Audit (figure/table margin overflow, caption positioning, double-blind anonymity, page budget <= ${template.maxMainPages} pages).
3. Citation F1 (P0/P1) coverage and Numerical Claim Traceability against experimental_log.md.
Preserve all verified empirical results while addressing every actionable weakness and formatting violation.`;

  const agentReviewPrompt = `You are an expert PhD academic peer reviewer (AgentReview: Knowledgeable, Responsible, Benign persona).
Evaluate the manuscript strictly using PaperOrchestra's official rubric:
- 10: Top 2% award quality; 8: Top 10% clear accept; 6: Borderline/moderate; 5: Leaning reject; 3: Marginal; 1: Not ready.
Return JSON with: Summary, Strengths, Weaknesses, Originality (1-4), Quality (1-4), Clarity (1-4), Significance (1-4), Questions, Limitations, Ethical Concerns (bool), Soundness (1-4), Presentation (1-4), Contribution (1-4), Overall (1-10), Confidence (1-5), Decision (Accept | Reject).`;

  return {
    outlinePrompt,
    literaturePrompt,
    plottingPrompt,
    sectionWritingPrompt,
    refinementPrompt,
    agentReviewPrompt,
  };
}
