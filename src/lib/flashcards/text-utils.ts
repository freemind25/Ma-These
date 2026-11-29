// ═══════════════════════════════════════════════════════════════
// Flashcards Scholarcy — Utilitaires texte (tokenisation, langue)
// Port clean-room du moteur scholarcy.
// ═══════════════════════════════════════════════════════════════

const ALL_INVISIBLE_REGEX = /[\u200B\u200C\u200D\u2060\uFEFF\u00AD]/g;

const FRENCH_DETECT_STOPWORDS = new Set([
  'le', 'la', 'les', 'un', 'une', 'des', 'du', 'de', 'au', 'aux', 'et', 'ou', 'en',
  'dans', 'par', 'pour', 'sur', 'avec', 'sans', 'sous', 'ce', 'cet', 'cette', 'ces',
  'qui', 'que', 'dont', 'est', 'sont', 'être', 'avoir', 'ont', 'nous', 'vous', 'mais',
  'donc', 'ainsi', 'afin', 'selon', 'entre', 'plus', 'aussi', 'notre', 'étude', 'méthode',
]);

const ENGLISH_DETECT_STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'into', 'is', 'are', 'was', 'were', 'be', 'been', 'have', 'has', 'had',
  'this', 'that', 'these', 'those', 'we', 'our', 'they', 'their', 'which', 'who',
  'study', 'paper', 'results', 'methods', 'however', 'therefore', 'across', 'using',
]);

export function tokenizeWords(text: string): string[] {
  const clean = text.replace(ALL_INVISIBLE_REGEX, '');
  const matches = clean
    .toLowerCase()
    .match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu);
  return matches ? matches : [];
}

export function detectLanguage(text: string, fallback: 'fr' | 'en' = 'fr'): 'fr' | 'en' {
  const clean = text.replace(ALL_INVISIBLE_REGEX, '');
  const tokens = tokenizeWords(clean);
  if (tokens.length < 5) return fallback;

  let frHits = 0;
  let enHits = 0;
  for (const t of tokens) {
    if (FRENCH_DETECT_STOPWORDS.has(t)) frHits++;
    if (ENGLISH_DETECT_STOPWORDS.has(t)) enHits++;
  }
  if (frHits === enHits) return fallback;
  return frHits > enHits ? 'fr' : 'en';
}
