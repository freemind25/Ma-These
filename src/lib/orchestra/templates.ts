// ThesisFrame — Paper Orchestra : gabarits de conférences
// (port 1:1 de docs/source-mirror/paper-orchestra/src/data/conferenceTemplates.ts).

import { ConferenceTemplateId, ConferenceTemplateSpec } from './types';

export const CONFERENCE_TEMPLATES: Record<ConferenceTemplateId, ConferenceTemplateSpec> = {
  cvpr2025: {
    id: 'cvpr2025',
    name: 'CVPR 2025 (IEEE/CVF)',
    shortName: 'CVPR 2025',
    columns: 2,
    maxMainPages: 8,
    citationCommand: '\\cite',
    narrativeCitationCommand: '\\cite',
    tableCaptionPosition: 'below',
    doubleBlind: true,
    requiresLimitationsSection: true,
    requiresReproducibilityStatement: false,
    documentClass: '\\documentclass[10pt,twocolumn,letterpaper]{article}',
    bibliographyStyle: 'ieeenat_fullname',
    guidelinesMd: `# CVPR 2025 Paper Writing Guidelines
- **Format**: Two-column format (10pt Times), strict 8-page limit excluding references.
- **Anonymity**: Double-blind review. No identifying names, affiliations, or non-anonymous URLs.
- **Cross-references**: Use \`\\cref{...}\` / \`\\Cref{...}\` for figures, tables, sections, and equations.
- **Tables**: Use \`booktabs\` (\`\\toprule\`, \`\\midrule\`, \`\\bottomrule\`); captions placed **below** tables and figures.
- **Visuals**: Colorblind-safe palettes; figures sized with \`width=\\linewidth\` or \`width=0.95\\linewidth\`.`,
    preambleLatex: `\\documentclass[10pt,twocolumn,letterpaper]{article}
\\usepackage[review]{cvpr}
\\usepackage{times}
\\usepackage{epsfig}
\\usepackage{graphicx}
\\usepackage{amsmath}
\\usepackage{amssymb}
\\usepackage{booktabs}
\\usepackage{multirow}
\\usepackage[pagebackref,breaklinks,colorlinks]{hyperref}
\\usepackage[capitalize]{cleveref}`,
  },
  iclr2025: {
    id: 'iclr2025',
    name: 'ICLR 2025 (Conference)',
    shortName: 'ICLR 2025',
    columns: 1,
    maxMainPages: 10,
    citationCommand: '\\citep',
    narrativeCitationCommand: '\\citet',
    tableCaptionPosition: 'above',
    doubleBlind: true,
    requiresLimitationsSection: true,
    requiresReproducibilityStatement: true,
    documentClass: '\\documentclass{article}',
    bibliographyStyle: 'iclr2025_conference',
    guidelinesMd: `# ICLR 2025 Paper Writing Guidelines
- **Format**: Single-column (5.5 in × 9 in), 10pt Times, strict 10-page main text limit.
- **Anonymity**: Double-blind; use anonymous author block ("Anonymous Authors").
- **Citations**: \`natbib\` style — use \`\\citep{key}\` for parenthetical and \`\\citet{key}\` for narrative citations.
- **Captions**: Table captions MUST appear **above** tables; figure captions **below** figures.
- **Optional Statements**: Include explicit Ethics Statement & Reproducibility Statement before References.`,
    preambleLatex: `\\documentclass{article}
\\usepackage{iclr2025_conference,times}
\\usepackage{hyperref}
\\usepackage{url}
\\usepackage{graphicx}
\\usepackage{booktabs}
\\usepackage{amsmath,amssymb}
\\usepackage[capitalize]{cleveref}`,
  },
  neurips2025: {
    id: 'neurips2025',
    name: 'NeurIPS 2025',
    shortName: 'NeurIPS 2025',
    columns: 1,
    maxMainPages: 9,
    citationCommand: '\\citep',
    narrativeCitationCommand: '\\citet',
    tableCaptionPosition: 'above',
    doubleBlind: true,
    requiresLimitationsSection: true,
    requiresReproducibilityStatement: true,
    documentClass: '\\documentclass{article}',
    bibliographyStyle: 'plainnat',
    guidelinesMd: `# NeurIPS 2025 Paper Writing Guidelines
- **Format**: Single-column \`neurips_2025.sty\`, 9-page main text limit excluding references and checklist.
- **Anonymity**: Double-blind submission; remove all self-identifying references.
- **Mandatory Sections**: Explicit Broader Impact & Limitations discussion plus Reproducibility details.
- **Tables**: \`booktabs\` formatting with captions **above** tables.`,
    preambleLatex: `\\documentclass{article}
\\usepackage{neurips_2025}
\\usepackage[utf8]{inputenc}
\\usepackage[T1]{fontenc}
\\usepackage{hyperref}
\\usepackage{url}
\\usepackage{booktabs}
\\usepackage{amsfonts,amsmath}
\\usepackage{graphicx}
\\usepackage{microtype}
\\usepackage[capitalize]{cleveref}`,
  },
  ieee_tpami: {
    id: 'ieee_tpami',
    name: 'IEEE Transactions (TPAMI / TKDE)',
    shortName: 'IEEE Trans.',
    columns: 2,
    maxMainPages: 14,
    citationCommand: '\\cite',
    narrativeCitationCommand: '\\cite',
    tableCaptionPosition: 'above',
    doubleBlind: false,
    requiresLimitationsSection: true,
    requiresReproducibilityStatement: false,
    documentClass: '\\documentclass[journal]{IEEEtran}',
    bibliographyStyle: 'IEEEtran',
    guidelinesMd: `# IEEE Transactions Guidelines
- **Format**: Two-column \`IEEEtran\` journal style, numbered numeric citations \`\\cite{...}\`.
- **Tables**: Roman numeral numbering, uppercase/title-case caption **above** table.
- **Keywords**: Include \`\\begin{IEEEkeywords}...\\end{IEEEkeywords}\` immediately after abstract.`,
    preambleLatex: `\\documentclass[journal]{IEEEtran}
\\usepackage{amsmath,amssymb,amsfonts}
\\usepackage{graphicx}
\\usepackage{booktabs}
\\usepackage{cite}
\\usepackage{hyperref}
\\usepackage[capitalize]{cleveref}`,
  },
  acl2025: {
    id: 'acl2025',
    name: 'ACL / EMNLP 2025',
    shortName: 'ACL 2025',
    columns: 2,
    maxMainPages: 8,
    citationCommand: '\\citep',
    narrativeCitationCommand: '\\citet',
    tableCaptionPosition: 'below',
    doubleBlind: true,
    requiresLimitationsSection: true,
    requiresReproducibilityStatement: true,
    documentClass: '\\documentclass[11pt]{article}',
    bibliographyStyle: 'acl_natbib',
    guidelinesMd: `# ACL / EMNLP 2025 Guidelines
- **Format**: Two-column 11pt, 8-page limit for long papers.
- **Mandatory Limitations**: Unnumbered \`\\section*{Limitations}\` required before References.
- **Ethics**: Dedicated Ethics Statement encouraged for NLP / LLM / clinical applications.
- **Citations**: \`natbib\` parenthetical \`\\citep{...}\` and textual \`\\citet{...}\`.`,
    preambleLatex: `\\documentclass[11pt]{article}
\\usepackage[review]{acl}
\\usepackage{times}
\\usepackage{latexsym}
\\usepackage{graphicx}
\\usepackage{booktabs}
\\usepackage{amsmath,amssymb}
\\usepackage[capitalize]{cleveref}`,
  },
};

export const CONFERENCE_TEMPLATE_LIST: ConferenceTemplateSpec[] = Object.values(CONFERENCE_TEMPLATES);
