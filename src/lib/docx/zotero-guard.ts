// ═══════════════════════════════════════════════════════════════
// Gardien Zotero/Mendeley pour DOCX — bibliothèque pure (zéro
// dépendance). Analyse le XML OOXML d'un document Word pour
// détecter les caractères de champ (w:fldChar begin/separate/end)
// et les instructions de citation ADDIN (ZOTERO_ITEM, MENDELEY,
// ZOTERO_BIBL). Un champ « begin » sans « end » (orphelin) corrompt
// le DOCX dès la première édition : le rapport sert de verdict
// safeToEdit avant toute modification du fichier.
// ═══════════════════════════════════════════════════════════════

export interface DocxCitationField {
  kind: "zotero" | "mendeley" | "bibliographie" | "autre";
  /** Instruction de champ concaténée (tous les fragments w:instrText). */
  instruction: string;
  /** false si le champ n'a jamais été refermé (begin sans end). */
  complete: boolean;
  /** Position du caractère de champ « begin » dans la chaîne XML source. */
  offset: number;
}

export interface ZoteroGuardReport {
  zoteroFields: number;
  mendeleyFields: number;
  bibliographyFields: number;
  totalFields: number;
  orphaned: DocxCitationField[];
  safeToEdit: boolean;
  issues: string[];
}

export interface ZoteroAuditLog {
  checkedAt: string;
  source: string;
  sizeBytes?: number;
  report: ZoteroGuardReport;
}

/**
 * Un seul passage ordonné sur le XML : capte soit un w:fldChar
 * (attributs capturés pour lire w:fldCharType), soit un fragment
 * w:instrText (contenu capturé). Couvre les balises auto-fermées
 * (<w:fldChar .../>) et non auto-fermées (<w:fldChar ...></w:fldChar>).
 */
const FIELD_TOKEN_RE =
  /<w:fldChar\b([^>]*?)(?:\/>|>\s*<\/w:fldChar>)|<w:instrText\b[^>]*>([\s\S]*?)<\/w:instrText>/g;

const FLD_CHAR_TYPE_RE = /w:fldCharType\s*=\s*"([^"]*)"/;

/** Décodage des entités XML les plus courantes dans les instructions. */
function decodeXmlEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, dec: string) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** Classification insensible à la casse d'une instruction de champ. */
function classifyInstruction(instruction: string): DocxCitationField["kind"] {
  const normalized = instruction.toUpperCase();
  if (normalized.includes("ZOTERO_ITEM")) return "zotero";
  if (normalized.includes("ADDIN MENDELEY") || normalized.includes("MENDELEY_CITED")) {
    return "mendeley";
  }
  if (normalized.includes("ZOTERO_BIBL")) return "bibliographie";
  return "autre";
}

interface OpenFieldState {
  startOffset: number;
  instrParts: string[];
}

/**
 * Analyse un XML OOXML (word/document.xml, footnotes.xml, endnotes.xml…)
 * et produit le rapport du gardien. Les fragments w:instrText situés
 * entre begin et end (avant comme après separate) sont concaténés ;
 * tout champ encore ouvert en fin de document est signalé orphelin.
 */
export function analyzeOfficeXml(xml: string): ZoteroGuardReport {
  const fields: DocxCitationField[] = [];
  // Pile pour tolérer d'éventuels champs imbriqués ; le sommet reçoit
  // les fragments d'instruction rencontrés.
  const openFields: OpenFieldState[] = [];

  FIELD_TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = FIELD_TOKEN_RE.exec(xml)) !== null) {
    const offset = match.index;
    const fldCharAttrs = match[1];
    const instrContent = match[2];

    if (fldCharAttrs !== undefined) {
      const typeMatch = FLD_CHAR_TYPE_RE.exec(fldCharAttrs);
      const fldType = (typeMatch ? typeMatch[1] : "").toLowerCase();

      if (fldType === "begin") {
        openFields.push({ startOffset: offset, instrParts: [] });
      } else if (fldType === "separate") {
        // separate sans begin : suivi quand même — un separate sans
        // end devient orphelin lui aussi.
        if (openFields.length === 0) {
          openFields.push({ startOffset: offset, instrParts: [] });
        }
      } else if (fldType === "end") {
        const open = openFields.pop();
        if (open) {
          const instruction = decodeXmlEntities(open.instrParts.join("")).trim();
          fields.push({
            kind: classifyInstruction(instruction),
            instruction,
            complete: true,
            offset: open.startOffset,
          });
        }
        // end sans begin : ignoré (XML déjà incohérent, rien à suivre).
      }
    } else if (instrContent !== undefined && openFields.length > 0) {
      openFields[openFields.length - 1].instrParts.push(instrContent);
    }
  }

  // Champs restés ouverts jusqu'à la fin du document = orphelins.
  for (const open of openFields) {
    const instruction = decodeXmlEntities(open.instrParts.join("")).trim();
    fields.push({
      kind: classifyInstruction(instruction),
      instruction,
      complete: false,
      offset: open.startOffset,
    });
  }

  fields.sort((a, b) => a.offset - b.offset);

  const orphaned = fields.filter((field) => !field.complete);
  const zoteroFields = fields.filter((f) => f.kind === "zotero").length;
  const mendeleyFields = fields.filter((f) => f.kind === "mendeley").length;
  const bibliographyFields = fields.filter((f) => f.kind === "bibliographie").length;

  const issues: string[] = [];
  if (orphaned.length > 0) {
    issues.push(
      `${orphaned.length} champ(s) de citation orphelin(s) : un begin sans end corrompt le DOCX à l'édition`
    );
  }
  if ((zoteroFields > 0 || mendeleyFields > 0) && bibliographyFields === 0) {
    issues.push(
      "Citations Zotero/Mendeley détectées sans champ de bibliographie ZOTERO_BIBL — la bibliographie ne se mettra pas à jour"
    );
  }
  if (fields.length === 0) {
    issues.push(
      "Aucun champ Word détecté (citations en texte brut ? les field codes sont déjà perdus)"
    );
  }

  return {
    zoteroFields,
    mendeleyFields,
    bibliographyFields,
    totalFields: fields.length,
    orphaned,
    safeToEdit: orphaned.length === 0,
    issues,
  };
}

/**
 * Fusionne plusieurs rapports (une entrée par partie Word du DOCX) :
 * compteurs sommés, listes orphaned/issues concaténées, verdict sûr
 * uniquement si toutes les parties sont sûres.
 */
export function mergeGuardReports(reports: ZoteroGuardReport[]): ZoteroGuardReport {
  const orphaned: DocxCitationField[] = [];
  const issues: string[] = [];
  let zoteroFields = 0;
  let mendeleyFields = 0;
  let bibliographyFields = 0;
  let totalFields = 0;

  for (const report of reports) {
    zoteroFields += report.zoteroFields;
    mendeleyFields += report.mendeleyFields;
    bibliographyFields += report.bibliographyFields;
    totalFields += report.totalFields;
    orphaned.push(...report.orphaned);
    issues.push(...report.issues);
  }

  return {
    zoteroFields,
    mendeleyFields,
    bibliographyFields,
    totalFields,
    orphaned,
    safeToEdit: reports.every((report) => report.safeToEdit) && orphaned.length === 0,
    issues,
  };
}

/** Journal d'audit horodaté (traçabilité avant retouche d'un DOCX). */
export function buildAuditLog(
  source: string,
  sizeBytes: number | null,
  report: ZoteroGuardReport
): ZoteroAuditLog {
  return {
    checkedAt: new Date().toISOString(),
    source,
    sizeBytes: sizeBytes === null ? undefined : sizeBytes,
    report,
  };
}
