// ThesisFrame — Paper Orchestra : OutlineAgent (STAGE 1)
// Port de runOutlineAgentLocal + helpers (haut de orchestraPipeline.ts source).

import {
  OrchestraConfig,
  PaperOutline,
  ParsedExperimentTable,
} from './types';

export function escapeLatexText(str: string): string {
  return str
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/&/g, '\\&')
    .replace(/%/g, '\\%')
    .replace(/#/g, '\\#')
    .replace(/_/g, '\\_')
    .replace(/\^/g, '\\textasciicircum{}');
}

export function preserveMathEscape(str: string): string {
  // Split around $...$ inline math so equations stay untouched while plain text gets safely escaped
  const parts = str.split(/(\$[^$]+\$)/g);
  return parts
    .map((part) => {
      if (part.startsWith('$') && part.endsWith('$')) return part;
      return part
        .replace(/&/g, '\\&')
        .replace(/%/g, '\\%')
        .replace(/#/g, '\\#')
        .replace(/_/g, '\\_')
        .replace(/↓/g, '$\\downarrow$')
        .replace(/↑/g, '$\\uparrow$')
        .replace(/\*\*([^*]+)\*\*/g, '\\textbf{$1}');
    })
    .join('');
}

export function extractTitle(ideaMd: string): string {
  const h1 = ideaMd.match(/^#\s+(.+)$/m);
  if (h1) return h1[1].trim();
  const firstLine = ideaMd
    .split(/\r?\n/)
    .map((l) => l.replace(/^#+\s*/, '').trim())
    .find((l) => l.length > 8);
  return firstLine || 'Automated Multi-Agent Research Manuscript';
}

export function extractSectionBlock(md: string, regex: RegExp): string {
  const lines = md.split(/\r?\n/);
  let capturing = false;
  const buf: string[] = [];
  for (const line of lines) {
    if (/^##\s+/.test(line)) {
      if (capturing) break;
      if (regex.test(line)) {
        capturing = true;
        continue;
      }
    } else if (capturing) {
      buf.push(line);
    }
  }
  return buf.join('\n').trim();
}

export function extractBulletPoints(block: string, maxItems = 4): string[] {
  const items = block
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => /^[-*•]|\d+\.\s/.test(l))
    .map((l) =>
      l
        .replace(/^[-*•]\s*/, '')
        .replace(/^\d+\.\s*/, '')
        .trim()
    )
    .filter((l) => l.length > 10);
  if (items.length > 0) return items.slice(0, maxItems);
  return block
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 25)
    .slice(0, maxItems);
}

export function extractModuleNames(methodBlock: string): string[] {
  const boldTitles = [...methodBlock.matchAll(/\*\*([^*:]{4,48})[:*]?\*\*/g)]
    .map((m) => m[1].replace(/^\d+\.\s*/, '').replace(/[:.]$/, '').trim())
    .filter((s) => s.length >= 4 && !/^our|^we /i.test(s));
  if (boldTitles.length >= 2) return Array.from(new Set(boldTitles)).slice(0, 4);
  const bullets = extractBulletPoints(methodBlock, 4).map((b) =>
    b.split(/[:.—–-]/)[0].replace(/\*\*/g, '').trim().slice(0, 36)
  );
  return bullets.filter(Boolean).slice(0, 4);
}

/**
 * STAGE 1 — OutlineAgent (mirrors methods/agents/outline_agent.py)
 */
export function runOutlineAgentLocal(params: {
  ideaMd: string;
  experimentalLogMd: string;
  tables: ParsedExperimentTable[];
  config: OrchestraConfig;
}): PaperOutline {
  // experimentalLogMd est réservé (signature 1:1 du source) mais non
  // exploité par l'OutlineAgent local — conservé pour compatibilité.
  const { ideaMd, tables, config } = params;
  const isFr = config.language === 'fr';
  const title = extractTitle(ideaMd);
  const shortTitle = title.split(':')[0].trim().slice(0, 34);

  const problemBlock = extractSectionBlock(ideaMd, /problem|probl[eé]matique|motivation/i);
  const hypothesisBlock = extractSectionBlock(ideaMd, /hypothes/i);
  const methodBlock = extractSectionBlock(ideaMd, /method|m[eé]thodologie|approach/i);
  const contribBlock = extractSectionBlock(ideaMd, /contribution/i);

  const contributions = extractBulletPoints(contribBlock, 3);
  const methodModules = extractModuleNames(methodBlock);

  const mainTable = tables[0];
  let headlineResult = isFr
    ? 'Des gains significatifs sur les principaux benchmarks par rapport aux méthodes de référence.'
    : 'Consistent state-of-the-art improvements over strong baselines across primary evaluation splits.';
  if (mainTable && mainTable.numericColumnIndices.length > 0) {
    const bestRow = mainTable.rows[mainTable.bestRowIndex];
    const col1 = mainTable.numericColumnIndices[0];
    const col2 = mainTable.numericColumnIndices[1];
    headlineResult = isFr
      ? `${bestRow[0]} atteint ${bestRow[col1]} en ${mainTable.headers[col1]}${
          col2 ? ` et ${bestRow[col2]} en ${mainTable.headers[col2]}` : ''
        } sur ${mainTable.caption}.`
      : `${bestRow[0]} achieves ${bestRow[col1]} on ${mainTable.headers[col1]}${
          col2 ? ` and ${bestRow[col2]} on ${mainTable.headers[col2]}` : ''
        } (${mainTable.caption}).`;
  }

  const plottingPlan: PaperOutline['plottingPlan'] = [
    {
      figureId: 'fig1_architecture',
      title: isFr
        ? `Architecture globale de ${shortTitle}`
        : `${shortTitle} System Architecture Overview`,
      plotType: 'diagram',
      dataSource: 'idea.md',
      objective: 'Illustrate end-to-end component interactions, frozen vs trainable branches, and feedback flow.',
      aspectRatio: '16:7',
    },
  ];

  tables.slice(0, 2).forEach((tbl, idx) => {
    plottingPlan.push({
      figureId: `fig${idx + 2}_${idx === 0 ? 'main_benchmark' : 'ablation_study'}`,
      title:
        idx === 0
          ? isFr
            ? `Comparaison quantitative principale (${tbl.label})`
            : `Main Benchmark Quantitative Comparison (${tbl.label})`
          : isFr
          ? `Étude d'ablation & passage à l'échelle (${tbl.label})`
          : `Component Ablation & Scaling Analysis (${tbl.label})`,
      plotType: 'plot',
      dataSource: 'experimental_log.md',
      objective: `Plot exact measurements from ${tbl.label}: ${tbl.caption}`,
      aspectRatio: '16:9',
      tableIndex: idx,
    });
  });

  const searchDirections = [
    `${shortTitle} foundation baselines and benchmark protocols`,
    `${methodModules[0] || 'parameter-efficient adaptation'} limitations prior to ${config.researchCutoff}`,
    `quantitative evaluation metrics and failure analysis for ${title.slice(0, 48)}`,
  ];

  return {
    title,
    shortTitle,
    researchCutoff: config.researchCutoff,
    abstractStrategy: {
      context: problemBlock.split(/(?<=[.!?])\s+/)[0] || title,
      gap: problemBlock.split(/(?<=[.!?])\s+/)[1] || 'Existing approaches suffer from structural rigidity and suboptimal generalization.',
      method: hypothesisBlock.split(/(?<=[.!?])\s+/)[0] || methodBlock.split(/(?<=[.!?])\s+/)[0] || `We propose ${shortTitle}.`,
      headlineResult,
    },
    introRelatedWorkPlan: {
      introductionStrategy: {
        hookHypothesis: problemBlock.split(/(?<=[.!?])\s+/)[0] || title,
        problemGapHypothesis:
          problemBlock.split(/(?<=[.!?])\s+/)[1] ||
          'Current paradigms fail to balance accuracy, efficiency, and verifiable generalization.',
        contributions:
          contributions.length > 0
            ? contributions
            : [
                `Modular ${shortTitle} architecture addressing the identified structural bottleneck.`,
                'Comprehensive empirical validation and component ablation across standard benchmarks.',
                'Reproducible protocols, transparent limitations, and verifiable numerical reporting.',
              ],
        searchDirections,
      },
      relatedWorkStrategy: {
        subsections: [
          {
            subsectionTitle: isFr ? 'Méthodes de Référence & Architectures' : 'Foundational Paradigms & Baselines',
            methodologyCluster: methodModules[0] || 'Core Baselines',
            limitationSearchQueries: [searchDirections[0]],
            assignedCitations: [],
          },
          {
            subsectionTitle: isFr ? 'Adaptation & Vérification Efficace' : 'Efficient Adaptation & Grounded Alignment',
            methodologyCluster: methodModules[1] || 'Adaptive Modules',
            limitationSearchQueries: [searchDirections[1], searchDirections[2]],
            assignedCitations: [],
          },
        ],
      },
    },
    sections: [
      {
        id: 'introduction',
        heading: isFr ? 'Introduction' : 'Introduction',
        targetWords: 520,
        keyPoints: [problemBlock.slice(0, 180), ...contributions],
        evidenceNeeded: ['Core citations (P0)', 'Headline metric from Table 1'],
        assignedCitations: [],
        assignedFigures: ['fig1_architecture'],
        assignedTables: [],
      },
      {
        id: 'related_work',
        heading: isFr ? 'Travaux Connexes' : 'Related Work',
        targetWords: 480,
        keyPoints: [
          'Contrast baseline architectures against our design',
          'Highlight open methodological gaps prior to cutoff',
        ],
        evidenceNeeded: ['P0 + P1 literature synthesis'],
        assignedCitations: [],
        assignedFigures: [],
        assignedTables: [],
      },
      {
        id: 'method',
        heading: isFr ? 'Méthodologie' : 'Method',
        targetWords: 680,
        keyPoints: methodModules.length > 0 ? methodModules : ['Core Framework Formulation'],
        evidenceNeeded: ['Architecture Figure 1', 'Mathematical formulation'],
        assignedCitations: [],
        assignedFigures: ['fig1_architecture'],
        assignedTables: [],
      },
      {
        id: 'experiments',
        heading: isFr ? 'Expériences et Résultats' : 'Experiments and Results',
        targetWords: 720,
        keyPoints: [
          'Datasets, splits, metrics, and implementation details',
          'Main benchmark comparison and ablation analysis',
        ],
        evidenceNeeded: tables.map((t) => t.label),
        assignedCitations: [],
        assignedFigures: plottingPlan.slice(1).map((p) => p.figureId),
        assignedTables: tables.map((t) => t.id),
      },
      {
        id: 'limitations_conclusion',
        heading: isFr ? 'Limites et Conclusion' : 'Limitations and Conclusion',
        targetWords: 360,
        keyPoints: ['Observed failure modes', 'Reproducibility & ethics', 'Summary of impact'],
        evidenceNeeded: ['Failure analysis from experimental_log.md'],
        assignedCitations: [],
        assignedFigures: [],
        assignedTables: [],
      },
    ],
    tablesPlan: tables.map((t) => ({
      tableId: t.id,
      caption: t.caption,
      sourceSection: 'Experiments and Results',
    })),
    plottingPlan,
  };
}
