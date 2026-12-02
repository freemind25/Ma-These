// ThesisFrame — Paper Orchestra : configuration par défaut du pipeline.

import type { OrchestraConfig } from "./types";

export const DEFAULT_ORCHESTRA_CONFIG: OrchestraConfig = {
  templateId: "cvpr2025",
  researchCutoff: "2026-11",
  usePlotting: true,
  plottingMaxCriticRounds: 3,
  maxRefinements: 2,
  language: "fr",
  anonymize: true,
  liveLiteratureSearch: false,
  authorLine: "Anonymous Authors",
};
