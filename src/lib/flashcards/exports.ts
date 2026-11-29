// ═══════════════════════════════════════════════════════════════
// Flashcards Scholarcy — Exports Markdown / BibTeX / RIS / CSV
// Port clean-room des exporteurs scholarcy, adaptés ThesisFrame.
// ═══════════════════════════════════════════════════════════════

import type { ScholarcyAnalyzeOptions, ScholarcyFlashcard } from './types';

const READING_STYLE_PROMPTS: Record<ScholarcyAnalyzeOptions['readingStyle'], string> = {
  one_liner: 'une seule phrase ultra-synthétique capturant apport et résultat principal',
  bulleted: 'une liste à puces concise et structurée',
  school: 'un langage accessible niveau lycée / vulgarisation claire',
  general: 'un résumé fluide grand public averti',
  undergrad: 'une fiche structurée niveau Licence / Master (Objectif, Méthode, Résultats, Limites)',
  researcher: 'une synthèse approfondie niveau chercheur avec nuances méthodologiques et portée scientifique',
};

/**
 * Compilateur de prompt Scholarcy pour l'enrichissement LLM optionnel
 * (rôle / tâche / format uniquement — savoir métier hors knowledge-core).
 */
export function compileScholarcyLlmPrompt(
  sourceText: string,
  options: ScholarcyAnalyzeOptions
): string {
  const focusBlock =
    options.focusTopics.length > 0
      ? `THÈMES PRIORITAIRES (Specific Topics) : ${options.focusTopics.join(', ')}\n`
      : '';

  return `Tu es un assistant d'analyse scientifique structurée (architecture Scholarcy Flashcard).
Analyse l'article suivant dans sa langue d'origine sans jamais inventer de citation, de statistique ou de référence absente du texte.

STYLE DE LECTURE DEMANDÉ (Enhance) : ${READING_STYLE_PROMPTS[options.readingStyle]}
PERSPECTIVE : ${options.thirdPerson ? 'Troisième personne académique ("les auteurs montrent...")' : 'Fidèle au texte source'}
NOMBRE DE POINTS CLÉS (Highlights) : ${options.highlightCount}
${focusBlock}
Produis une fiche structurée en Markdown avec les sections exactes :
1. **Synopsis** (synthèse narrative prête pour une revue de littérature)
2. **Points clés (Highlights)** (${options.highlightCount} puces factuelles vérifiables)
3. **Méthodologie & Échantillon**
4. **Analyse Comparative** (comment l'étude confirme, prolonge ou contredit les travaux cités)
5. **Limites & Travaux futurs**

=== TEXTE SOURCE ===
${sourceText.trim()}`;
}

/**
 * Export d'une flashcard en Markdown (Obsidian / Notion / Roam ready).
 */
export function exportFlashcardMarkdown(card: ScholarcyFlashcard): string {
  const frontmatter = [
    '---',
    `title: "${card.title.replace(/"/g, '\\"')}"`,
    `authors: "${card.authors.replace(/"/g, '\\"')}"`,
    `year: "${card.year}"`,
    `folder: "${card.folder}"`,
    `quality_score: ${card.qualityScore}`,
    `sample_size: "${card.sampleSizeDetected}"`,
    `tags: [scholarcy-flashcard, thesisframe]`,
    '---',
  ].join('\n');

  const conceptsMd =
    card.keyConcepts.length > 0
      ? card.keyConcepts
          .map((c) => `- **${c.term}** (×${c.frequency}) — ${c.definition} ([Wikipedia](${c.wikipediaUrl}))`)
          .join('\n')
      : '- Aucun concept extrait';

  const highlightsMd = card.highlights.map((h) => `- ${h}`).join('\n');

  const comparativeMd =
    card.comparativeClaims.length > 0
      ? card.comparativeClaims
          .map((c) => `- **[${c.relation.toUpperCase()}]** ${c.sentence}`)
          .join('\n')
      : '- Aucune comparaison explicite détectée.';

  const refsMd =
    card.references.length > 0
      ? card.references
          .map(
            (r, i) =>
              `${i + 1}. ${r.raw}${r.openAccessUrl ? ` — [Accès libre](${r.openAccessUrl})` : ''}`
          )
          .join('\n')
      : '- Aucune référence bibliographique complète extraite.';

  const notesBlock = card.notes.trim()
    ? `\n## Notes personnelles\n${card.notes.trim()}\n`
    : '';

  return `${frontmatter}

# ${card.title}
> **Auteurs :** ${card.authors} (${card.year}) · **Score qualité :** ${card.qualityScore}/100 · **Échantillon :** ${card.sampleSizeDetected}

## Synopsis
${card.synopsis}

## Résumé calibré (${card.readingStyle})
${card.enhancedSummary}

## Points clés (Highlights)
${highlightsMd}

## Concepts clés & Glossaire
${conceptsMd}

## Méthodologie
${card.methodsSummary}

## Résultats majeurs
${card.findingsSummary}

## Analyse comparative
${comparativeMd}

## Limites & Travaux futurs
${card.limitationsSummary}

## Extrait prêt pour revue de littérature
${card.literatureReviewSnippet}
${notesBlock}
## Références extraites
${refsMd}
`;
}

/**
 * Export flashcard + citations extraites en BibTeX (.bib pour Zotero, Mendeley, LaTeX).
 */
export function exportReferencesBibTeX(card: ScholarcyFlashcard): string {
  const entries: string[] = [];

  const mainKey =
    (card.authors
      .split(/[,\s]+/)[0]
      ?.toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z]/g, '') || 'paper') + card.year;

  entries.push(
    `@article{${mainKey},
  author  = {${card.authors}},
  title   = {${card.title}},
  year    = {${card.year}},
  note    = {Synthèse générée par ThesisFrame × Scholarcy (Qualité ${card.qualityScore}/100)}
}`
  );

  for (const ref of card.references) {
    const lines = [
      `@article{${ref.citationKey},`,
      `  author  = {${ref.authors}},`,
      `  title   = {${ref.title}},`,
      `  year    = {${ref.year}},`,
    ];
    if (ref.doi) lines.push(`  doi     = {${ref.doi}},`);
    if (ref.arxivId) lines.push(`  eprint  = {${ref.arxivId}},`);
    lines.push('}');
    entries.push(lines.join('\n'));
  }

  return entries.join('\n\n') + '\n';
}

/**
 * Export flashcard + citations extraites en RIS (.ris pour EndNote, Zotero, Mendeley).
 */
export function exportReferencesRIS(card: ScholarcyFlashcard): string {
  const blocks: string[] = [];

  const buildRisBlock = (
    title: string,
    authors: string,
    year: string,
    abstractText?: string,
    doi?: string,
    url?: string
  ) => {
    const lines = ['TY  - JOUR', `TI  - ${title}`];
    for (const au of authors.split(/,|&|\band\b|\bet\b/).map((s) => s.trim()).filter(Boolean)) {
      lines.push(`AU  - ${au}`);
    }
    if (year && year !== 'n.d.') lines.push(`PY  - ${year}`);
    if (abstractText) lines.push(`AB  - ${abstractText.replace(/\s+/g, ' ')}`);
    if (doi) lines.push(`DO  - ${doi}`);
    if (url) lines.push(`UR  - ${url}`);
    lines.push('ER  - ');
    return lines.join('\n');
  };

  blocks.push(buildRisBlock(card.title, card.authors, card.year, card.synopsis));

  for (const ref of card.references) {
    blocks.push(
      buildRisBlock(ref.title, ref.authors, ref.year, undefined, ref.doi, ref.openAccessUrl ?? ref.scholarUrl)
    );
  }

  return blocks.join('\n\n') + '\n';
}

/**
 * Export d'une matrice de synthèse de littérature multi-articles en CSV
 * UTF-8 BOM (Excel-ready).
 */
export function exportLiteratureMatrixCSV(cards: ScholarcyFlashcard[]): string {
  const escapeCsv = (val: string | number) => {
    const s = String(val ?? '').replace(/\r?\n/g, ' ').replace(/"/g, '""');
    return `"${s}"`;
  };

  const headers = [
    'Titre',
    'Auteurs',
    'Année',
    'Dossier',
    'Langue',
    'Score Qualité (/100)',
    'Échantillon',
    'Métriques détectées',
    'Concepts clés',
    'Méthodologie',
    'Résultats clés',
    'Analyse comparative',
    'Limites',
    'Notes personnelles',
  ];

  const rows = cards.map((c) => [
    c.title,
    c.authors,
    c.year,
    c.folder,
    c.language.toUpperCase(),
    c.qualityScore,
    c.sampleSizeDetected,
    c.metricsDetected.join(' ; '),
    c.keyConcepts.slice(0, 5).map((k) => k.term).join(' ; '),
    c.methodsSummary,
    c.findingsSummary,
    c.comparativeClaims.map((x) => `[${x.relation}] ${x.sentence}`).join(' | '),
    c.limitationsSummary,
    c.notes,
  ]);

  const csvBody = [
    headers.map(escapeCsv).join(';'),
    ...rows.map((r) => r.map(escapeCsv).join(';')),
  ].join('\n');

  // BOM UTF-8 pour que Microsoft Excel affiche correctement les accents français
  return '\uFEFF' + csvBody;
}

/**
 * Synthèse comparative multi-articles prête pour une revue de littérature.
 */
export function buildLibrarySynthesis(cards: ScholarcyFlashcard[]): string {
  return [
    `Synthèse comparative de la littérature (${cards.length} études)`,
    '',
    ...cards.map((c, i) => `${i + 1}. ${c.literatureReviewSnippet}`),
  ].join('\n\n');
}
