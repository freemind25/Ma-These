// ═══════════════════════════════════════════════════════════════
// Flashcards Scholarcy — Exports Office (v2) : Word .docx OOXML
// (jszip) et Excel .xlsx 3 onglets + deck Anki + CSV par tableau.
// Port clean-room côté serveur (Buffer) — jszip déjà dépendance
// du dépôt (paper2code). Objet distinct des voies export thèse
// (src/app/api/export-docx : chapitres/notes de thèse).
// Correction clean-room : ligne corrompue de la source (l.332)
// réécrite dans exportSingleTableCsv. cf. spec § S14/S15
// ═══════════════════════════════════════════════════════════════

import type { CitationStyle, ScholarcyFlashcard } from './types';
import { buildFormattedBibliography, CITATION_STYLES } from './bibliography-formatter';

function escapeXml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function docParagraph(text: string, style?: 'Title' | 'Heading1' | 'Heading2' | 'Quote'): string {
  const clean = escapeXml(text);
  const pStyle =
    style === 'Title'
      ? '<w:pPr><w:spacing w:after="160"/></w:pPr>'
      : style === 'Heading1'
        ? '<w:pPr><w:spacing w:before="240" w:after="100"/></w:pPr>'
        : style === 'Heading2'
          ? '<w:pPr><w:spacing w:before="160" w:after="80"/></w:pPr>'
          : style === 'Quote'
            ? '<w:pPr><w:ind w:left="480"/><w:spacing w:after="120"/></w:pPr>'
            : '<w:pPr><w:spacing w:after="100"/></w:pPr>';

  const rPr =
    style === 'Title'
      ? '<w:rPr><w:b/><w:color w:val="0F766E"/><w:sz w:val="34"/></w:rPr>'
      : style === 'Heading1'
        ? '<w:rPr><w:b/><w:color w:val="14171A"/><w:sz w:val="26"/></w:rPr>'
        : style === 'Heading2'
          ? '<w:rPr><w:b/><w:color w:val="0F766E"/><w:sz w:val="22"/></w:rPr>'
          : style === 'Quote'
            ? '<w:rPr><w:i/><w:color w:val="4B525A"/><w:sz w:val="20"/></w:rPr>'
            : '<w:rPr><w:sz w:val="21"/></w:rPr>';

  return `<w:p>${pStyle}<w:r>${rPr}<w:t xml:space="preserve">${clean}</w:t></w:r></w:p>`;
}

export interface WordDocxOptions {
  includeFlashcards: boolean;
  annotatedBib: boolean;
  includeCitedRefs: boolean;
}

/**
 * Génère un document Word (.docx) OOXML authentique contenant
 * 1..N fiches + bibliographie entièrement formatée
 * (APA / MLA / Chicago / Harvard / IEEE / Vancouver).
 */
export async function generateWordDocxBuffer(
  cards: ScholarcyFlashcard[],
  bibStyle: CitationStyle,
  options: WordDocxOptions
): Promise<Buffer> {
  const paragraphs: string[] = [];
  const styleLabel = CITATION_STYLES.find((s) => s.value === bibStyle)?.label ?? bibStyle;

  paragraphs.push(
    docParagraph(
      options.includeFlashcards
        ? `Synthèse & Bibliographie Scholarcy (${cards.length} article${cards.length > 1 ? 's' : ''})`
        : `Bibliographie formatée (${styleLabel})`,
      'Title'
    )
  );
  paragraphs.push(
    docParagraph(
      `Généré par Flashcards Scholarcy (ThesisFrame) le ${new Date().toLocaleDateString('fr-FR')} · Style bibliographique : ${styleLabel}`,
      'Quote'
    )
  );

  if (options.includeFlashcards) {
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      paragraphs.push(docParagraph(`${i + 1}. ${c.title}`, 'Heading1'));
      paragraphs.push(
        docParagraph(
          `Auteurs : ${c.authors} (${c.year}) | Plan d'étude : ${c.studyDesign} | Échantillon : ${c.sampleSizeDetected} | Qualité : ${c.qualityScore}/100`,
          'Quote'
        )
      );
      paragraphs.push(docParagraph('Synopsis', 'Heading2'));
      paragraphs.push(docParagraph(c.synopsis));

      paragraphs.push(docParagraph('Points clés (Highlights)', 'Heading2'));
      for (const h of c.highlights) {
        paragraphs.push(docParagraph(`• ${h}`));
      }

      paragraphs.push(docParagraph('Méthodologie & Résultats', 'Heading2'));
      paragraphs.push(docParagraph(`Méthodologie : ${c.methodsSummary}`));
      paragraphs.push(docParagraph(`Résultats : ${c.findingsSummary}`));

      if (c.comparativeClaims.length > 0) {
        paragraphs.push(docParagraph('Analyse comparative', 'Heading2'));
        for (const cmp of c.comparativeClaims) {
          paragraphs.push(docParagraph(`• [${cmp.relation.toUpperCase()}] ${cmp.sentence}`));
        }
      }

      paragraphs.push(docParagraph('Limites & Travaux futurs', 'Heading2'));
      paragraphs.push(docParagraph(c.limitationsSummary));

      if (c.notes.trim()) {
        paragraphs.push(docParagraph('Notes personnelles', 'Heading2'));
        paragraphs.push(docParagraph(c.notes.trim(), 'Quote'));
      }
    }
  }

  // Bibliographie entièrement formatée
  const bib = buildFormattedBibliography(cards, bibStyle, {
    includeCitedReferences: options.includeCitedRefs,
    annotated: options.annotatedBib,
  });

  paragraphs.push(docParagraph(`Bibliographie (${styleLabel})`, 'Heading1'));
  for (const entry of bib.entries) {
    paragraphs.push(docParagraph(entry.citation));
    if (entry.annotation) {
      paragraphs.push(docParagraph(`Annotation : ${entry.annotation}`, 'Quote'));
    }
  }

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${paragraphs.join('\n    ')}
    <w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>
  </w:body>
</w:document>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  zip.file('[Content_Types].xml', contentTypesXml);
  zip.file('_rels/.rels', relsXml);
  zip.file('word/document.xml', documentXml);

  return zip.generateAsync({ type: 'nodebuffer', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

function colLetter(idx: number): string {
  let s = '';
  let n = idx + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function buildWorksheetXml(rows: (string | number)[][]): string {
  const xmlRows = rows
    .map((row, rIdx) => {
      const cells = row
        .map((val, cIdx) => {
          const ref = `${colLetter(cIdx)}${rIdx + 1}`;
          if (typeof val === 'number' && Number.isFinite(val)) {
            return `<c r="${ref}"><v>${val}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(
            String(val ?? '')
          )}</t></is></c>`;
        })
        .join('');
      return `<row r="${rIdx + 1}">${cells}</row>`;
    })
    .join('\n    ');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
    ${xmlRows}
  </sheetData>
</worksheet>`;
}

/**
 * Génère un classeur Excel (.xlsx) multi-onglets :
 * - Onglet 1 : Matrice_Litterature (synthèse côte-à-côte multi-articles)
 * - Onglet 2 : Bibliographie (références consolidées, formatées)
 * - Onglet 3 : Concepts_Cles (concepts extraits de toutes les études)
 */
export async function generateExcelXlsxBuffer(
  cards: ScholarcyFlashcard[],
  bibStyle: CitationStyle = 'apa7'
): Promise<Buffer> {
  // Onglet 1 : matrice de synthèse de littérature
  const matrixRows: (string | number)[][] = [
    [
      'Titre',
      'Auteurs',
      'Année',
      'Dossier',
      'Format',
      'Plan d\u2019étude',
      'Score Qualité (/100)',
      'Échantillon',
      'Métriques clés',
      'Méthodologie',
      'Résultats majeurs',
      'Analyse comparative',
      'Limites',
      'Notes personnelles',
    ],
    ...cards.map((c) => [
      c.title,
      c.authors,
      c.year,
      c.folder,
      (c.sourceFormat ?? 'md').toUpperCase(),
      c.studyDesign ?? '—',
      c.qualityScore,
      c.sampleSizeDetected,
      c.metricsDetected.join(' ; '),
      c.methodsSummary,
      c.findingsSummary,
      c.comparativeClaims.map((x) => `[${x.relation}] ${x.sentence}`).join(' | '),
      c.limitationsSummary,
      c.notes,
    ]),
  ];

  // Onglet 2 : bibliographie consolidée formatée
  const bib = buildFormattedBibliography(cards, bibStyle, {
    includeCitedReferences: true,
    annotated: true,
  });
  const bibRows: (string | number)[][] = [
    ['N°', 'Référence formatée', 'Annotation / Synthèse'],
    ...bib.entries.map((e, i) => [i + 1, e.citation, e.annotation ?? '']),
  ];

  // Onglet 3 : concepts clés transverses
  const conceptRows: (string | number)[][] = [
    ['Concept / Terme', 'Acronyme', 'Fréquence', 'Étude', 'Lien Wikipédia'],
    ...cards.flatMap((c) =>
      c.keyConcepts.map((k) => [
        k.term,
        k.isAcronym ? 'Oui' : 'Non',
        k.frequency,
        c.title,
        k.wikipediaUrl,
      ])
    ),
  ];

  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
  );
  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Matrice_Litterature" sheetId="1" r:id="rId1"/>
    <sheet name="Bibliographie" sheetId="2" r:id="rId2"/>
    <sheet name="Concepts_Cles" sheetId="3" r:id="rId3"/>
  </sheets>
</workbook>`
  );
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>
</Relationships>`
  );
  zip.file('xl/worksheets/sheet1.xml', buildWorksheetXml(matrixRows));
  zip.file('xl/worksheets/sheet2.xml', buildWorksheetXml(bibRows));
  zip.file('xl/worksheets/sheet3.xml', buildWorksheetXml(conceptRows));

  return zip.generateAsync({
    type: 'nodebuffer',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

/**
 * Génère un deck Anki prêt à importer (.tsv) à partir d'1..N fiches.
 */
export function exportAnkiStudyDeckTsv(cards: ScholarcyFlashcard[]): string {
  const clean = (s: string) => s.replace(/[\t\r\n]+/g, ' ').trim();
  const rows: string[] = [];
  for (const c of cards) {
    for (const qa of c.studyCards ?? []) {
      rows.push(
        `${clean(`[${qa.category}] ${qa.question}`)}\t${clean(qa.answer)}\t${clean(
          `scholarcy ${c.folder.replace(/\s+/g, '_')}`
        )}`
      );
    }
  }
  return rows.join('\n') + '\n';
}

/**
 * Exporte un tableau extrait d'une fiche en CSV UTF-8 BOM (Excel-friendly).
 */
export function exportSingleTableCsv(headers: string[], rows: string[][]): string {
  const esc = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return (
    '\uFEFF' + [headers.map(esc).join(';'), ...rows.map((r) => r.map(esc).join(';'))].join('\n')
  );
}
