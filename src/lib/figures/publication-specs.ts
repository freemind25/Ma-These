// ═══════════════════════════════════════════════════════════════
// Ma Thèse — Normes de publication des figures scientifiques
//
// Référentiel de contraintes éditoriales par journal (largeur de
// colonne en mm, DPI minimal, taille de police minimale), palette
// Okabe-Ito (sûre pour les daltoniens), standards DPI par type de
// figure, seuils de la boucle qualité à seuil (juge IA 0-10) et
// validateur de conformité.
//
// NOTE : valeurs indicatives — vérifier les guidelines à jour de
// chaque éditeur avant soumission (elles évoluent régulièrement).
// ═══════════════════════════════════════════════════════════════

// ── Note de prudence (exportée pour affichage UI) ───────────────
export const JOURNAL_SPECS_NOTE =
  "Valeurs indicatives — vérifier les guidelines à jour.";

// ── Spécifications par journal ──────────────────────────────────

export interface JournalFigureSpec {
  id: string;
  label: string;
  singleMm: number;
  doubleMm: number;
  dpiMin: number;
  fontMinPt: number;
  notes: string;
}

export const JOURNAL_FIGURE_SPECS: Record<string, JournalFigureSpec> = {
  nature: {
    id: "nature",
    label: "Nature",
    singleMm: 89,
    doubleMm: 183,
    dpiMin: 300,
    fontMinPt: 7,
    notes:
      "Colonne simple 89 mm, pleine largeur 183 mm. Polices sans-serif recommandées (Arial/Helvetica). " +
      JOURNAL_SPECS_NOTE,
  },
  science: {
    id: "science",
    label: "Science",
    singleMm: 55,
    doubleMm: 175,
    dpiMin: 300,
    fontMinPt: 6,
    notes:
      "Colonne étroite (55 mm) : concevoir les figures pour cette largeur, l'équipe graphique recompose souvent les figures. " +
      JOURNAL_SPECS_NOTE,
  },
  cell: {
    id: "cell",
    label: "Cell",
    singleMm: 85,
    doubleMm: 183,
    dpiMin: 300,
    fontMinPt: 7,
    notes:
      "Cell Press : 85 mm (1 colonne) / 183 mm (2 colonnes), hauteurs libres dans une page de 247 mm. " +
      JOURNAL_SPECS_NOTE,
  },
  ieee: {
    id: "ieee",
    label: "IEEE",
    singleMm: 88,
    doubleMm: 182,
    dpiMin: 300,
    fontMinPt: 8,
    notes:
      "Colonne IEEE 88 mm (3,5 in), pleine largeur 182 mm (7,16 in). Figures vectorielles (PDF/EPS) recommandées. " +
      JOURNAL_SPECS_NOTE,
  },
  plos: {
    id: "plos",
    label: "PLOS",
    singleMm: 83,
    doubleMm: 173,
    dpiMin: 300,
    fontMinPt: 8,
    notes:
      "Dimensions vérifiées à la soumission : 83 mm (1 colonne) / 173 mm (2 colonnes), hauteur max 247 mm. " +
      JOURNAL_SPECS_NOTE,
  },
  elsevier: {
    id: "elsevier",
    label: "Elsevier",
    singleMm: 90,
    doubleMm: 190,
    dpiMin: 300,
    fontMinPt: 7,
    notes:
      "La plupart des revues Elsevier : 90 mm (colonne simple) / 190 mm (pleine largeur). " +
      JOURNAL_SPECS_NOTE,
  },
  acm: {
    id: "acm",
    label: "ACM",
    singleMm: 84,
    doubleMm: 178,
    dpiMin: 300,
    fontMinPt: 9,
    notes:
      "Format ACM (sigconf) : colonne 84 mm, pleine largeur 178 mm. Vectoriel fortement recommandé. " +
      JOURNAL_SPECS_NOTE,
  },
  "theses-fr": {
    id: "theses-fr",
    label: "Thèse FR (A4)",
    singleMm: 130,
    doubleMm: 160,
    dpiMin: 300,
    fontMinPt: 9,
    notes:
      "Page A4 française : bloc de texte ~130 mm, pleine largeur avec marges réduites ~160 mm. Pas de contrainte éditeur stricte, rester lisible à l'impression. " +
      JOURNAL_SPECS_NOTE,
  },
  generic: {
    id: "generic",
    label: "Générique",
    singleMm: 100,
    doubleMm: 170,
    dpiMin: 300,
    fontMinPt: 8,
    notes:
      "Réglages par défaut pour tout document sans norme précise (rapport, poster interne, dépôt générique). " +
      JOURNAL_SPECS_NOTE,
  },
};

// ── Palette Okabe-Ito (daltonisme-safe, 8 couleurs) ─────────────

export interface OkabeItoColor {
  name: string;
  hex: string;
}

export const OKABE_ITO_PALETTE: OkabeItoColor[] = [
  { name: "Noir", hex: "#000000" },
  { name: "Orange", hex: "#E69F00" },
  { name: "Bleu ciel", hex: "#56B4E9" },
  { name: "Vert", hex: "#009E73" },
  { name: "Jaune", hex: "#F0E442" },
  { name: "Bleu", hex: "#0072B2" },
  { name: "Vermillon", hex: "#D55E00" },
  { name: "Rose", hex: "#CC79A7" },
];

// ── Standards DPI par type de figure ────────────────────────────

export const DPI_STANDARDS = {
  lineArt: 1200,
  grayscale: 600,
  photo: 300,
} as const;

export const DPI_STANDARDS_LABELS: Record<keyof typeof DPI_STANDARDS, string> = {
  lineArt: "Art au trait (graphiques, courbes, schémas vectoriels)",
  grayscale: "Niveaux de gris (images en demi-teinte)",
  photo: "Photographie / image en tons continus",
};

// ── Boucle qualité à seuil : seuils par contexte documentaire ───

export type FigureQualityContext =
  | "poster"
  | "thesis"
  | "preprint"
  | "journal"
  | "default";

export const FIGURE_QUALITY_THRESHOLDS: Record<FigureQualityContext, number> = {
  poster: 7.0,
  thesis: 7.0,
  preprint: 7.5,
  journal: 8.0,
  default: 7.5,
};

// ── Largeur recommandée ─────────────────────────────────────────

/** Largeur recommandée en mm pour un journal et une mise en page donnés (null si inconnu). */
export function recommendWidthMm(
  journalId: string,
  layout: "single" | "double"
): number | null {
  const spec = JOURNAL_FIGURE_SPECS[journalId];
  if (!spec) return null;
  return layout === "single" ? spec.singleMm : spec.doubleMm;
}

// ── Validateur de conformité ────────────────────────────────────

export interface FigureSpecInput {
  journalId: string;
  layout: "single" | "double";
  dpi: number;
  fontPt: number;
  usesJpeg: boolean;
  colorCount?: number;
}

export interface FigureSpecValidation {
  ok: boolean;
  warnings: string[];
  recommendedMm: number | null;
}

/**
 * Valide une figure contre les normes du journal sélectionné.
 * Retourne `ok` (aucun avertissement), la liste des avertissements en
 * français et la largeur recommandée en mm (null si journal inconnu).
 */
export function validateFigureSpec(input: FigureSpecInput): FigureSpecValidation {
  const spec = JOURNAL_FIGURE_SPECS[input.journalId];
  const warnings: string[] = [];
  const recommendedMm = recommendWidthMm(input.journalId, input.layout);

  if (spec) {
    if (input.dpi < spec.dpiMin) {
      warnings.push(
        `Résolution ${input.dpi} DPI inférieure au minimum recommandé (${spec.dpiMin} DPI pour ${spec.label})`
      );
    }
    if (input.fontPt < spec.fontMinPt) {
      warnings.push(
        `Police ${input.fontPt} pt trop petite (minimum ${spec.fontMinPt} pt à taille finale d'impression)`
      );
    }
  }

  if (input.usesJpeg) {
    warnings.push(
      "Jamais de JPEG pour une figure scientifique (artefacts de compression) — privilégier SVG, PNG ou TIFF"
    );
  }

  if (typeof input.colorCount === "number" && input.colorCount > 8) {
    warnings.push(
      "Plus de 8 couleurs : envisager la palette Okabe-Ito (sûre pour daltoniens)"
    );
  }

  return { ok: warnings.length === 0, warnings, recommendedMm };
}
