// ThesisFrame — Paper Orchestra : types du moteur multi-agents de
// rédaction de manuscrits (port 1:1 de docs/source-mirror/paper-orchestra/src/types/orchestra.ts).

export type ConferenceTemplateId =
  | 'cvpr2025'
  | 'iclr2025'
  | 'neurips2025'
  | 'ieee_tpami'
  | 'acl2025';

export interface ConferenceTemplateSpec {
  id: ConferenceTemplateId;
  name: string;
  shortName: string;
  columns: 1 | 2;
  maxMainPages: number;
  citationCommand: '\\cite' | '\\citep';
  narrativeCitationCommand: '\\cite' | '\\citet';
  tableCaptionPosition: 'above' | 'below';
  doubleBlind: boolean;
  requiresLimitationsSection: boolean;
  requiresReproducibilityStatement: boolean;
  documentClass: string;
  bibliographyStyle: string;
  guidelinesMd: string;
  preambleLatex: string;
}

export interface UploadedFigure {
  id: string;
  name: string;
  caption: string;
  dataUrl: string;
}

export interface OrchestraConfig {
  templateId: ConferenceTemplateId;
  researchCutoff: string; // YYYY-MM
  usePlotting: boolean;
  plottingMaxCriticRounds: number;
  maxRefinements: number;
  language: 'en' | 'fr';
  anonymize: boolean;
  liveLiteratureSearch: boolean;
  authorLine: string;
}

export interface OutlineSubsectionPlan {
  subsectionTitle: string;
  methodologyCluster: string;
  limitationSearchQueries: string[];
  assignedCitations: string[];
}

export interface OutlineSectionPlan {
  id: string;
  heading: string;
  targetWords: number;
  keyPoints: string[];
  evidenceNeeded: string[];
  assignedCitations: string[];
  assignedFigures: string[];
  assignedTables: string[];
}

export interface PlottingPlanItem {
  figureId: string;
  title: string;
  plotType: 'plot' | 'diagram';
  dataSource: string;
  objective: string;
  aspectRatio: string;
  tableIndex?: number;
}

export interface PaperOutline {
  title: string;
  shortTitle: string;
  researchCutoff: string;
  abstractStrategy: {
    context: string;
    gap: string;
    method: string;
    headlineResult: string;
  };
  introRelatedWorkPlan: {
    introductionStrategy: {
      hookHypothesis: string;
      problemGapHypothesis: string;
      contributions: string[];
      searchDirections: string[];
    };
    relatedWorkStrategy: {
      subsections: OutlineSubsectionPlan[];
    };
  };
  sections: OutlineSectionPlan[];
  tablesPlan: { tableId: string; caption: string; sourceSection: string }[];
  plottingPlan: PlottingPlanItem[];
}

export interface LiteraturePaper {
  citationKey: string;
  title: string;
  authors: string[];
  venue: string;
  year: number;
  abstract: string;
  citationCount: number;
  foundInSection: string;
  reason: string;
  priority: 'P0' | 'P1';
  source: 'semantic_scholar' | 'arxiv' | 'curated';
  url?: string;
  paperId?: string;
}

export interface CriticRoundLog {
  round: number;
  suggestions: string;
  revisedDescription: string;
  status: 'revised' | 'approved';
}

export interface GeneratedFigure {
  figureId: string;
  filename: string;
  title: string;
  taskName: 'plot' | 'diagram';
  aspectRatio: string;
  description: string;
  caption: string;
  svgContent: string;
  pythonCode: string;
  criticHistory: CriticRoundLog[];
}

export interface ParsedExperimentTable {
  id: string;
  label: string;
  caption: string;
  headers: string[];
  rows: string[][];
  numericColumnIndices: number[];
  bestRowIndex: number;
}

export interface ClaimTraceItem {
  id: string;
  label: string;
  value: string;
  sourceTable: string;
  presentInDraft: boolean;
  status: 'verified' | 'missing';
}

export interface AgentReviewScores {
  originality: number; // 1-4
  quality: number; // 1-4
  clarity: number; // 1-4
  significance: number; // 1-4
  soundness: number; // 1-4
  presentation: number; // 1-4
  contribution: number; // 1-4
  overall: number; // 1-10
  confidence: number; // 1-5
}

export interface AgentReviewReport {
  summary: string;
  strengths: string[];
  weaknesses: string[];
  questions: string[];
  limitations: string[];
  ethicalConcerns: boolean;
  scores: AgentReviewScores;
  ensembleOverallScores: number[];
  decision: 'Accept' | 'Reject';
  rubricLabel: string;
}

export interface FormattingIssue {
  element: string;
  page: number;
  detectedIssue: string;
  suggestedFix: string;
  severity: 'ok' | 'warning' | 'error';
}

export interface FormattingAuditReport {
  figureAndTables: Record<string, { detectedIssue: string; suggestedFix: string; status: 'ok' | 'fixed' | 'warning' }>;
  otherIssues: FormattingIssue[];
  anonymityPass: boolean;
  estimatedPages: number;
  maxAllowedPages: number;
  passScore: number;
}

export interface CitationF1Report {
  totalReferencesInBib: number;
  totalCitedInLatex: number;
  p0Total: number;
  p0Cited: number;
  p1Total: number;
  p1Cited: number;
  precision: number;
  recall: number;
  p0Recall: number;
  f1: number;
  orphanCitationKeys: string[];
  uncitedBibKeys: string[];
}

export interface RefinementIteration {
  version: string;
  label: string;
  overallScore: number;
  formattingPassScore: number;
  citationF1: number;
  changesApplied: string[];
  latexSnapshot: string;
  review: AgentReviewReport;
}

export interface SxsComparisonReport {
  baselineVersion: string;
  finalVersion: string;
  winner: 'final' | 'tie' | 'baseline';
  overallDelta: number;
  dimensions: {
    dimension: string;
    baselineScore: number;
    finalScore: number;
    delta: number;
    rationale: string;
  }[];
  summaryVerdict: string;
}

export interface DraftSectionContent {
  id: string;
  heading: string;
  markdownPreview: string;
  latexCode: string;
  citationsUsed: string[];
}

export interface StageLogEntry {
  stageId: 'outline' | 'literature' | 'plotting' | 'writing' | 'refinement';
  agentName: string;
  status: 'completed' | 'skipped' | 'warning';
  durationMs: number;
  headline: string;
  details: string[];
}

export interface OrchestraRunResult {
  runId: string;
  createdAt: string;
  engineUsed: 'local' | 'llm';
  modelUsed: string;
  config: OrchestraConfig;
  template: ConferenceTemplateSpec;
  outline: PaperOutline;
  literature: LiteraturePaper[];
  bibtex: string;
  tables: ParsedExperimentTable[];
  figures: GeneratedFigure[];
  sections: DraftSectionContent[];
  abstractText: string;
  initialLatex: string;
  finalLatex: string;
  claimTraceability: ClaimTraceItem[];
  initialReview: AgentReviewReport;
  finalReview: AgentReviewReport;
  formattingAudit: FormattingAuditReport;
  citationF1: CitationF1Report;
  refinementHistory: RefinementIteration[];
  sxsComparison: SxsComparisonReport;
  stageLogs: StageLogEntry[];
  agentPrompts: {
    outlinePrompt: string;
    literaturePrompt: string;
    plottingPrompt: string;
    sectionWritingPrompt: string;
    refinementPrompt: string;
    agentReviewPrompt: string;
  };
}

export interface OrchestraSampleKit {
  id: string;
  label: string;
  venue: ConferenceTemplateId;
  language: 'en' | 'fr';
  badge: string;
  ideaMd: string;
  experimentalLogMd: string;
}
