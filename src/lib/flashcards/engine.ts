// ═══════════════════════════════════════════════════════════════
// Flashcards Scholarcy — Moteur NLP local déterministe
// Port clean-room 1:1 du moteur scholarcy (source externe fournie
// par le propriétaire, v1 2026-11-29, mise à jour v2 le 29/11) :
// segmentation IMRaD, salience TF, Spotlight, concepts Wikipédia,
// analyse comparative, qualité /100 à 8 signaux + plan d'étude,
// cartes Q/R révision active, comparateur transversal. Zéro appel
// réseau, zéro juge LLM. cf. specs/flashcards-scholarcy/spec.md
// ═══════════════════════════════════════════════════════════════

import {
  ComparativeClaim,
  ComparativeRelation,
  EnhanceReadingStyle,
  ExtractedReference,
  ExtractedTableOrFigure,
  HighlightCategory,
  HighlightEntry,
  KeyConceptItem,
  ResearchQualitySignal,
  ScholarcyAnalyzeOptions,
  ScholarcyFlashcard,
  SpotlightItem,
  StructuredSectionSummary,
  StudyComparisonReport,
  StudyQaCard,
} from './types';
import { detectLanguage, tokenizeWords } from './text-utils';

const FR_STOPWORDS = new Set([
  'le', 'la', 'les', 'un', 'une', 'des', 'du', 'de', 'd', 'au', 'aux', 'et', 'ou', 'où',
  'en', 'dans', 'par', 'pour', 'sur', 'avec', 'sans', 'sous', 'chez', 'entre', 'vers',
  'ce', 'cet', 'cette', 'ces', 'son', 'sa', 'ses', 'leur', 'leurs', 'notre', 'nos', 'votre', 'vos',
  'il', 'elle', 'ils', 'elles', 'on', 'nous', 'vous', 'qui', 'que', 'quoi', 'dont', 'qu',
  'est', 'sont', 'était', 'étaient', 'été', 'être', 'avoir', 'ont', 'a', 'avait', 'peut', 'peuvent',
  'plus', 'moins', 'très', 'tout', 'tous', 'toute', 'toutes', 'aussi', 'ainsi', 'mais', 'donc',
  'car', 'comme', 'alors', 'afin', 'selon', 'lors', 'fait', 'mise', 'mode', 'deux', 'trois',
  'chaque', 'plusieurs', 'encore', 'cependant', 'toutefois', 'malgré', 'notamment',
  'étude', 'article', 'travaux', 'auteurs', 'résultats', 'méthode', 'données', 'texte', 'textes',
]);

const EN_STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
  'from', 'up', 'about', 'into', 'over', 'after', 'is', 'are', 'was', 'were', 'be', 'been',
  'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'shall', 'should',
  'can', 'could', 'may', 'might', 'must', 'this', 'that', 'these', 'those', 'it', 'its',
  'they', 'their', 'them', 'we', 'our', 'us', 'which', 'who', 'whom', 'whose', 'what',
  'where', 'when', 'why', 'how', 'all', 'any', 'both', 'each', 'few', 'more', 'most',
  'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too',
  'very', 'also', 'however', 'therefore', 'thus', 'while', 'across', 'using', 'based',
  'study', 'paper', 'work', 'results', 'method', 'methods', 'data', 'approach', 'authors',
]);

interface RawSection {
  title: string;
  canonicalType: StructuredSectionSummary['canonicalType'] | 'references';
  content: string;
  contentOffset: number;
}

interface IndexedSentence {
  text: string;
  sectionTitle: string;
  canonicalType: StructuredSectionSummary['canonicalType'];
  start: number;
  end: number;
  indexInSection: number;
  totalInSection: number;
}

function classifyCanonicalSection(
  heading: string
): StructuredSectionSummary['canonicalType'] | 'references' {
  const h = heading
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^[\d.\s-]+/, '')
    .trim();

  if (/^(abstract|resume|synthese|summary)\b/.test(h)) return 'abstract';
  if (/^(introduction|contexte|background|overview)\b/.test(h)) return 'introduction';
  if (/^(related work|literature|etat de l'art|revue de litterature|prior work)\b/.test(h))
    return 'related_work';
  if (/^(method|methodologie|materials|protocole|experimental|setup|design)\b/.test(h))
    return 'methods';
  if (/^(result|resultat|findings|evaluation|experiments|experience)\b/.test(h))
    return 'results';
  if (/^(discussion|analysis|analyse|interpretation)\b/.test(h)) return 'discussion';
  if (/^(limitation|limite|threats|future work|travaux futurs|perspectives)\b/.test(h))
    return 'limitations';
  if (/^(conclusion|concluding|summary and conclusion)\b/.test(h)) return 'conclusion';
  if (/^(reference|references|bibliographie|bibliography|works cited)\b/.test(h))
    return 'references';
  return 'other';
}

function extractDocumentMetadata(
  sourceText: string,
  lang: 'fr' | 'en'
): { title: string; authors: string; year: string } {
  const lines = sourceText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let title = lang === 'fr' ? 'Document scientifique analysé' : 'Analyzed Research Document';
  if (lines.length > 0) {
    const first = lines[0].replace(/^#{1,4}\s*/, '').trim();
    if (first.length >= 6 && first.length <= 200) {
      title = first;
    } else if (first.length > 200) {
      title = first.slice(0, 140).trim() + '…';
    }
  }

  let authors = lang === 'fr' ? 'Auteur(s) non spécifié(s)' : 'Unspecified author(s)';
  let year = String(new Date().getFullYear());

  for (const line of lines.slice(0, 6)) {
    const authorMatch = line.match(/^(?:auteurs?|authors?|by|par)\s*[:—-]\s*(.+)$/i);
    if (authorMatch) {
      const rawAuthor = authorMatch[1].trim();
      const yr = rawAuthor.match(/\b(19|20)\d{2}\b/);
      if (yr) year = yr[0];
      authors = rawAuthor.replace(/\s*\((?:19|20)\d{2}\)\s*$/, '').trim();
      break;
    }
  }

  if (!lines.slice(0, 6).some((l) => /^(?:auteurs?|authors?)/i.test(l))) {
    const yrMatch = lines.slice(0, 6).join(' ').match(/\b(20[0-2]\d|19[89]\d)\b/);
    if (yrMatch) year = yrMatch[0];
  }

  return { title, authors, year };
}

function parseDocumentSections(sourceText: string, lang: 'fr' | 'en'): RawSection[] {
  const lines = sourceText.split('\n');
  const sections: RawSection[] = [];
  let currentTitle = lang === 'fr' ? 'Texte principal' : 'Main Text';
  let currentType: RawSection['canonicalType'] = 'other';
  let currentLines: string[] = [];
  let currentStartOffset = 0;
  let runningOffset = 0;

  const standaloneAcademicHeading =
    /^(?:\d+(?:\.\d+)*\.?\s+)?(Abstract|Résumé|Introduction|Contexte|Background|Related Work|État de l'art|Revue de littérature|Methods?|Methodology|Méthodologie|Protocole|Materials and Methods|Results?|Résultats|Findings|Discussion|Limitations?(?:\s+(?:and|et)\s+(?:Future Work|travaux futurs))?|Limites(?:\s+et\s+travaux\s+futurs)?|Conclusion|References|Références|Bibliographie|Bibliography)\s*:?$/i;

  const flush = () => {
    const joined = currentLines.join('\n').trim();
    if (joined.length > 0) {
      sections.push({
        title: currentTitle,
        canonicalType: currentType,
        content: joined,
        contentOffset: currentStartOffset,
      });
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (i === 0 && /^#\s+/.test(trimmed)) {
      runningOffset += line.length + 1;
      currentStartOffset = runningOffset;
      continue;
    }
    if (i <= 2 && /^(?:auteurs?|authors?)\s*[:—-]/i.test(trimmed)) {
      runningOffset += line.length + 1;
      currentStartOffset = runningOffset;
      continue;
    }

    const mdHeading = trimmed.match(/^#{2,4}\s+(.+)$/);
    const plainHeading = !mdHeading ? trimmed.match(standaloneAcademicHeading) : null;

    if (mdHeading || plainHeading) {
      flush();
      const headingText = (mdHeading ? mdHeading[1] : trimmed).replace(/:$/, '').trim();
      currentTitle = headingText;
      currentType = classifyCanonicalSection(headingText);
      currentLines = [];
      runningOffset += line.length + 1;
      currentStartOffset = runningOffset;
      continue;
    }

    currentLines.push(line);
    runningOffset += line.length + 1;
  }

  flush();

  if (sections.length === 0 && sourceText.trim()) {
    sections.push({
      title: lang === 'fr' ? 'Texte complet' : 'Full Text',
      canonicalType: 'other',
      content: sourceText.trim(),
      contentOffset: 0,
    });
  }

  return sections;
}

function indexSentencesWithOffsets(
  sourceText: string,
  sections: RawSection[]
): IndexedSentence[] {
  const indexed: IndexedSentence[] = [];
  let globalSearchCursor = 0;

  for (const sec of sections) {
    if (sec.canonicalType === 'references') continue;
    const canonicalType: StructuredSectionSummary['canonicalType'] = sec.canonicalType;

    const proseLines = sec.content
      .split('\n')
      .filter((l) => {
        const t = l.trim();
        if (!t) return true;
        if (/^\|.*\|$/.test(t)) return false;
        return true;
      })
      .join('\n');

    const rawPieces: string[] = [];
    const paras = proseLines.split(/\n{2,}/);
    for (const para of paras) {
      const cleanPara = para.replace(/\s+/g, ' ').trim();
      if (!cleanPara) continue;
      const protectedPara = cleanPara
        .replace(/\b(et al|Fig|Tab|Eq|Dr|Prof|Vol|No|pp|cf|e\.g|i\.e|vs|etc)\./gi, '$1§DOT§')
        .replace(/(\d)\.(\d)/g, '$1§DOT§$2');

      const parts = protectedPara
        .split(/(?<=[.!?])\s+(?=[A-ZÀ-ÖØ-Ý0-9«"(])/)
        .map((s) => s.replace(/§DOT§/g, '.').trim())
        .filter((s) => s.length >= 16);

      rawPieces.push(...parts);
    }

    rawPieces.forEach((sent, idx) => {
      let pos = sourceText.indexOf(sent, Math.max(0, sec.contentOffset - 20));
      if (pos === -1) {
        pos = sourceText.indexOf(sent.slice(0, Math.min(35, sent.length)), globalSearchCursor);
      }
      if (pos === -1) {
        pos = sourceText.indexOf(sent.slice(0, Math.min(35, sent.length)));
      }
      const start = pos >= 0 ? pos : sec.contentOffset;
      const end = pos >= 0 ? Math.min(sourceText.length, pos + sent.length) : start;
      if (pos >= 0) globalSearchCursor = start;

      indexed.push({
        text: sent,
        sectionTitle: sec.title,
        canonicalType,
        start,
        end,
        indexInSection: idx,
        totalInSection: rawPieces.length,
      });
    });
  }

  return indexed;
}

function buildWordFrequencies(sentences: IndexedSentence[], lang: 'fr' | 'en'): Map<string, number> {
  const stop = lang === 'fr' ? FR_STOPWORDS : EN_STOPWORDS;
  const freq = new Map<string, number>();

  for (const s of sentences) {
    for (const w of tokenizeWords(s.text)) {
      if (w.length < 4 || stop.has(w) || /^\d+$/.test(w)) continue;
      freq.set(w, (freq.get(w) ?? 0) + 1);
    }
  }
  return freq;
}

function scoreSentenceSalience(
  s: IndexedSentence,
  wordFreq: Map<string, number>,
  focusTopics: string[],
  lang: 'fr' | 'en'
): number {
  const words = tokenizeWords(s.text);
  if (words.length < 5) return 0;

  let tfSum = 0;
  for (const w of words) {
    tfSum += wordFreq.get(w) ?? 0;
  }
  let score = tfSum / Math.sqrt(words.length + 1);

  if (s.indexInSection === 0) score *= 1.28;
  else if (s.indexInSection === s.totalInSection - 1) score *= 1.12;

  if (s.canonicalType === 'abstract' || s.canonicalType === 'results') score *= 1.25;
  if (s.canonicalType === 'limitations' || s.canonicalType === 'conclusion') score *= 1.15;

  if (/(?:\d+[.,]?\d*\s*%|\bp\s*[<≤]\s*0[.,]\d+|\bn\s*=\s*\d+|\b(?:F1|AUC|RMSE|BLEU)\b)/i.test(s.text)) {
    score += 3.2;
  }

  const cueRegex =
    lang === 'fr'
      ? /\b(?:propose|contribution|démontre|montrent|indiquent|surpasse|confirme|contrairement|limite|protocole|atteint|réduit)\b/i
      : /\b(?:propose|contribute|demonstrate|show|outperform|corroborate|confirm|unlike|contrast|limitation|achieve|reduce|evaluate)\b/i;
  if (cueRegex.test(s.text)) {
    score += 2.6;
  }

  if (focusTopics.length > 0) {
    const lower = s.text.toLowerCase();
    for (const topic of focusTopics) {
      const clean = topic.trim().toLowerCase();
      if (clean.length >= 2 && lower.includes(clean)) {
        score += 6.5;
      }
    }
  }

  if (/^(?:table|tableau|figure|fig\.)\s*\d+\s*[:—-]/i.test(s.text)) {
    score *= 0.35;
  }

  return Number(score.toFixed(2));
}

function classifySpotlightSentence(
  s: IndexedSentence,
  lang: 'fr' | 'en'
): { category: HighlightCategory; cue: string } | null {
  const t = s.text;

  const limRe =
    lang === 'fr'
      ? /\b(limite(?:s)?|restreint|ne porte que|exclusivement|travaux futurs|nécessitera|biais|faiblesse|manque)\b/i
      : /\b(limitation(?:s)?|warrant caution|did not test|exclusively|future work|constrain|drawback|shortcoming|bias)\b/i;
  const limM = t.match(limRe);
  if (limM || s.canonicalType === 'limitations') {
    return { category: 'limitation', cue: limM ? limM[0] : 'Section Limites' };
  }

  const compRe =
    lang === 'fr'
      ? /\b(contrairement à|confirment?|prolongent?|s'appuient? sur|surpasse|par rapport à|en accord avec|à la différence de)\b/i
      : /\b(unlike|in contrast to|corroborate|confirm|contradicting|building upon|builds upon|outperformed|compared with|consistent with)\b/i;
  const compM = t.match(compRe);
  if (compM) {
    return { category: 'comparison', cue: compM[0] };
  }

  const contribRe =
    lang === 'fr'
      ? /\b(principale contribution|cette étude propose|nous proposons|cadre hybride|notre contribution|propose un)\b/i
      : /\b(this study contributes|we propose|in this work, we|our proposed|key contribution|novel|open-source .* benchmark)\b/i;
  const contribM = t.match(contribRe);
  if (contribM) {
    return { category: 'contribution', cue: contribM[0] };
  }

  const findRe =
    lang === 'fr'
      ? /\b(démontrent?|indiquent|atteint|réduit|progression|meilleur score|brise|maintenant une fidélité|p\s*[<≤]\s*0)\b/i
      : /\b(achieved?|reduces?|rose from|dropped from|outperformed|substantially|findings|p\s*[<≤]\s*0)\b/i;
  const findM = t.match(findRe);
  if (findM || s.canonicalType === 'results') {
    return { category: 'finding', cue: findM ? findM[0] : 'Résultat clé' };
  }

  const methRe =
    lang === 'fr'
      ? /\b(protocole|jeu de données|corpus|cohorte|n\s*=\s*\d|double aveugle|participants|évalués?)\b/i
      : /\b(recruited|protocol|dataset|framework|n\s*=\s*\d|queries|evaluated|paired|pipeline)\b/i;
  const methM = t.match(methRe);
  if (methM || s.canonicalType === 'methods') {
    return { category: 'method', cue: methM ? methM[0] : 'Méthodologie' };
  }

  return null;
}

function extractKeyConcepts(
  sourceText: string,
  sentences: IndexedSentence[],
  lang: 'fr' | 'en'
): KeyConceptItem[] {
  const concepts = new Map<string, KeyConceptItem>();
  const wikiHost = lang === 'fr' ? 'https://fr.wikipedia.org/wiki/' : 'https://en.wikipedia.org/wiki/';
  const stop = lang === 'fr' ? FR_STOPWORDS : EN_STOPWORDS;

  const acronymRegex = /\b([A-ZÀ-ÖØ-Ýa-zà-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ\-'\s]{4,48})\s*\(([A-Z]{2,7})\)/g;
  let m: RegExpExecArray | null;
  while ((m = acronymRegex.exec(sourceText)) !== null) {
    const rawPhrase = m[1].trim().replace(/^(?:les?|la|des?|un|une|the|a|an|of|in)\s+/i, '');
    const acronym = m[2].trim();
    if (acronym === 'FR' || acronym === 'EN') continue;
    const freq = (sourceText.match(new RegExp(`\\b${acronym}\\b`, 'g')) ?? []).length;
    concepts.set(acronym.toLowerCase(), {
      term: `${acronym} (${rawPhrase})`,
      frequency: Math.max(1, freq),
      definition: rawPhrase,
      wikipediaUrl: `${wikiHost}${encodeURIComponent(rawPhrase.replace(/\s+/g, '_'))}`,
      isAcronym: true,
    });
  }

  const bigramFreq = new Map<string, number>();
  const unigramFreq = new Map<string, number>();

  for (const s of sentences) {
    const words = tokenizeWords(s.text);
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (w.length >= 5 && !stop.has(w) && !/^\d+$/.test(w)) {
        unigramFreq.set(w, (unigramFreq.get(w) ?? 0) + 1);
      }
      if (i + 1 < words.length) {
        const w1 = words[i];
        const w2 = words[i + 1];
        if (
          w1.length >= 4 &&
          w2.length >= 4 &&
          !stop.has(w1) &&
          !stop.has(w2) &&
          !/^\d+$/.test(w1) &&
          !/^\d+$/.test(w2)
        ) {
          const bg = `${w1} ${w2}`;
          bigramFreq.set(bg, (bigramFreq.get(bg) ?? 0) + 1);
        }
      }
    }
  }

  for (const [bg, count] of [...bigramFreq.entries()].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]).slice(0, 6)) {
    if (concepts.size >= 10) break;
    if ([...concepts.values()].some((c) => c.term.toLowerCase().includes(bg))) continue;
    const contextSentence = sentences.find((s) => s.text.toLowerCase().includes(bg))?.text ?? '';
    const titleCase = bg.replace(/(^|\s)(\p{L})/gu, (_, sp, ch) => sp + ch.toUpperCase());
    concepts.set(bg, {
      term: titleCase,
      frequency: count,
      definition:
        contextSentence.length > 150
          ? contextSentence.slice(0, 148).trim() + '…'
          : contextSentence || (lang === 'fr' ? 'Concept clé du document' : 'Key domain concept'),
      wikipediaUrl: `${wikiHost}${encodeURIComponent(titleCase.replace(/\s+/g, '_'))}`,
      isAcronym: false,
    });
  }

  for (const [uni, count] of [...unigramFreq.entries()].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]).slice(0, 12)) {
    if (concepts.size >= 10) break;
    if ([...concepts.values()].some((c) => c.term.toLowerCase().includes(uni))) continue;
    const contextSentence = sentences.find((s) => s.text.toLowerCase().includes(uni))?.text ?? '';
    const titleCase = uni.charAt(0).toUpperCase() + uni.slice(1);
    concepts.set(uni, {
      term: titleCase,
      frequency: count,
      definition:
        contextSentence.length > 140 ? contextSentence.slice(0, 138).trim() + '…' : contextSentence,
      wikipediaUrl: `${wikiHost}${encodeURIComponent(titleCase)}`,
      isAcronym: false,
    });
  }

  return [...concepts.values()].slice(0, 10);
}

function extractComparativeClaims(
  sentences: IndexedSentence[],
  lang: 'fr' | 'en'
): ComparativeClaim[] {
  const claims: ComparativeClaim[] = [];

  const relationRules: { relation: ComparativeRelation; regex: RegExp }[] =
    lang === 'fr'
      ? [
          {
            relation: 'contrasts',
            regex: /\b(?:contrairement à|à la différence de|surpasse|contredit|s'oppose à|tandis que .* nécessitent)\b/i,
          },
          {
            relation: 'confirms',
            regex: /\b(?:confirment?|corroborent?|en accord avec|rejoignent? les observations)\b/i,
          },
          {
            relation: 'extends',
            regex: /\b(?:prolongent?|étendant|s'appuient? sur|enrichit|approfondit)\b/i,
          },
          {
            relation: 'replicates',
            regex: /\b(?:réplique|adapte le protocole|reprend le cadre)\b/i,
          },
        ]
      : [
          {
            relation: 'contrasts',
            regex: /\b(?:unlike|in contrast to|contradicting|outperformed|outperforms|whereas .* relied|differs from)\b/i,
          },
          {
            relation: 'confirms',
            regex: /\b(?:corroborate|confirm|consistent with|aligns with|in line with)\b/i,
          },
          {
            relation: 'extends',
            regex: /\b(?:building upon|builds upon|extending|expands on|based on the .* framework of)\b/i,
          },
          {
            relation: 'replicates',
            regex: /\b(?:replicates?|reproduces?|adapts? the .* method)\b/i,
          },
        ];

  const citeRegex =
    /\([A-ZÀ-ÖØ-Ý][A-Za-zÀ-ÖØ-öø-ÿ\-]+(?:\s+(?:et al\.|et|&|and)\s+[A-ZÀ-ÖØ-Ý][A-Za-zÀ-ÖØ-öø-ÿ\-]+|\s+et al\.)?,?\s*(?:19|20)\d{2}[a-z]?\)|\\cite\{[^}]+\}|[A-ZÀ-ÖØ-Ý][A-Za-zÀ-ÖØ-öø-ÿ\-]+(?:\s+et\s+al\.)?\s*\((?:19|20)\d{2}\)|\[\d+(?:,\s*\d+)*\]/g;

  for (const s of sentences) {
    const matchedRule = relationRules.find((r) => r.regex.test(s.text));
    if (!matchedRule) continue;

    const cited = [...new Set(s.text.match(citeRegex) ?? [])];
    claims.push({
      id: `cmp-${claims.length + 1}`,
      relation: matchedRule.relation,
      sentence: s.text,
      citedContext: cited,
      section: s.sectionTitle,
      start: s.start,
      end: s.end,
    });
  }

  return claims.slice(0, 8);
}

function extractReferencesAndCitations(
  sections: RawSection[]
): { references: ExtractedReference[]; inTextCitations: string[] } {
  const inTextSet = new Set<string>();
  const inlineRegex =
    /\([A-ZÀ-ÖØ-Ý][A-Za-zÀ-ÖØ-öø-ÿ\-]+(?:\s+(?:et al\.|et|&|and)\s+[A-ZÀ-ÖØ-Ý][A-Za-zÀ-ÖØ-öø-ÿ\-]+|\s+et al\.)?,?\s*(?:19|20)\d{2}[a-z]?\)|\\cite\{[^}]+\}|[A-ZÀ-ÖØ-Ý][A-Za-zÀ-ÖØ-öø-ÿ\-]+\s+et\s+al\.\s*\((?:19|20)\d{2}\)/g;

  for (const sec of sections) {
    if (sec.canonicalType === 'references') continue;
    for (const m of sec.content.match(inlineRegex) ?? []) {
      inTextSet.add(m.trim());
    }
  }

  const references: ExtractedReference[] = [];
  const refSections = sections.filter((s) => s.canonicalType === 'references');

  for (const rs of refSections) {
    const lines = rs.content
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 15);

    for (const line of lines) {
      const cleaned = line.replace(/^(?:\[\d+\]|\d+\.|[-*•])\s*/, '').trim();
      const yearMatch = cleaned.match(/\(?((?:19|20)\d{2})\)?/);
      const year = yearMatch ? yearMatch[1] : 'n.d.';

      const doiMatch = cleaned.match(/\bdoi\s*[:/]?\s*(10\.\d{4,9}\/[^\s,;]+)/i);
      const doi = doiMatch ? doiMatch[1].replace(/[.)]+$/, '') : undefined;

      const arxivMatch = cleaned.match(/\barXiv\s*:\s*(\d{4}\.\d{4,5}(?:v\d+)?)/i);
      const arxivId = arxivMatch ? arxivMatch[1] : undefined;

      let authors = 'Unknown';
      let title = cleaned;
      let venue: string | undefined;

      if (yearMatch && yearMatch.index !== undefined && yearMatch.index > 3) {
        authors = cleaned.slice(0, yearMatch.index).replace(/[.,(\s]+$/, '').trim();
        const afterYear = cleaned
          .slice(yearMatch.index + yearMatch[0].length)
          .replace(/^[.):\s]+/, '')
          .trim();
        const firstPeriod = afterYear.indexOf('.');
        if (firstPeriod > 8) {
          title = afterYear.slice(0, firstPeriod).trim();
          const rest = afterYear
            .slice(firstPeriod + 1)
            .replace(/\b(?:doi\s*[:/]?|arXiv\s*:)[^\s]+/gi, '')
            .replace(/^[.\s]+|[.\s]+$/g, '')
            .trim();
          if (rest.length >= 3) venue = rest;
        } else {
          title = afterYear;
        }
      }

      const firstSurname =
        authors
          .split(/[,\s]+/)[0]
          ?.toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z]/g, '') || 'ref';

      const citationKey = `${firstSurname}${year === 'n.d.' ? '' : year}`;
      const query = encodeURIComponent(`${title} ${authors.split(',')[0] ?? ''}`.trim());

      references.push({
        id: `ref-${references.length + 1}`,
        raw: cleaned,
        citationKey,
        authors,
        year,
        title,
        venue,
        doi,
        arxivId,
        scholarUrl: `https://scholar.google.com/scholar?q=${query}`,
        openAccessUrl: arxivId
          ? `https://arxiv.org/abs/${arxivId}`
          : doi
          ? `https://doi.org/${doi}`
          : undefined,
      });
    }
  }

  return { references, inTextCitations: [...inTextSet] };
}

function extractTablesAndFigures(sourceText: string): ExtractedTableOrFigure[] {
  const items: ExtractedTableOrFigure[] = [];
  const lines = sourceText.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (
      line.startsWith('|') &&
      line.endsWith('|') &&
      i + 1 < lines.length &&
      /^\|[\s:|-]+\|$/.test(lines[i + 1].trim())
    ) {
      const headers = line
        .slice(1, -1)
        .split('|')
        .map((c) => c.trim());
      const rows: string[][] = [];
      let j = i + 2;
      while (j < lines.length && lines[j].trim().startsWith('|') && lines[j].trim().endsWith('|')) {
        rows.push(
          lines[j]
            .trim()
            .slice(1, -1)
            .split('|')
            .map((c) => c.trim())
        );
        j++;
      }

      let label = `Tableau ${items.filter((x) => x.kind === 'table').length + 1}`;
      let caption = 'Tableau de données extrait du document';
      if (i > 0 && /^(?:table|tableau)\s*\d+/i.test(lines[i - 1].trim())) {
        const capLine = lines[i - 1].trim();
        const splitIdx = capLine.search(/[:—-]/);
        if (splitIdx > 0) {
          label = capLine.slice(0, splitIdx).trim();
          caption = capLine.slice(splitIdx + 1).trim();
        } else {
          caption = capLine;
        }
      }

      items.push({
        id: `tbl-${items.length + 1}`,
        kind: 'table',
        label,
        caption,
        headers,
        rows,
      });
      i = j - 1;
      continue;
    }

    const figMatch = line.match(/^(Figure|Fig\.)\s*(\d+)\s*[:—-]\s*(.+)$/i);
    if (figMatch) {
      items.push({
        id: `fig-${items.length + 1}`,
        kind: 'figure',
        label: `Figure ${figMatch[2]}`,
        caption: figMatch[3].trim(),
      });
    }
  }

  return items;
}

function detectStudyDesign(sourceText: string, lang: 'fr' | 'en'): string {
  if (/\b(?:randomized controlled trial|essai clinique randomisé|RCT)\b/i.test(sourceText)) {
    return lang === 'fr' ? 'Essai contrôlé randomisé (RCT)' : 'Randomized Controlled Trial (RCT)';
  }
  if (/\b(?:meta-analysis|méta-analyse|systematic review|revue systématique)\b/i.test(sourceText)) {
    return lang === 'fr' ? 'Méta-analyse / Revue systématique' : 'Meta-Analysis / Systematic Review';
  }
  if (/\b(?:longitudinal|longitudinale|quasi-expérimental|quasi-experimental|cohorte|cohort)\b/i.test(sourceText)) {
    return lang === 'fr' ? 'Étude longitudinale / Quasi-expérimentale' : 'Longitudinal / Quasi-Experimental Study';
  }
  if (/\b(?:clinical|physicians?|patients?|clinique|biomedical|cardiology)\b/i.test(sourceText)) {
    return lang === 'fr' ? 'Évaluation clinique & biomédicale' : 'Clinical & Biomedical Evaluation';
  }
  if (/\b(?:benchmark|corpus|dataset|jeu de données|F1|AUC|baseline|architecture)\b/i.test(sourceText)) {
    return lang === 'fr' ? 'Benchmark empirique / Expérimental' : 'Empirical Benchmark Study';
  }
  return lang === 'fr' ? 'Étude analytique / Exploratoire' : 'Analytical / Exploratory Study';
}

function evaluateResearchQuality(
  sourceText: string,
  sections: RawSection[],
  references: ExtractedReference[],
  inTextCitations: string[],
  lang: 'fr' | 'en'
): {
  studyDesign: string;
  qualityScore: number;
  signals: ResearchQualitySignal[];
  sampleSizeDetected: string;
  metricsDetected: string[];
} {
  const studyDesign = detectStudyDesign(sourceText, lang);

  const sampleMatch = sourceText.match(
    /\bn\s*=\s*[\d\s.,]+|\b\d{2,5}\s+(?:participants?|étudiants?|documents?|articles?|queries|patients?|physicians?|samples?)\b/i
  );
  const sampleSizeDetected = sampleMatch
    ? sampleMatch[0].replace(/\s+/g, ' ').trim()
    : lang === 'fr'
    ? 'Non précisé'
    : 'Not specified';

  const metricMatches = [
    ...new Set(
      (
        sourceText.match(
          /(?:F1\s*(?:de|=|:)?\s*\d+[.,]?\d*\s*%?|AUC\s*=\s*0[.,]\d+|p\s*[<≤]\s*0[.,]\d+|\+?-?\d+[.,]?\d*\s*%)/gi
        ) ?? []
      ).map((m) => m.trim())
    ),
  ].slice(0, 6);

  const hasLimitations =
    sections.some((s) => s.canonicalType === 'limitations') ||
    /\b(limites?|limitations?|travaux futurs|future work)\b/i.test(sourceText);

  const hasReproducibility =
    /\b(code source|open-source|reproductib|reproducib|licence libre|publicly archived|github|dataset|jeu de tests|double aveugle|double-blind)\b/i.test(
      sourceText
    );

  const hasBaselineComparison =
    /\b(contrairement|surpasse|baseline|groupe témoin|outperform|compared with|control group|zero-shot)\b/i.test(
      sourceText
    );

  const hasImradStructure =
    sections.some((s) => s.canonicalType === 'methods') &&
    sections.some((s) => s.canonicalType === 'results');

  const hasEthicsOrFunding =
    /\b(ethics|irb|éthique|consentement|anonymized|anonymis|funding|financement|conflict of interest|conflit d'intérêts|licence libre)\b/i.test(
      sourceText
    );

  const totalCitations = references.length + inTextCitations.length;

  const signals: ResearchQualitySignal[] = [
    {
      label: lang === 'fr' ? 'Échantillon & protocole' : 'Sample & Protocol',
      present: Boolean(sampleMatch),
      score: sampleMatch ? 96 : 38,
      detail: sampleMatch
        ? `${studyDesign} · Taille détectée : ${sampleSizeDetected}`
        : `${studyDesign} · Aucune taille d’échantillon explicite (n=...).`,
    },
    {
      label: lang === 'fr' ? 'Rigueur quantitative' : 'Quantitative Rigor',
      present: metricMatches.length >= 2,
      score: Math.min(100, 28 + metricMatches.length * 16),
      detail:
        metricMatches.length > 0
          ? `${metricMatches.length} métrique(s) : ${metricMatches.slice(0, 4).join(', ')}`
          : 'Peu de métriques chiffrées ou tests de significativité.',
    },
    {
      label: lang === 'fr' ? 'Contrôle & Baselines' : 'Baselines & Controls',
      present: hasBaselineComparison,
      score: hasBaselineComparison ? 94 : 42,
      detail: hasBaselineComparison
        ? 'Comparaison explicite face à un groupe témoin ou une baseline.'
        : 'Aucune baseline ou groupe de contrôle clairement identifié.',
    },
    {
      label: lang === 'fr' ? 'Limites & biais' : 'Explicit Limitations',
      present: hasLimitations,
      score: hasLimitations ? 95 : 35,
      detail: hasLimitations
        ? 'Les limites méthodologiques et pistes futures sont explicitées.'
        : 'Aucune section ou mention de limites identifiée.',
    },
    {
      label: lang === 'fr' ? 'Reproductibilité' : 'Reproducibility',
      present: hasReproducibility,
      score: hasReproducibility ? 94 : 45,
      detail: hasReproducibility
        ? 'Signaux d’ouverture (code, corpus, archivage ou double aveugle).'
        : 'Pas de mention explicite de code ou protocole reproductible.',
    },
    {
      label: lang === 'fr' ? 'Ancrage bibliographique' : 'Bibliographic Grounding',
      present: totalCitations >= 2,
      score: Math.min(100, 25 + totalCitations * 14),
      detail: `${references.length} référence(s) complète(s), ${inTextCitations.length} citation(s) dans le texte.`,
    },
    {
      label: lang === 'fr' ? 'Structure IMRaD' : 'IMRaD Structure',
      present: hasImradStructure,
      score: hasImradStructure ? 95 : 55,
      detail: hasImradStructure
        ? 'Sections Méthodologie et Résultats distinctes et vérifiables.'
        : 'Structure narrative ou sections IMRaD partielles.',
    },
    {
      label: lang === 'fr' ? 'Éthique & Transparence' : 'Ethics & Transparency',
      present: hasEthicsOrFunding,
      score: hasEthicsOrFunding ? 90 : 50,
      detail: hasEthicsOrFunding
        ? 'Mentions d’anonymisation, d’éthique ou de licence ouverte détectées.'
        : 'Aucune mention explicite d’éthique, financement ou anonymisation.',
    },
  ];

  const qualityScore = Math.round(
    signals.reduce((acc, s) => acc + s.score, 0) / signals.length
  );

  return {
    studyDesign,
    qualityScore,
    signals,
    sampleSizeDetected,
    metricsDetected: metricMatches,
  };
}

function adaptTextToThirdPerson(text: string, lang: 'fr' | 'en'): string {
  if (lang === 'fr') {
    return text
      .replace(/\bNous avons constitué\b/g, 'Les auteurs ont constitué')
      .replace(/\bNous avons\b/g, 'Les auteurs ont')
      .replace(/\bnotre méthode\b/gi, 'la méthode proposée')
      .replace(/\bnotre protocole\b/gi, 'le protocole proposé')
      .replace(/\bnotre principale contribution\b/gi, 'la principale contribution')
      .replace(/\bnotre contribution\b/gi, 'la contribution')
      .replace(/\bnotre étude\b/gi, 'cette étude');
  }
  return text
    .replace(/\bWe recruited\b/g, 'The authors recruited')
    .replace(/\bWe paired\b/g, 'The authors paired')
    .replace(/\bwe evaluate\b/gi, 'the study evaluates')
    .replace(/\bOur proposed\b/g, 'The proposed')
    .replace(/\bour study\b/gi, 'the study')
    .replace(/\bour protocol\b/gi, 'the protocol');
}

function buildEnhancedSummary(
  style: EnhanceReadingStyle,
  title: string,
  authors: string,
  year: string,
  highlights: string[],
  methodsSummary: string,
  findingsSummary: string,
  limitationsSummary: string,
  lang: 'fr' | 'en'
): string {
  const lead = highlights[0] ?? findingsSummary;
  const second = highlights[1] ?? methodsSummary;
  const third = highlights[2] ?? limitationsSummary;

  switch (style) {
    case 'one_liner':
      return lang === 'fr' ? `En une phrase : ${lead}` : `One-liner: ${lead}`;

    case 'bulleted':
      return highlights.map((h) => `• ${h}`).join('\n');

    case 'school':
      return lang === 'fr'
        ? `En termes simples, ce document (« ${title} ») montre l'essentiel suivant : ${lead} Pour le vérifier, l'équipe a suivi cette démarche : ${methodsSummary} Point de vigilance à retenir : ${limitationsSummary}`
        : `In plain words, this paper ("${title}") explores a clear question: ${lead} To test this, the researchers used this approach: ${methodsSummary} One important caveat to keep in mind: ${limitationsSummary}`;

    case 'general':
      return lang === 'fr'
        ? `${lead} ${second} Ce travail rappelle également une nuance utile : ${limitationsSummary}`
        : `${lead} ${second} The study also notes a practical caveat: ${limitationsSummary}`;

    case 'undergrad':
      return lang === 'fr'
        ? `Objectif & apport : ${lead}\n\nDémarche : ${methodsSummary}\n\nRésultat principal : ${findingsSummary}\n\nLimites : ${limitationsSummary}`
        : `Objective & Contribution: ${lead}\n\nApproach: ${methodsSummary}\n\nMain Finding: ${findingsSummary}\n\nLimitations: ${limitationsSummary}`;

    case 'researcher':
    default:
      return lang === 'fr'
        ? `[Synthèse chercheur — ${authors}, ${year}]\n• Apport central : ${lead}\n• Protocole : ${methodsSummary}\n• Résultats empiriques : ${findingsSummary}\n• Discussion / Portée : ${third}\n• Limites & pistes futures : ${limitationsSummary}`
        : `[Researcher Digest — ${authors}, ${year}]\n• Core Contribution: ${lead}\n• Methodology: ${methodsSummary}\n• Empirical Findings: ${findingsSummary}\n• Scope & Positioning: ${third}\n• Limitations & Future Work: ${limitationsSummary}`;
  }
}

function buildStudyQaCards(
  title: string,
  keyConcepts: KeyConceptItem[],
  methodsSummary: string,
  findingsSummary: string,
  limitationsSummary: string,
  comparativeClaims: ComparativeClaim[],
  lang: 'fr' | 'en'
): StudyQaCard[] {
  const cards: StudyQaCard[] = [];

  cards.push({
    id: 'qa-method',
    category: 'Méthode',
    question:
      lang === 'fr'
        ? `Quel protocole méthodologique est employé dans « ${title.slice(0, 68)} » ?`
        : `What methodology is used in "${title.slice(0, 68)}"?`,
    answer: methodsSummary,
  });

  cards.push({
    id: 'qa-finding',
    category: 'Résultat',
    question:
      lang === 'fr'
        ? 'Quels sont les principaux résultats quantitatifs ou empiriques de l’étude ?'
        : 'What are the primary quantitative or empirical findings of the study?',
    answer: findingsSummary,
  });

  cards.push({
    id: 'qa-limit',
    category: 'Limite',
    question:
      lang === 'fr'
        ? 'Quelles limites méthodologiques ou pistes futures les auteurs identifient-ils ?'
        : 'What methodological limitations or future directions do the authors identify?',
    answer: limitationsSummary,
  });

  if (comparativeClaims[0]) {
    cards.push({
      id: 'qa-comp',
      category: 'Comparaison',
      question:
        lang === 'fr'
          ? 'Comment cette étude se positionne-t-elle par rapport aux travaux antérieurs ?'
          : 'How does this study compare with prior published literature?',
      answer: comparativeClaims[0].sentence,
    });
  }

  for (const concept of keyConcepts.slice(0, 3)) {
    cards.push({
      id: `qa-c-${cards.length + 1}`,
      category: 'Concept',
      question:
        lang === 'fr'
          ? `Définissez ou contextualisez le concept clé : « ${concept.term} ».`
          : `Define or contextualize the key concept: "${concept.term}".`,
      answer: concept.definition,
    });
  }

  return cards;
}

export function generateScholarcyFlashcard(
  rawInput: string,
  options: ScholarcyAnalyzeOptions,
  folder = 'Général',
  meta?: { sourceFormat?: string; sourceUrl?: string }
): ScholarcyFlashcard {
  const sourceText = rawInput.trim();
  const lang = detectLanguage(sourceText, 'fr');
  const { title, authors, year } = extractDocumentMetadata(sourceText, lang);
  const words = tokenizeWords(sourceText);
  const wordCount = words.length;
  const estimatedReadingMinutes = Math.max(1, Math.round(wordCount / 200));

  const sections = parseDocumentSections(sourceText, lang);
  const indexedSentences = indexSentencesWithOffsets(sourceText, sections);
  const wordFreq = buildWordFrequencies(indexedSentences, lang);

  const scored = indexedSentences.map((s) => ({
    ...s,
    score: scoreSentenceSalience(s, wordFreq, options.focusTopics, lang),
  }));

  const transformVoice = (txt: string) =>
    options.thirdPerson ? adaptTextToThirdPerson(txt, lang) : txt;

  // Robo-Highlighter / Spotlight items first so Highlights can link directly to Spotlight IDs
  const spotlight: SpotlightItem[] = [];
  for (const s of scored) {
    const cls = classifySpotlightSentence(s, lang);
    if (!cls) continue;
    spotlight.push({
      id: `spot-${spotlight.length + 1}`,
      category: cls.category,
      sentence: s.text,
      section: s.sectionTitle,
      start: s.start,
      end: s.end,
      score: s.score,
      cueMatched: cls.cue,
    });
  }
  const topSpotlight = [...spotlight]
    .sort((a, b) => b.score - a.score)
    .slice(0, 20)
    .sort((a, b) => a.start - b.start);

  // Top Highlights with exact full-text offsets for 1-click Jump Straight to Source
  const highlightCount = Math.max(3, Math.min(10, options.highlightCount || 5));
  const topScored = [...scored]
    .sort((a, b) => b.score - a.score)
    .slice(0, highlightCount)
    .sort((a, b) => a.start - b.start);

  const highlightEntries: HighlightEntry[] = topScored.map((s) => {
    const matchingSpot = topSpotlight.find((sp) => sp.start === s.start);
    return {
      text: transformVoice(s.text),
      section: s.sectionTitle,
      start: s.start,
      end: s.end,
      spotlightId: matchingSpot?.id,
    };
  });
  const highlights = highlightEntries.map((h) => h.text);

  const sectionSummaries: StructuredSectionSummary[] = sections
    .filter((s) => s.canonicalType !== 'references')
    .map((sec) => {
      const secSentences = scored.filter((s) => s.sectionTitle === sec.title);
      const topSec = [...secSentences]
        .sort((a, b) => b.score - a.score)
        .slice(0, 2)
        .sort((a, b) => a.start - b.start)
        .map((s) => transformVoice(s.text));

      return {
        sectionTitle: sec.title,
        canonicalType: sec.canonicalType as StructuredSectionSummary['canonicalType'],
        summary: topSec.join(' ') || sec.content.slice(0, 240),
        keySentences: topSec,
        wordCount: tokenizeWords(sec.content).length,
        startOffset: sec.contentOffset,
      };
    });

  const findSectionText = (
    types: StructuredSectionSummary['canonicalType'][],
    fallbackCat: HighlightCategory
  ) => {
    const matched = sectionSummaries.find((s) => types.includes(s.canonicalType));
    if (matched?.summary) return matched.summary;
    const spot = scored.find(
      (s) => classifySpotlightSentence(s, lang)?.category === fallbackCat
    );
    return spot
      ? transformVoice(spot.text)
      : lang === 'fr'
      ? 'Non détaillé explicitement dans cet extrait.'
      : 'Not explicitly detailed in this excerpt.';
  };

  const methodsSummary = findSectionText(['methods'], 'method');
  const findingsSummary = findSectionText(['results', 'abstract'], 'finding');
  const limitationsSummary = findSectionText(['limitations'], 'limitation');

  const keyConcepts = extractKeyConcepts(sourceText, indexedSentences, lang);
  const comparativeClaims = extractComparativeClaims(indexedSentences, lang);
  const { references, inTextCitations } = extractReferencesAndCitations(sections);
  const tablesAndFigures = options.extractTablesAndFigures
    ? extractTablesAndFigures(sourceText)
    : [];
  const { studyDesign, qualityScore, signals, sampleSizeDetected, metricsDetected } =
    evaluateResearchQuality(sourceText, sections, references, inTextCitations, lang);

  const abstractLead =
    sectionSummaries.find((s) => s.canonicalType === 'abstract')?.keySentences[0] ??
    highlights[0] ??
    '';
  const resultLead =
    sectionSummaries.find((s) => s.canonicalType === 'results')?.keySentences[0] ??
    highlights[1] ??
    '';
  const limitLead =
    sectionSummaries.find((s) => s.canonicalType === 'limitations')?.keySentences[0] ?? '';

  const synopsis = transformVoice(
    [...new Set([abstractLead, resultLead, limitLead].filter(Boolean))].join(' ') ||
      highlights.slice(0, 2).join(' ')
  );

  const enhancedSummary = buildEnhancedSummary(
    options.readingStyle,
    title,
    authors,
    year,
    highlights,
    methodsSummary,
    findingsSummary,
    limitationsSummary,
    lang
  );

  const firstAuthor = authors.split(',')[0]?.trim() || authors;
  const literatureReviewSnippet =
    lang === 'fr'
      ? `Dans leur étude (${studyDesign.toLowerCase()}) consacrée à « ${title} », ${firstAuthor} (${year}) s'appuient sur un échantillon (${sampleSizeDetected}). ${findingsSummary} Toutefois, les auteurs signalent plusieurs limites : ${limitationsSummary}`
      : `In their ${studyDesign.toLowerCase()} on "${title}", ${firstAuthor} (${year}) examine ${sampleSizeDetected}. ${findingsSummary} Nevertheless, the authors highlight important limitations: ${limitationsSummary}`;

  const studyCards = buildStudyQaCards(
    title,
    keyConcepts,
    methodsSummary,
    findingsSummary,
    limitationsSummary,
    comparativeClaims,
    lang
  );

  const summaryWords = tokenizeWords(synopsis + ' ' + highlights.join(' ')).length;
  const timeSavedPct =
    wordCount > 40
      ? Math.max(25, Math.min(88, Math.round((1 - summaryWords / Math.max(wordCount, 1)) * 100)))
      : 45;

  return {
    id: `card-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toLocaleDateString('fr-FR'),
    sourceFormat: meta?.sourceFormat ?? 'md',
    sourceUrl: meta?.sourceUrl,
    title,
    authors,
    year,
    language: lang,
    sourceText,
    wordCount,
    estimatedReadingMinutes,
    timeSavedPct,
    readingStyle: options.readingStyle,
    focusTopics: options.focusTopics,
    synopsis,
    enhancedSummary,
    literatureReviewSnippet,
    highlights,
    highlightEntries,
    keyConcepts,
    sections: sectionSummaries,
    studyCards,
    spotlight: topSpotlight,
    comparativeClaims,
    studyDesign,
    qualityScore,
    qualitySignals: signals,
    sampleSizeDetected,
    metricsDetected,
    limitationsSummary,
    methodsSummary,
    findingsSummary,
    references,
    inTextCitations,
    tablesAndFigures,
    notes: '',
    folder,
    engineUsed: 'local',
  };
}

/**
 * Side-by-Side Cross-Study Comparison engine across 2 or more Scholarcy Flashcards.
 */
export function compareStudies(cards: ScholarcyFlashcard[]): StudyComparisonReport {
  if (cards.length === 0) {
    return {
      cards: [],
      sharedConcepts: [],
      uniqueConceptsByCard: {},
      avgQualityScore: 0,
      highestQualityCardId: '',
      synthesisNarrative: '',
    };
  }

  // Normalize concepts to find conceptual overlaps across studies
  const conceptSets = cards.map(
    (c) => new Set(c.keyConcepts.map((k) => k.term.toLowerCase().split('(')[0].trim()))
  );
  const termCounts = new Map<string, number>();
  for (const s of conceptSets) {
    for (const term of s) {
      termCounts.set(term, (termCounts.get(term) ?? 0) + 1);
    }
  }

  const sharedConcepts = [...termCounts.entries()]
    .filter(([, count]) => count >= 2)
    .map(([term]) => term.charAt(0).toUpperCase() + term.slice(1));

  const uniqueConceptsByCard: Record<string, string[]> = {};
  cards.forEach((c, idx) => {
    const others = new Set(
      conceptSets.flatMap((s, i) => (i === idx ? [] : [...s]))
    );
    uniqueConceptsByCard[c.id] = c.keyConcepts
      .filter((k) => !others.has(k.term.toLowerCase().split('(')[0].trim()))
      .slice(0, 4)
      .map((k) => k.term);
  });

  const avgQualityScore = Math.round(
    cards.reduce((acc, c) => acc + c.qualityScore, 0) / cards.length
  );
  const highest = [...cards].sort((a, b) => b.qualityScore - a.qualityScore)[0];

  const synthesisNarrative = [
    `Comparaison transversale de ${cards.length} études (qualité moyenne : ${avgQualityScore}/100).`,
    `L'étude présentant le niveau de rigueur méthodologique le plus élevé est « ${highest.title} » (${highest.authors}, ${highest.year} — ${highest.qualityScore}/100, ${highest.sampleSizeDetected}).`,
    sharedConcepts.length > 0
      ? `Thèmes communs identifiés : ${sharedConcepts.join(', ')}.`
      : `Ces études couvrent des axes thématiques distincts mais complémentaires (${cards.map((c) => c.studyDesign).join(' vs ')}).`,
    ...cards.map(
      (c, i) =>
        `${i + 1}. ${c.authors} (${c.year}) [${c.studyDesign} · ${c.sampleSizeDetected}] : ${c.findingsSummary}`
    ),
  ].join('\n\n');

  return {
    cards,
    sharedConcepts,
    uniqueConceptsByCard,
    avgQualityScore,
    highestQualityCardId: highest.id,
    synthesisNarrative,
  };
}
