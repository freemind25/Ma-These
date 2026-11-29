// ═══════════════════════════════════════════════════════════════
// Flashcards Scholarcy — Bibliographie 1-clic (v2)
// Port clean-room du formateur de citations (6 styles + annotée),
// scoped au module flashcards : opère sur les références EXTRAITES
// des articles analysés (ExtractedReference), distinct de la voie
// export thèse (src/lib/apa-format.ts, modèle Prisma Reference).
// cf. specs/flashcards-scholarcy/spec.md § S13
// ═══════════════════════════════════════════════════════════════

import type { CitationStyle, ExtractedReference, ScholarcyFlashcard } from './types';

export const CITATION_STYLES: { value: CitationStyle; label: string; desc: string }[] = [
  { value: 'apa7', label: 'APA 7e éd.', desc: 'Sciences sociales, psychologie, éducation' },
  { value: 'mla9', label: 'MLA 9e éd.', desc: 'Lettres & sciences humaines' },
  { value: 'chicago', label: 'Chicago 17e', desc: 'Histoire, édition & essais' },
  { value: 'harvard', label: 'Harvard', desc: 'Gestion, droit & multidisciplinaire' },
  { value: 'ieee', label: 'IEEE', desc: 'Informatique, IA & ingénierie' },
  { value: 'vancouver', label: 'Vancouver', desc: 'Médecine & sciences biomédicales' },
];

export interface BibItem {
  authors: string;
  year: string;
  title: string;
  venue?: string;
  doi?: string;
  arxivId?: string;
  annotation?: string;
}

function cleanEndingPeriod(s: string): string {
  return s.trim().replace(/\.+$/, '');
}

function formatSingleEntry(item: BibItem, style: CitationStyle, index: number): string {
  const authors = cleanEndingPeriod(item.authors || 'Auteur inconnu');
  const year = item.year || 'n.d.';
  const title = cleanEndingPeriod(item.title || 'Sans titre');
  const venue = item.venue ? cleanEndingPeriod(item.venue) : '';
  const locator = item.doi
    ? `https://doi.org/${item.doi}`
    : item.arxivId
      ? `https://arxiv.org/abs/${item.arxivId}`
      : '';

  switch (style) {
    case 'apa7':
      return `${authors} (${year}). ${title}.${venue ? ` ${venue}.` : ''}${locator ? ` ${locator}` : ''}`;

    case 'mla9':
      return `${authors}. "${title}."${venue ? ` ${venue},` : ''} ${year}.${locator ? ` ${locator}.` : ''}`;

    case 'chicago':
      return `${authors}. ${year}. "${title}."${venue ? ` ${venue}.` : ''}${locator ? ` ${locator}.` : ''}`;

    case 'harvard':
      return `${authors} (${year}) '${title}',${venue ? ` ${venue}.` : ''}${locator ? ` Disponible sur : ${locator}.` : ''}`;

    case 'ieee':
      return `[${index + 1}] ${authors}, "${title},"${venue ? ` ${venue},` : ''} ${year}.${item.doi ? ` doi: ${item.doi}.` : locator ? ` [En ligne]. Disponible : ${locator}` : ''}`;

    case 'vancouver':
      return `${index + 1}. ${authors}. ${title}.${venue ? ` ${venue}.` : ''} ${year}.${item.doi ? ` doi:${item.doi}` : ''}`;
  }
}

/**
 * Construit une bibliographie complète, dédupliquée, triée
 * (alphabétique, ou numérique pour IEEE/Vancouver) à partir d'une
 * ou plusieurs flashcards — avec option bibliographie annotée.
 */
export function buildFormattedBibliography(
  cards: ScholarcyFlashcard[],
  style: CitationStyle,
  options: { includeCitedReferences: boolean; annotated: boolean }
): { entries: { citation: string; annotation?: string }[]; plainText: string } {
  const seen = new Set<string>();
  const rawItems: BibItem[] = [];

  const pushUnique = (item: BibItem) => {
    const key = `${item.title.toLowerCase().slice(0, 48)}::${item.year}`;
    if (seen.has(key)) return;
    seen.add(key);
    rawItems.push(item);
  };

  for (const card of cards) {
    pushUnique({
      authors: card.authors,
      year: card.year,
      title: card.title,
      annotation: options.annotated
        ? `${card.synopsis} (Échantillon : ${card.sampleSizeDetected} · Score qualité : ${card.qualityScore}/100.)`
        : undefined,
    });

    if (options.includeCitedReferences) {
      for (const ref of card.references as ExtractedReference[]) {
        pushUnique({
          authors: ref.authors,
          year: ref.year,
          title: ref.title,
          venue: ref.venue,
          doi: ref.doi,
          arxivId: ref.arxivId,
        });
      }
    }
  }

  // Tri alphabétique par auteur pour les styles auteur-date
  if (style !== 'ieee' && style !== 'vancouver') {
    rawItems.sort((a, b) => a.authors.localeCompare(b.authors, 'fr'));
  }

  const entries = rawItems.map((item, idx) => ({
    citation: formatSingleEntry(item, style, idx),
    annotation: item.annotation,
  }));

  const plainText = entries
    .map((e) => (e.annotation ? `${e.citation}\n   Annotation : ${e.annotation}` : e.citation))
    .join('\n\n');

  return { entries, plainText };
}
