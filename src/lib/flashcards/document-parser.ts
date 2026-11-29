// ═══════════════════════════════════════════════════════════════
// Flashcards Scholarcy — Parseur de documents multi-formats (v2)
// Port clean-room épuré : formats NON couverts par la chaîne
// article-imports (pptx, tex, html/xml, bib, ris, md/txt).
// PDF et DOCX sont volontairement ABSENTS : ils réutilisent
// src/lib/articles/extraction.ts (extractPdf/extractDocx) via
// la route import-file — zéro duplication (spec § S16).
// Correction clean-room : 2 lignes corrompues dans la source
// (scholarcyExport.ts l.285, documentParser.ts l.125) réécrites.
// ═══════════════════════════════════════════════════════════════

export interface ParsedDocumentItem {
  filename: string;
  format: string;
  text: string;
  sourceUrl?: string;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

/**
 * Extrait le texte structuré diapositive par diapositive d'un buffer .pptx.
 */
export async function parsePptxBuffer(buffer: ArrayBuffer): Promise<string> {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(buffer);
  const slidePaths = Object.keys(zip.files)
    .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
      const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
      return na - nb;
    });

  if (slidePaths.length === 0) {
    throw new Error('Fichier PPTX invalide (aucune diapositive trouvée).');
  }

  const sections: string[] = [];
  for (let i = 0; i < slidePaths.length; i++) {
    const xml = await zip.file(slidePaths[i])?.async('string');
    if (!xml) continue;
    const paras = [...xml.matchAll(/<a:p\b[\s\S]*?<\/a:p>/g)]
      .map((pm) =>
        [...pm[0].matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)]
          .map((t) => decodeXmlEntities(t[1]))
          .join('')
          .trim()
      )
      .filter(Boolean);

    if (paras.length === 0) continue;
    const heading = i === 0 ? `# ${paras[0]}` : `## Diapositive ${i + 1} : ${paras[0]}`;
    sections.push([heading, ...paras.slice(1)].join('\n'));
  }

  return sections.join('\n\n').trim();
}

/**
 * Convertit HTML / XML / JATS académique en Markdown propre
 * (titres, tableaux, listes conservés).
 */
export function parseHtmlToMarkdown(html: string): string {
  let cleaned = html
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[\s\S]*?<\/style>/gi, '')
    .replace(/<nav\b[\s\S]*?<\/nav>/gi, '')
    .replace(/<footer\b[\s\S]*?<\/footer>/gi, '')
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, '');

  const titleMatch = cleaned.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const titleText = titleMatch ? decodeXmlEntities(titleMatch[1].replace(/\s+/g, ' ').trim()) : '';

  // Préférer <article> ou <main> si présents
  const mainMatch =
    cleaned.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i) ??
    cleaned.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) ??
    cleaned.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  if (mainMatch) cleaned = mainMatch[1];

  // Tableaux HTML → Markdown
  cleaned = cleaned.replace(/<table\b[^>]*>([\s\S]*?)<\/table>/gi, (_, tblInner: string) => {
    const rows = [...tblInner.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((rm) =>
      [...rm[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((cm) =>
        decodeXmlEntities(cm[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
      )
    );
    if (rows.length < 2) return '';
    const cols = Math.max(...rows.map((r) => r.length));
    const fmt = (r: string[]) =>
      `| ${Array.from({ length: cols }, (_, i) => r[i] ?? '').join(' | ')} |`;
    return (
      '\n\n' +
      [fmt(rows[0]), `| ${Array.from({ length: cols }, () => '---').join(' | ')} |`, ...rows.slice(1).map(fmt)].join(
        '\n'
      ) +
      '\n\n'
    );
  });

  // Titres & blocs
  cleaned = cleaned
    .replace(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi, '\n# $1\n')
    .replace(/<h[2-4]\b[^>]*>([\s\S]*?)<\/h[2-4]>/gi, '\n## $1\n')
    .replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, '\n- $1')
    .replace(/<(?:p|div|section|blockquote|br)\b[^>]*>/gi, '\n')
    .replace(/<\/(?:p|div|section|blockquote)>/gi, '\n')
    .replace(/<[^>]+>/g, '');

  let text = decodeXmlEntities(cleaned)
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l, i, arr) => l.length > 0 || (i > 0 && arr[i - 1].length > 0))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (titleText && !text.startsWith('# ')) {
    text = `# ${titleText}\n\n${text}`;
  }
  return text;
}

/**
 * Normalise un document LaTeX (.tex) en Markdown titré en
 * conservant les maths et les \cite{}.
 */
export function parseLatexToStructuredText(tex: string): string {
  return tex
    .replace(/(^|[^\\])%.*$/gm, '$1') // strip comments
    .replace(/\\documentclass(?:\[[^\]]*\])?\{[^}]*\}/g, '')
    .replace(/\\usepackage(?:\[[^\]]*\])?\{[^}]*\}/g, '')
    .replace(/\\begin\{document\}|\\end\{document\}|\\maketitle/g, '')
    .replace(/\\title\{([^}]+)\}/g, '# $1\n')
    .replace(/\\author\{([^}]+)\}/g, 'Auteurs : $1\n')
    .replace(/\\begin\{abstract\}/g, '\n## Abstract\n')
    .replace(/\\end\{abstract\}/g, '\n')
    .replace(/\\section\*?\{([^}]+)\}/g, '\n## $1\n')
    .replace(/\\subsection\*?\{([^}]+)\}/g, '\n### $1\n')
    .replace(/\\textbf\{([^}]+)\}/g, '$1')
    .replace(/\\emph\{([^}]+)\}|\\textit\{([^}]+)\}/g, '$1$2')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Parse un fichier BibTeX multi-entrées (.bib Zotero/Mendeley) en
 * pseudo-articles individuels pour l'import en lot.
 */
export function parseBibTeXBatch(bibContent: string): ParsedDocumentItem[] {
  const entries = bibContent.split(/(?=@\w+\s*\{)/g).filter((e) => e.trim().startsWith('@'));
  const items: ParsedDocumentItem[] = [];

  for (const entry of entries) {
    const field = (name: string) => {
      const m = entry.match(new RegExp(`\\b${name}\\s*=\\s*(?:\\{([\\s\\S]*?)\\}|"([^"]*)")`, 'i'));
      return (m?.[1] ?? m?.[2] ?? '').replace(/\s+/g, ' ').trim();
    };
    const title = field('title');
    if (!title) continue;
    const author = field('author') || 'Auteur(s) non spécifié(s)';
    const year = field('year') || String(new Date().getFullYear());
    const abstract = field('abstract') || field('note') || `Notice importée depuis BibTeX (${title}).`;
    const journal = field('journal') || field('booktitle');
    const doi = field('doi');
    const url = field('url');

    const text = [
      `# ${title}`,
      `Authors: ${author} (${year})`,
      '',
      '## Abstract',
      abstract,
      journal ? `\n## Publication\nPublished in ${journal}.${doi ? ` doi:${doi}` : ''}` : '',
      `\n## References\n1. ${author} (${year}). ${title}.${journal ? ` ${journal}.` : ''}${doi ? ` doi:${doi}` : ''}`,
    ]
      .filter(Boolean)
      .join('\n');

    items.push({
      filename: `${title.slice(0, 40)}.bib`,
      format: 'bib',
      text,
      sourceUrl: url || (doi ? `https://doi.org/${doi}` : undefined),
    });
  }
  return items;
}

/**
 * Parse un fichier RIS multi-entrées (.ris Zotero/EndNote) en
 * documents individuels pour l'import en lot.
 */
export function parseRisBatch(risContent: string): ParsedDocumentItem[] {
  const records = risContent.split(/\nER\s*-\s*/i).filter((r) => /TI\s*-|T1\s*-/i.test(r));
  const items: ParsedDocumentItem[] = [];

  for (const rec of records) {
    const lines = rec.split(/\r?\n/);
    const getAll = (tags: string[]) =>
      lines
        .filter((l) => tags.some((t) => new RegExp(`^${t}\\s*-\\s*`, 'i').test(l)))
        .map((l) => l.replace(/^[A-Z0-9]{2}\s*-\s*/i, '').trim())
        .filter(Boolean);

    const title = getAll(['TI', 'T1'])[0];
    if (!title) continue;
    const authors = getAll(['AU', 'A1']).join(', ') || 'Unspecified author(s)';
    const year = (getAll(['PY', 'Y1'])[0] ?? '').slice(0, 4) || String(new Date().getFullYear());
    const abstract = getAll(['AB', 'N2']).join(' ') || `Imported RIS record for ${title}.`;
    const doi = getAll(['DO'])[0];
    const url = getAll(['UR'])[0];

    const text = [
      `# ${title}`,
      `Authors: ${authors} (${year})`,
      '',
      '## Abstract',
      abstract,
      `\n## References\n1. ${authors} (${year}). ${title}.${doi ? ` doi:${doi}` : ''}`,
    ].join('\n');

    items.push({
      filename: `${title.slice(0, 40)}.ris`,
      format: 'ris',
      text,
      sourceUrl: url || (doi ? `https://doi.org/${doi}` : undefined),
    });
  }

  return items;
}

/** Extensions gérées DIRECTEMENT par ce parseur (hors pdf/docx). */
export const DIRECT_PARSE_EXTENSIONS = ['pptx', 'tex', 'latex', 'html', 'htm', 'xml', 'md', 'txt', 'bib', 'bibtex', 'ris'];

/**
 * Parse un fichier uploadé (texte brut ou buffer pptx) en 1..N
 * documents analysables. pdf/docx → lever vers extraction.ts côté
 * route (voir /api/flashcards/import-file).
 */
export async function parseDirectFile(
  filename: string,
  buffer: ArrayBuffer | null,
  rawText: string
): Promise<ParsedDocumentItem[]> {
  const ext = filename.split('.').pop()?.toLowerCase() ?? 'txt';

  if (ext === 'pptx' && buffer) {
    const text = await parsePptxBuffer(buffer);
    return [{ filename, format: 'pptx', text }];
  }

  if (ext === 'bib' || ext === 'bibtex') {
    const batch = parseBibTeXBatch(rawText);
    return batch.length > 0 ? batch : [{ filename, format: 'bib', text: rawText }];
  }

  if (ext === 'ris') {
    const batch = parseRisBatch(rawText);
    return batch.length > 0 ? batch : [{ filename, format: 'ris', text: rawText }];
  }

  if (ext === 'html' || ext === 'htm' || ext === 'xml') {
    return [{ filename, format: ext, text: parseHtmlToMarkdown(rawText) }];
  }

  if (ext === 'tex' || ext === 'latex') {
    return [{ filename, format: 'tex', text: parseLatexToStructuredText(rawText) }];
  }

  return [{ filename, format: ext === 'md' ? 'md' : 'txt', text: rawText }];
}
