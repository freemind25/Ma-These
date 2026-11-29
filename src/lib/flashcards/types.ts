// ═══════════════════════════════════════════════════════════════
// Flashcards Scholarcy — Types
// Port clean-room du moteur scholarcy (source externe fournie par
// le propriétaire, 2026-11-29) — cf. specs/flashcards-scholarcy/spec.md
// ═══════════════════════════════════════════════════════════════

export type EnhanceReadingStyle =
  | 'one_liner'
  | 'bulleted'
  | 'school'
  | 'general'
  | 'undergrad'
  | 'researcher';

export type HighlightCategory =
  | 'contribution'
  | 'finding'
  | 'method'
  | 'limitation'
  | 'comparison';

export interface SpotlightItem {
  id: string;
  category: HighlightCategory;
  sentence: string;
  section: string;
  start: number;
  end: number;
  score: number;
  cueMatched: string;
}

export interface KeyConceptItem {
  term: string;
  frequency: number;
  definition: string;
  wikipediaUrl: string;
  isAcronym: boolean;
}

export type ComparativeRelation = 'confirms' | 'contrasts' | 'extends' | 'replicates';

export interface ComparativeClaim {
  id: string;
  relation: ComparativeRelation;
  sentence: string;
  citedContext: string[];
  section: string;
}

export interface ExtractedReference {
  id: string;
  raw: string;
  citationKey: string;
  authors: string;
  year: string;
  title: string;
  doi?: string;
  arxivId?: string;
  scholarUrl: string;
  openAccessUrl?: string;
}

export interface ExtractedTableOrFigure {
  id: string;
  kind: 'table' | 'figure';
  label: string;
  caption: string;
  headers?: string[];
  rows?: string[][];
}

export interface ResearchQualitySignal {
  label: string;
  present: boolean;
  score: number; // 0-100
  detail: string;
}

export interface StructuredSectionSummary {
  sectionTitle: string;
  canonicalType:
    | 'abstract'
    | 'introduction'
    | 'related_work'
    | 'methods'
    | 'results'
    | 'discussion'
    | 'limitations'
    | 'conclusion'
    | 'other';
  summary: string;
  keySentences: string[];
  wordCount: number;
}

export interface ScholarcyAnalyzeOptions {
  readingStyle: EnhanceReadingStyle;
  highlightCount: number; // 3 à 10
  focusTopics: string[]; // jusqu'à 5 mots-clés ("Specific topics")
  thirdPerson: boolean;
  extractTablesAndFigures: boolean;
}

export interface ScholarcyFlashcard {
  id: string;
  createdAt: string;
  title: string;
  authors: string;
  year: string;
  language: 'fr' | 'en';
  sourceText: string;
  wordCount: number;
  estimatedReadingMinutes: number;
  timeSavedPct: number;
  readingStyle: EnhanceReadingStyle;
  focusTopics: string[];

  // Cœur de la flashcard Scholarcy
  synopsis: string;
  enhancedSummary: string;
  literatureReviewSnippet: string;
  highlights: string[];
  keyConcepts: KeyConceptItem[];
  sections: StructuredSectionSummary[];

  // Analyse : Robo-Highlighter / Spotlight / Analyse comparative / Qualité
  spotlight: SpotlightItem[];
  comparativeClaims: ComparativeClaim[];
  qualityScore: number;
  qualitySignals: ResearchQualitySignal[];
  sampleSizeDetected: string;
  metricsDetected: string[];
  limitationsSummary: string;
  methodsSummary: string;
  findingsSummary: string;

  // Organisation : références, tableaux & figures, notes utilisateur
  references: ExtractedReference[];
  inTextCitations: string[];
  tablesAndFigures: ExtractedTableOrFigure[];
  notes: string;
  folder: string;
  engineUsed: 'local' | 'llm';
}
