// ThesisFrame — Paper Orchestra : HybridLiteratureAgent (STAGE 2a)
// Port 1:1 de literatureEngine.ts (pool de références curated, clés BibTeX,
// construction references.bib, classification P0/P1 stricte au cutoff).

import { LiteraturePaper, PaperOutline } from './types';

interface CuratedRefSeed {
  keywords: string[];
  paper: Omit<LiteraturePaper, 'foundInSection' | 'reason' | 'priority' | 'source'>;
}

const CURATED_LITERATURE_POOL: CuratedRefSeed[] = [
  {
    keywords: ['sam', 'segment anything', 'segmentation', 'vision', 'mask'],
    paper: {
      citationKey: 'kirillov2023segment',
      title: 'Segment Anything',
      authors: ['Alexander Kirillov', 'Eric Mintun', 'Nikhila Ravi', 'Hanzi Mao', 'Chloe Rolland'],
      venue: 'ICCV',
      year: 2023,
      abstract: 'Introduces the Segment Anything Model (SAM) and SA-1B dataset for promptable zero-shot image segmentation.',
      citationCount: 8420,
      url: 'https://arxiv.org/abs/2304.02643',
    },
  },
  {
    keywords: ['ref-avs', 'audio-visual', 'avs', 'eemc', 'sounding', 'video'],
    paper: {
      citationKey: 'wang2024refavs',
      title: 'Ref-AVS: Refer and Segment Objects in Audio-Visual Scenes',
      authors: ['Yaoting Wang', 'Peiwen Sun', 'Dongzhan Zhou', 'Guangyao Li', 'Hui Zhang', 'Di Hu'],
      venue: 'ECCV',
      year: 2024,
      abstract: 'Introduces the Referring Audio-Visual Segmentation benchmark and EEMC baseline across Seen, Unseen, and Null splits.',
      citationCount: 112,
      url: 'https://arxiv.org/abs/2407.10957',
    },
  },
  {
    keywords: ['avsbench', 'audio-visual', 'avs', 'segmentation'],
    paper: {
      citationKey: 'zhou2022avsbench',
      title: 'Audio-Visual Segmentation',
      authors: ['Jinxing Zhou', 'Jianyuan Wang', 'Jiayi Zhang', 'Weixuan Sun', 'Jing Zhang'],
      venue: 'ECCV',
      year: 2022,
      abstract: 'Establishes the AVSBench dataset and pixel-level audio-visual segmentation framework.',
      citationCount: 385,
      url: 'https://arxiv.org/abs/2207.05042',
    },
  },
  {
    keywords: ['avsegformer', 'audio-visual', 'avs', 'transformer'],
    paper: {
      citationKey: 'gao2024avsegformer',
      title: 'AVSegFormer: Audio-Visual Segmentation with Transformer',
      authors: ['Shengyi Gao', 'Zhe Chen', 'Guo Chen', 'Wenhai Wang', 'Tong Lu'],
      venue: 'AAAI',
      year: 2024,
      abstract: 'Formulates audio-visual segmentation via audio-queried transformer cross-attention.',
      citationCount: 148,
      url: 'https://arxiv.org/abs/2307.03246',
    },
  },
  {
    keywords: ['referformer', 'ref-vos', 'video', 'referring'],
    paper: {
      citationKey: 'wu2022referformer',
      title: 'Language as Queries for Referring Video Object Segmentation',
      authors: ['Jiannan Wu', 'Yi Jiang', 'Peize Sun', 'Zehuan Yuan', 'Ping Luo'],
      venue: 'CVPR',
      year: 2022,
      abstract: 'Uses natural language descriptions as dynamic decoder queries for referring video object segmentation.',
      citationCount: 410,
      url: 'https://arxiv.org/abs/2201.00487',
    },
  },
  {
    keywords: ['kv cache', 'h2o', 'heavy-hitter', 'eviction', 'long-context', 'compression'],
    paper: {
      citationKey: 'zhang2023h2o',
      title: 'H2O: Heavy-Hitter Oracle for Efficient Generative Inference of Large Language Models',
      authors: ['Zhenyu Zhang', 'Ying Sheng', 'Tianyi Zhou', 'Tianlong Chen', 'Lianmin Zheng'],
      venue: 'NeurIPS',
      year: 2023,
      abstract: 'Retains recent tokens and accumulated heavy-hitter attention tokens to compress KV caches.',
      citationCount: 920,
      url: 'https://arxiv.org/abs/2306.14048',
    },
  },
  {
    keywords: ['streamingllm', 'sink', 'kv cache', 'long-context'],
    paper: {
      citationKey: 'xiao2024streamingllm',
      title: 'Efficient Streaming Language Models with Attention Sinks',
      authors: ['Guangxuan Xiao', 'Yuandong Tian', 'Beidi Chen', 'Song Han', 'Mike Lewis'],
      venue: 'ICLR',
      year: 2024,
      abstract: 'Demonstrates that preserving initial attention sink tokens alongside a sliding window stabilizes infinite-length generation.',
      citationCount: 1180,
      url: 'https://arxiv.org/abs/2309.17453',
    },
  },
  {
    keywords: ['snapkv', 'kv cache', 'longbench', 'long-context', 'compression'],
    paper: {
      citationKey: 'li2024snapkv',
      title: 'SnapKV: LLM Knows What You are Looking for Before Generation',
      authors: ['Yuhong Li', 'Yingbing Huang', 'Bowen Yang', 'Bharat Venkitesh', 'Acyr Locatelli'],
      venue: 'NeurIPS',
      year: 2024,
      abstract: 'Clusters prompt attention weights at the end of prefill to retain salient KV positions per head.',
      citationCount: 340,
      url: 'https://arxiv.org/abs/2404.14469',
    },
  },
  {
    keywords: ['pyramidkv', 'layer', 'kv cache', 'long-context'],
    paper: {
      citationKey: 'cai2024pyramidkv',
      title: 'PyramidKV: Dynamic KV Cache Compression based on Pyramidal Information Funneling',
      authors: ['Zefan Cai', 'Yichi Zhang', 'Bofei Gao', 'Yuliang Liu', 'Tianyu Liu'],
      venue: 'arXiv',
      year: 2024,
      abstract: 'Allocates pyramidal layer-wise KV budgets with larger caches in lower layers and smaller caches in deeper layers.',
      citationCount: 215,
      url: 'https://arxiv.org/abs/2406.02069',
    },
  },
  {
    keywords: ['longbench', 'ruler', 'long-context', 'benchmark'],
    paper: {
      citationKey: 'bai2024longbench',
      title: 'LongBench: A Bilingual, Multitask Benchmark for Long Context Understanding',
      authors: ['Yushi Bai', 'Xin Lv', 'Jiajie Zhang', 'Hongchang Lyu', 'Jiankai Tang'],
      venue: 'ACL',
      year: 2024,
      abstract: 'Comprehensive bilingual multitask evaluation benchmark covering QA, summarization, and code up to long contexts.',
      citationCount: 790,
      url: 'https://arxiv.org/abs/2308.14508',
    },
  },
  {
    keywords: ['rag', 'retrieval', 'self-rag', 'clinical', 'hallucination', 'biomedical', 'citation'],
    paper: {
      citationKey: 'asai2024selfrag',
      title: 'Self-RAG: Learning to Retrieve, Generate, and Critique through Self-Reflection',
      authors: ['Akari Asai', 'Zeqiu Wu', 'Yizhong Wang', 'Avirup Sil', 'Hannaneh Hajishirzi'],
      venue: 'ICLR',
      year: 2024,
      abstract: 'Trains language models with reflection tokens to adaptively retrieve passages and critique factual support.',
      citationCount: 1120,
      url: 'https://arxiv.org/abs/2310.11511',
    },
  },
  {
    keywords: ['rag', 'retrieval', 'citation', 'grounding', 'biomedical', 'clinical', 'llm'],
    paper: {
      citationKey: 'gao2023alce',
      title: 'Enabling Large Language Models to Generate Text with Citations',
      authors: ['Tianyu Gao', 'Howard Yen', 'Jiatong Yu', 'Danqi Chen'],
      venue: 'EMNLP',
      year: 2023,
      abstract: 'Introduces the ALCE benchmark evaluating fluency, correctness, and citation recall/precision via NLI entailment.',
      citationCount: 640,
      url: 'https://arxiv.org/abs/2305.14627',
    },
  },
  {
    keywords: ['rag', 'retrieval', 'generation', 'knowledge', 'biomedical', 'llm'],
    paper: {
      citationKey: 'lewis2020rag',
      title: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks',
      authors: ['Patrick Lewis', 'Ethan Perez', 'Aleksandra Piktus', 'Fabio Petroni', 'Vladimir Karpukhin'],
      venue: 'NeurIPS',
      year: 2020,
      abstract: 'Combines parametric seq2seq generators with dense non-parametric retrieval over external corpora.',
      citationCount: 6850,
      url: 'https://arxiv.org/abs/2005.11401',
    },
  },
  {
    keywords: ['transformer', 'attention', 'llm', 'neural', 'deep learning', 'model'],
    paper: {
      citationKey: 'vaswani2017attention',
      title: 'Attention Is All You Need',
      authors: ['Ashish Vaswani', 'Noam Shazeer', 'Niki Parmar', 'Jakob Uszkoreit', 'Llion Jones'],
      venue: 'NeurIPS',
      year: 2017,
      abstract: 'Proposes the Transformer architecture relying solely on multi-head self-attention mechanisms.',
      citationCount: 145000,
      url: 'https://arxiv.org/abs/1706.03762',
    },
  },
  {
    keywords: ['agent', 'multi-agent', 'paper', 'review', 'scientific', 'orchestra'],
    paper: {
      citationKey: 'jin2024agentreview',
      title: 'AgentReview: Exploring Peer Review Dynamics with LLM Agents',
      authors: ['Yiqiao Jin', 'Qinlin Zhao', 'Yiyang Wang', 'Hao Chen', 'Kaijie Zhu'],
      venue: 'EMNLP',
      year: 2024,
      abstract: 'Simulates peer review dynamics using knowledgeable, responsible, and benign LLM reviewer agents.',
      citationCount: 124,
      url: 'https://arxiv.org/abs/2406.12708',
    },
  },
];

export function makeCitationKey(authors: string[], year: number, title: string): string {
  const firstAuthor = (authors[0] || 'anon')
    .trim()
    .split(/\s+/)
    .pop()
    ?.toLowerCase()
    .replace(/[^a-z]/g, '') || 'ref';
  const keyword =
    title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .find((w) => w.length >= 4 && !['with', 'from', 'that', 'this', 'using', 'based'].includes(w)) ||
    'paper';
  return `${firstAuthor}${year}${keyword}`;
}

/**
 * Generates clean BibTeX entries from LiteraturePaper list.
 */
export function buildReferencesBibTeX(papers: LiteraturePaper[]): string {
  return papers
    .map((p) => {
      const authorsBib = p.authors.join(' and ');
      const entryType = /arxiv/i.test(p.venue) ? 'misc' : 'inproceedings';
      const venueField = entryType === 'misc' ? 'howpublished' : 'booktitle';
      return `@${entryType}{${p.citationKey},
  title     = {${p.title}},
  author    = {${authorsBib}},
  ${venueField} = {${p.venue}},
  year      = {${p.year}}${p.url ? `,\n  url       = {${p.url}}` : ''}
}`;
    })
    .join('\n\n');
}

/**
 * Combines live retrieved papers (Semantic Scholar / arXiv) with domain-aware curated references
 * strictly honoring researchCutoff (YYYY-MM) and classifying P0 (Must-Have) vs P1 (Good-To-Have).
 */
export function runHybridLiteratureAgentLocal(params: {
  ideaMd: string;
  experimentalLogMd: string;
  outline: PaperOutline;
  researchCutoff: string;
  liveExternalPapers?: LiteraturePaper[];
}): LiteraturePaper[] {
  const { ideaMd, experimentalLogMd, outline, researchCutoff, liveExternalPapers = [] } = params;
  const cutoffYear = Number(researchCutoff.slice(0, 4)) || 2026;
  const corpusLower = `${ideaMd}\n${experimentalLogMd}`.toLowerCase();
  const logLower = experimentalLogMd.toLowerCase();

  const byKey = new Map<string, LiteraturePaper>();

  // 1. Add any live Semantic Scholar / arXiv results first
  for (const ext of liveExternalPapers) {
    if (ext.year > cutoffYear) continue;
    const isP0 =
      logLower.includes(ext.title.toLowerCase().slice(0, 18)) ||
      ext.title
        .toLowerCase()
        .split(/\s+/)
        .some((w) => w.length >= 5 && logLower.includes(w));
    byKey.set(ext.citationKey, {
      ...ext,
      priority: isP0 ? 'P0' : 'P1',
    });
  }

  // 2. Match high-precision curated academic papers relevant to idea + log
  const scoredCurated = CURATED_LITERATURE_POOL.map((seed) => {
    const score = seed.keywords.reduce(
      (acc, kw) => acc + (corpusLower.includes(kw.toLowerCase()) ? 1 : 0),
      0
    );
    return { seed, score };
  })
    .filter((item) => item.score > 0 && item.seed.paper.year <= cutoffYear)
    .sort((a, b) => b.score - a.score);

  for (const { seed } of scoredCurated.slice(0, 8)) {
    if (byKey.has(seed.paper.citationKey)) continue;
    const mentionedInLog = seed.keywords.some((kw) => kw.length >= 3 && logLower.includes(kw));
    const section = mentionedInLog ? 'Related Work & Experiments' : 'Introduction & Related Work';
    byKey.set(seed.paper.citationKey, {
      ...seed.paper,
      foundInSection: section,
      reason: mentionedInLog
        ? 'Direct baseline, dataset, or core backbone referenced in experimental_log.md'
        : 'Foundational contextual reference supporting the problem gap and methodology',
      priority: mentionedInLog ? 'P0' : 'P1',
      source: 'curated',
    });
  }

  // 3. Ensure at least 5 solid citations even for novel custom domains
  if (byKey.size < 5) {
    for (const seed of CURATED_LITERATURE_POOL) {
      if (byKey.size >= 6) break;
      if (seed.paper.year > cutoffYear || byKey.has(seed.paper.citationKey)) continue;
      byKey.set(seed.paper.citationKey, {
        ...seed.paper,
        foundInSection: 'Related Work',
        reason: 'Contextual scientific foundation aligned with the manuscript domain',
        priority: byKey.size < 3 ? 'P0' : 'P1',
        source: 'curated',
      });
    }
  }

  // Sort P0 first, then citation count descending
  const list = Array.from(byKey.values()).sort((a, b) => {
    if (a.priority !== b.priority) return a.priority === 'P0' ? -1 : 1;
    return b.citationCount - a.citationCount;
  });

  // Assign into outline subsections
  const rwSubs = outline.introRelatedWorkPlan.relatedWorkStrategy.subsections;
  list.forEach((paper, idx) => {
    if (rwSubs.length > 0) {
      const targetSub = rwSubs[idx % rwSubs.length];
      if (!targetSub.assignedCitations.includes(paper.citationKey)) {
        targetSub.assignedCitations.push(paper.citationKey);
      }
    }
  });

  return list;
}
