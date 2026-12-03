// ═══════════════════════════════════════════════════════════════
// Bibliothèque mathématique pure — vérification des hypothèses
// statistiques (TÂCHE 2-e) : normalité (Anderson-Darling, D'Agostino
// K²) + homogénéité des variances (Levene / Brown-Forsythe) +
// arbre de décision du test recommandé.
//
// 100 % déterministe : aucun appel IA, aucun réseau, aucune
// dépendance externe — uniquement des formules publiées :
//   - Fraction continue de la fonction beta incomplète :
//     Numerical Recipes in C, 3e éd., §6.4 (betai / betacf,
//     méthode de Lentz modifiée).
//   - Transformations de normalité : D'Agostino (1970) pour
//     l'asymétrie, Anscombe & Glynn (1983) pour l'aplatissement,
//     présentées dans D'Agostino, Belanger & D'Agostino (1990),
//     The American Statistician 44(4), 307-311 (mêmes formules
//     que scipy.stats.skewtest / kurtosistest).
//   - Anderson-Darling : Anderson & Darling (1954) ; correction
//     A2* et p-values polynomiales : Stephens (1974) / D'Agostino
//     & Stephens (1986), ch. 4 « Tests for the normal distribution ».
//   - Φ via erf : Abramowitz & Stegun 7.1.26 (|ε| ≤ 1,5·10⁻⁷).
//   - Levene / Brown-Forsythe : Brown & Forsythe (1974).
// ═══════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════
// Statistiques descriptives de base
// ═══════════════════════════════════════════════════════════════

/** Moyenne arithmétique (NaN si tableau vide). */
export function mean(values: number[]): number {
  if (values.length === 0) return NaN;
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

/** Variance d'échantillon (dénominateur n − 1) ; NaN si n < 2. */
export function variance(values: number[]): number {
  const n = values.length;
  if (n < 2) return NaN;
  const m = mean(values);
  let ss = 0;
  for (const v of values) ss += (v - m) * (v - m);
  return ss / (n - 1);
}

/** Écart-type d'échantillon (racine de la variance non biaisée). */
export function sd(values: number[]): number {
  const v = variance(values);
  return Number.isFinite(v) ? Math.sqrt(v) : NaN;
}

/** Médiane (moyenne des deux valeurs centrales si n pair). */
export function median(values: number[]): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

// ═══════════════════════════════════════════════════════════════
// Fonctions spéciales : log Γ, beta incomplète régularisée, F, χ²
// ═══════════════════════════════════════════════════════════════

/** Coefficients de Lanczos (g = 7, n = 9) — précision ~1e-15. */
const LANCZOS_COEFFS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028,
  771.32342877765313, -176.61502916214059, 12.507343278686905,
  -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
];
const LANCZOS_G = 7;

/** log Γ(x) — approximation de Lanczos (avec réflexion si x < 0.5). */
function logGamma(x: number): number {
  if (x < 0.5) {
    // Réflexion : Γ(x)·Γ(1−x) = π / sin(πx)
    return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x);
  }
  const z = x - 1;
  const t = z + LANCZOS_G + 0.5;
  let a = LANCZOS_COEFFS[0];
  for (let i = 1; i < LANCZOS_COEFFS.length; i++) {
    a += LANCZOS_COEFFS[i] / (z + i);
  }
  return (
    0.5 * Math.log(2 * Math.PI) +
    (z + 0.5) * Math.log(t) -
    t +
    Math.log(a)
  );
}

const MAX_BETACF_ITERATIONS = 300;
const BETACF_EPS = 3e-16;
/** Garde-fou contre les divisions par zéro (Numerical Recipes FPMIN). */
const FPMIN = 1e-300;

/**
 * Fraction continue de la fonction beta incomplète — méthode de
 * Lentz modifiée (Numerical Recipes in C, 3e éd., §6.4, betacf).
 */
function betacf(x: number, a: number, b: number): number {
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= MAX_BETACF_ITERATIONS; m++) {
    const m2 = 2 * m;
    // Pair : aa = m(b−m)x / ((qam+m2)(a+m2))
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    // Impair : aa = −(a+m)(qab+m)x / ((a+m2)(qap+m2))
    aa = -((a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < BETACF_EPS) break;
  }
  return h;
}

/**
 * Fonction beta incomplète régularisée I_x(a, b) = B_x(a,b)/B(a,b),
 * par la méthode standard de Numerical Recipes (betai) : facteur de
 * normalisation exponentiel + fraction continue, avec symétrie
 * x → 1 − x pour accélérer la convergence quand x est grand.
 */
export function ibeta(x: number, a: number, b: number): number {
  if (Number.isNaN(x) || Number.isNaN(a) || Number.isNaN(b)) return NaN;
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  if (a <= 0 || b <= 0) return NaN;
  // Facteur de normalisation : x^a (1−x)^b / B(a, b)
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) +
      a * Math.log(x) + b * Math.log(1 - x)
  );
  if (x < (a + 1) / (a + b + 2)) {
    // Fraction continue utilisée directement
    return (bt * betacf(x, a, b)) / a;
  }
  // Symétrie : I_x(a,b) = 1 − I_{1−x}(b,a)
  return 1 - (bt * betacf(1 - x, b, a)) / b;
}

/**
 * Fonction de répartition de la loi F de Fisher-Snedecor :
 * P(F ≤ f) = I_x(df1/2, df2/2) avec x = df1·f / (df1·f + df2).
 */
export function fCdf(f: number, df1: number, df2: number): number {
  if (Number.isNaN(f) || f <= 0) return 0;
  const x = (df1 * f) / (df1 * f + df2);
  return ibeta(x, df1 / 2, df2 / 2);
}

/**
 * Survie du khi-deux à 2 degrés de liberté : P(X > x) = e^(−x/2)
 * (formule exacte — le χ² à 2 ddl est une exponentielle de paramètre 1/2).
 */
export function chiSquare2Sf(x: number): number {
  if (Number.isNaN(x)) return NaN;
  if (x <= 0) return 1;
  if (!Number.isFinite(x)) return 0;
  return Math.exp(-x / 2);
}

// ═══════════════════════════════════════════════════════════════
// Normalité — test de D'Agostino-Pearson K² (skewness + kurtosis)
// ═══════════════════════════════════════════════════════════════

/**
 * Test de D'Agostino-Pearson : K² = Zs² + Zk² où Zs est la
 * transformation standardisée de l'asymétrie (transform en racine
 * carrée de D'Agostino, 1970) et Zk celle de l'aplatissement
 * (transform en racine cubique d'Anscombe & Glynn, 1983, telle que
 * publiée dans D'Agostino, Belanger & D'Agostino, 1990 — mêmes
 * formules que scipy.stats.skewtest / kurtosistest). Sous H0 de
 * normalité, K² suit approximativement un χ² à 2 ddl.
 *
 * Remarques : les deux transformations requièrent n > 3 ; la
 * transformation de l'asymétrie n'est définie que si W² > 1 (soit
 * n ≥ 8, comme pour scipy) et celle de l'aplatissement si
 * √β1 > 0. En dessous de ces bornes, la composante concernée est
 * omise (0) — K² se réduit à l'autre composante — et les données
 * constantes (variance nulle) donnent K² = 0, p = 1 (test non
 * applicable). La prudence pour n < 8 est signalée par la note du
 * rapport global.
 */
export function dagostinoK2(values: number[]): {
  K2: number;
  pValue: number;
  skewness: number;
  kurtosis: number;
  n: number;
} {
  const n = values.length;
  const m = mean(values);

  // Moments centrés (dénominateur n) : m2, m3, m4
  let m2 = 0;
  let m3 = 0;
  let m4 = 0;
  for (const v of values) {
    const d = v - m;
    const d2 = d * d;
    m2 += d2;
    m3 += d2 * d;
    m4 += d2 * d2;
  }
  m2 /= n;
  m3 /= n;
  m4 /= n;

  // Cas dégénéré : données constantes ou n insuffisant
  if (!Number.isFinite(m2) || m2 <= 0) {
    return { K2: 0, pValue: 1, skewness: 0, kurtosis: 0, n };
  }

  // g1 : asymétrie d'échantillon (estimateur biaisé m3 / m2^(3/2))
  const g1 = m3 / Math.pow(m2, 1.5);
  // b2 : aplatissement non centré (m4 / m2²) ; G2 : excès ajusté
  const b2 = m4 / (m2 * m2);
  const G2 =
    n > 3
      ? ((n + 1) * b2 - 3 * (n - 1)) / ((n - 2) * (n - 3))
      : NaN;

  // ── Zs : transformation de l'asymétrie (D'Agostino, 1970) ──
  // y = g1·√((n+1)(n+3) / (6(n−2))) ; β2 = paramètre de forme de la
  // loi de y ; W², δ, α ajustent la distribution ; la transformation
  // log·sinh (racine carrée) donne Zs ~ N(0,1). Valide si W² > 1
  // (n ≥ 8) ; composante omise sinon.
  let Zs = 0;
  if (n > 3) {
    const y = g1 * Math.sqrt(((n + 1) * (n + 3)) / (6 * (n - 2)));
    const beta2 =
      (3 * (n * n + 27 * n - 70) * (n + 1) * (n + 3)) /
      ((n - 2) * (n + 5) * (n + 7) * (n + 9));
    const W2 = -1 + Math.sqrt(2 * (beta2 - 1));
    if (Number.isFinite(W2) && W2 > 1) {
      const delta = 1 / Math.sqrt(0.5 * W2);
      const alphaSkew = Math.sqrt(2 / (W2 - 1));
      const u = y / alphaSkew;
      // arsinh(u) = ln(u + √(u² + 1))
      const z = delta * Math.log(u + Math.sqrt(u * u + 1));
      if (Number.isFinite(z)) Zs = z;
    }
  }

  // ── Zk : transformation de l'aplatissement (Anscombe-Glynn, 1983) ──
  // b2 est approximé par un χ² décalé/échelonné, puis la
  // transformation de Wilson-Hilferty (racine cubique) standardise :
  //   Zk = [1 − 2/(9A) − ((1 − 2/A) / (1 + x·√(2/(A−4))))^(1/3)]
  //        / √(2/(9A))
  // avec x = (b2 − E[b2]) / √Var[b2], E[b2] = 3(n−1)/(n+1),
  // Var[b2] = 24n(n−2)(n−3) / ((n+1)²(n+3)(n+5)).
  let Zk = 0;
  if (n > 3) {
    const E = (3 * (n - 1)) / (n + 1);
    const varB2 =
      (24 * n * (n - 2) * (n - 3)) /
      ((n + 1) * (n + 1) * (n + 3) * (n + 5));
    const xStd = (b2 - E) / Math.sqrt(varB2);
    // β1^(1/2) : paramètre de forme de la distribution de b2
    // (doit être strictement positif — négatif pour n = 4)
    const sqrtBeta1 =
      (6 * (n * n - 5 * n + 2)) / ((n + 7) * (n + 9)) *
      Math.sqrt((6 * (n + 3) * (n + 1)) / (n * (n - 2) * (n - 3)));
    if (Number.isFinite(sqrtBeta1) && sqrtBeta1 > 0) {
      const A =
        6 +
        (8 / sqrtBeta1) *
          (2 / sqrtBeta1 + Math.sqrt(1 + 4 / (sqrtBeta1 * sqrtBeta1)));
      const term1 = 1 - 2 / (9 * A);
      const denom = 1 + xStd * Math.sqrt(2 / (A - 4));
      // Racine cubique réelle (Math.cbrt gère les valeurs négatives)
      const term2 = Math.cbrt((1 - 2 / A) / denom);
      const z = (term1 - term2) / Math.sqrt(2 / (9 * A));
      if (Number.isFinite(z)) Zk = z;
    }
  }

  const K2 = Zs * Zs + Zk * Zk;
  const pValue = chiSquare2Sf(K2);
  return { K2, pValue, skewness: g1, kurtosis: G2, n };
}

// ═══════════════════════════════════════════════════════════════
// Normalité — test d'Anderson-Darling A² (paramètres estimés,
// correction A2* de Stephens)
// ═══════════════════════════════════════════════════════════════

/**
 * erf(x) — approximation rationnelle d'Abramowitz & Stegun 7.1.26
 * (erreur absolue maximale 1,5·10⁻⁷).
 */
function erfApprox(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const poly =
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t -
      0.284496736) *
      t +
      0.254829592) *
    t;
  return sign * (1 - poly * Math.exp(-ax * ax));
}

/** Φ(z) — fonction de répartition de la loi normale centrée réduite. */
function normalCdf(z: number): number {
  return 0.5 * (1 + erfApprox(z / Math.SQRT2));
}

/**
 * p-value d'Anderson-Darling pour la normalité — approximations
 * polynomiales par morceaux de D'Agostino & Stephens (1986, ch. 4),
 * exprimées en fonction de A2* = A2·(1 + 0.75/n + 2.25/n²).
 * Bornée à [0, 1] contre tout débordement numérique.
 */
function andersonDarlingPValue(a2star: number): number {
  let p: number;
  if (a2star >= 0.6) {
    p = Math.exp(1.2937 - 5.709 * a2star + 0.0186 * a2star * a2star);
  } else if (a2star > 0.34) {
    p = Math.exp(0.9177 - 4.279 * a2star - 1.38 * a2star * a2star);
  } else if (a2star > 0.2) {
    p = 1 - Math.exp(-8.318 + 42.796 * a2star - 59.938 * a2star * a2star);
  } else {
    p = 1 - Math.exp(-13.436 + 101.14 * a2star - 223.73 * a2star * a2star);
  }
  return Math.min(1, Math.max(0, p));
}

/**
 * Test d'Anderson-Darling de normalité : les données sont
 * standardisées (moyenne et écart-type d'échantillon), puis
 *   A2 = −n − (1/n)·Σᵢ (2i−1)·[ln Φ(zᵢ) + ln(1 − Φ(z_{n+1−i}))]
 * (i en ordre croissant). A2* corrige l'estimation des paramètres ;
 * la p-value n'est fournie que pour n ≥ 8 (Stephens 1974) — elle
 * vaut null sinon. Données constantes (écart-type nul) → NaN.
 */
export function andersonDarling(values: number[]): {
  A2: number;
  A2star: number;
  pValue: number | null;
  n: number;
} {
  const n = values.length;
  if (n < 2) return { A2: NaN, A2star: NaN, pValue: null, n };
  const m = mean(values);
  const s = sd(values);
  if (!Number.isFinite(s) || s === 0) {
    return { A2: NaN, A2star: NaN, pValue: null, n };
  }
  const sorted = [...values].sort((a, b) => a - b);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const zLow = (sorted[i] - m) / s; // z_i (ordre croissant)
    const zHigh = (sorted[n - 1 - i] - m) / s; // z_{n+1−i}
    sum +=
      (2 * (i + 1) - 1) *
      (Math.log(normalCdf(zLow)) + Math.log(1 - normalCdf(zHigh)));
  }
  const A2 = -n - sum / n;
  const A2star = A2 * (1 + 0.75 / n + 2.25 / (n * n));
  const pValue = n < 8 ? null : andersonDarlingPValue(A2star);
  return { A2, A2star, pValue, n };
}

// ═══════════════════════════════════════════════════════════════
// Homogénéité des variances — Levene / Brown-Forsythe
// ═══════════════════════════════════════════════════════════════

/**
 * Test de Levene d'homogénéité des variances. Par défaut le centre
 * est la médiane (variante de Brown-Forsythe, 1974 — plus robuste
 * que la moyenne) : z_ij = |x_ij − centre(groupe)|, puis ANOVA à un
 * facteur sur les z. pValue = 1 − F_CDF(F, df1, df2). Cas dégénérés :
 * F = 0 → p = 1 ; dispersions des z toutes nulles → p = 0 ou 1
 * selon que les centres de groupes diffèrent.
 */
export function leveneTest(
  groups: number[][],
  center: "median" | "mean" = "median"
): { F: number; df1: number; df2: number; pValue: number; center: string } {
  const k = groups.length;
  const N = groups.reduce((acc, g) => acc + g.length, 0);
  if (k < 2) {
    throw new Error(
      "Levene : au moins 2 groupes sont requis pour comparer les variances."
    );
  }
  if (N <= k || groups.some((g) => g.length === 0)) {
    throw new Error(
      "Levene : chaque groupe doit contenir au moins une valeur (et au total plus de valeurs que de groupes)."
    );
  }
  // z_ij = écart absolu au centre du groupe (médiane ou moyenne)
  const zGroups = groups.map((g) => {
    const c = center === "median" ? median(g) : mean(g);
    return g.map((x) => Math.abs(x - c));
  });
  // ANOVA à un facteur sur les z
  let grandSum = 0;
  const groupMeans = zGroups.map((g) => {
    const gm = mean(g);
    for (const v of g) grandSum += v;
    return gm;
  });
  const grandMean = grandSum / N;
  let ssBetween = 0;
  for (let i = 0; i < k; i++) {
    const diff = groupMeans[i] - grandMean;
    ssBetween += zGroups[i].length * diff * diff;
  }
  let ssWithin = 0;
  for (const g of zGroups) {
    const gm = mean(g);
    for (const v of g) {
      const diff = v - gm;
      ssWithin += diff * diff;
    }
  }
  const df1 = k - 1;
  const df2 = N - k;
  const msBetween = ssBetween / df1;
  const msWithin = ssWithin / df2;
  let F: number;
  let pValue: number;
  if (msWithin === 0) {
    // Dispersion des z identiquement nulle : F indéfini
    F = msBetween > 0 ? Infinity : 0;
    pValue = msBetween > 0 ? 0 : 1;
  } else {
    F = msBetween / msWithin;
    pValue = F === 0 ? 1 : 1 - fCdf(F, df1, df2);
  }
  return { F, df1, df2, pValue, center };
}

// ═══════════════════════════════════════════════════════════════
// Rapport global + arbre de décision
// ═══════════════════════════════════════════════════════════════

export interface StatsAssumptionGroupReport {
  label: string;
  n: number;
  mean: number;
  sd: number;
  median: number;
  normality: {
    andersonDarling: { A2star: number; pValue: number | null };
    dagostinoK2: { K2: number; pValue: number };
    violated: boolean;
    engineNote: string;
  };
}

export interface StatsAssumptionReport {
  groups: StatsAssumptionGroupReport[];
  homogeneity: {
    F: number;
    df1: number;
    df2: number;
    pValue: number;
    violated: boolean;
    center: string;
  };
  alpha: number;
  decision: {
    choice: string;
    rationale: string;
    severity: "ok" | "mild" | "strong";
    steps: string[];
  };
}

/** Formate un nombre (4 décimales) ; « indéterminé » si non fini. */
function fmtNum(x: number, digits = 4): string {
  return Number.isFinite(x) ? x.toFixed(digits) : "indéterminé";
}

/** Formate une p-value ; « indéterminée » si nulle/non finie. */
function fmtPValue(p: number | null): string {
  if (p === null || !Number.isFinite(p)) return "indéterminée";
  return p < 0.001 ? "< 0.001" : p.toFixed(3);
}

/**
 * Évalue toutes les hypothèses statistiques et sélectionne le test
 * adapté via un arbre de décision déterministe :
 *  - normalité par groupe : Anderson-Darling (moteur principal) ;
 *    si n < 8 la p-value AD est indisponible (Stephens 1974) et la
 *    décision s'appuie sur D'Agostino K² avec une note de prudence ;
 *    violation si la p effective < alpha ;
 *  - homogénéité : Levene (Brown-Forsythe, centre = médiane) ;
 *  - sévérité de la violation de normalité :
 *      « strong » si (au moins un groupe avec n < 30 ET p < 0.01)
 *      OU (≥ 2 groupes violés) ;
 *      « mild » si une violation simple (p < alpha) avec
 *      min(n) ≥ 30 ; sinon « ok » ;
 *  - arbre : 2 groupes → Student / Welch / Mann-Whitney U ;
 *    3 groupes et plus → ANOVA / ANOVA de Welch / Kruskal-Wallis.
 */
export function evaluateStatisticalAssumptions(
  groups: { label: string; values: number[] }[],
  alpha = 0.05
): StatsAssumptionReport {
  // ── Validations ──
  if (!Array.isArray(groups) || groups.length < 2) {
    throw new Error(
      "Au moins 2 groupes sont requis pour vérifier les hypothèses statistiques."
    );
  }
  if (groups.length > 8) {
    throw new Error(
      "Au maximum 8 groupes peuvent être comparés simultanément."
    );
  }
  for (const g of groups) {
    if (!g || typeof g.label !== "string" || g.label.trim().length === 0) {
      throw new Error("Chaque groupe doit avoir un libellé non vide.");
    }
    if (!Array.isArray(g.values) || g.values.length < 3) {
      throw new Error(
        `Le groupe « ${g.label} » doit contenir au moins 3 valeurs (reçu : ${
          Array.isArray(g.values) ? g.values.length : "aucune"
        }).`
      );
    }
    if (g.values.some((v) => !Number.isFinite(v))) {
      throw new Error(
        `Le groupe « ${g.label} » contient des valeurs non numériques ou infinies.`
      );
    }
  }

  // ── Normalité, groupe par groupe ──
  const groupReports: StatsAssumptionGroupReport[] = [];
  // p « effective » par groupe : AD si disponible, sinon K²
  const effectiveP: number[] = [];
  for (const g of groups) {
    const n = g.values.length;
    const ad = andersonDarling(g.values);
    const k2 = dagostinoK2(g.values);
    const zeroVariance = sd(g.values) === 0;
    const adUsable = ad.pValue !== null && Number.isFinite(ad.A2star);
    const pEff = adUsable ? (ad.pValue as number) : k2.pValue;
    effectiveP.push(Number.isFinite(pEff) ? pEff : 1);
    const violated =
      !zeroVariance && Number.isFinite(pEff) && pEff < alpha;

    const engineNote = zeroVariance
      ? "Variance nulle (toutes les valeurs identiques) : les tests de normalité ne sont pas applicables — hypothèse traitée comme non rejetée par convention."
      : adUsable
        ? `Moteur principal : Anderson-Darling (A2* = ${fmtNum(
            ad.A2star
          )}, p = ${fmtPValue(ad.pValue)}). Contrôle croisé : D'Agostino K² = ${fmtNum(
            k2.K2
          )}, p = ${fmtPValue(k2.pValue)} ; asymétrie g1 = ${fmtNum(
            k2.skewness
          )}, excès d'aplatissement G2 = ${fmtNum(k2.kurtosis)}.`
        : `Effectif insuffisant pour Anderson-Darling (n = ${n} < 8, Stephens 1974) : décision fondée sur D'Agostino K² (K² = ${fmtNum(
            k2.K2
          )}, p = ${fmtPValue(
            k2.pValue
          )}). Prudence : très faible puissance à cet effectif — compléter par une inspection visuelle (Q-Q plot).`;

    groupReports.push({
      label: g.label,
      n,
      mean: mean(g.values),
      sd: sd(g.values),
      median: median(g.values),
      normality: {
        andersonDarling: { A2star: ad.A2star, pValue: ad.pValue },
        dagostinoK2: { K2: k2.K2, pValue: k2.pValue },
        violated,
        engineNote,
      },
    });
  }

  // ── Homogénéité des variances (Levene, centre = médiane) ──
  const lev = leveneTest(
    groups.map((g) => g.values),
    "median"
  );
  const homogeneityViolated = lev.pValue < alpha;

  // ── Sévérité de la violation de normalité ──
  const violatedLabels = groupReports
    .filter((r) => r.normality.violated)
    .map((r) => r.label);
  const violatedCount = violatedLabels.length;
  const minN = Math.min(...groupReports.map((r) => r.n));
  // « Au moins un groupe avec n < 30 ET p < 0.01 » (même groupe)
  const strongSmallN = groupReports.some(
    (r, i) => r.n < 30 && effectiveP[i] < 0.01
  );
  const severity: "ok" | "mild" | "strong" =
    strongSmallN || violatedCount >= 2
      ? "strong"
      : violatedCount >= 1 && minN >= 30
        ? "mild"
        : "ok";

  // ── Arbre de décision (2 groupes / 3 groupes et plus) ──
  const levSummary = `Levene F = ${fmtNum(lev.F)}, p = ${fmtPValue(
    lev.pValue
  )}`;
  let choice: string;
  let rationale: string;
  if (severity === "strong") {
    if (groups.length === 2) {
      choice = "Mann-Whitney U (non paramétrique)";
    } else {
      choice = "Kruskal-Wallis (non paramétrique)";
    }
    rationale =
      `Violation marquée de la normalité (groupe(s) concerné(s) : ${
        violatedLabels.length > 0
          ? violatedLabels.join(", ")
          : "plusieurs"
      } ; effectif minimal ${minN}, seuil α = ${alpha}). ` +
      `Le test ${
        groups.length === 2 ? "de Mann-Whitney U" : "de Kruskal-Wallis"
      } ne suppose ni normalité ni homogénéité des variances : c'est le choix le plus sûr.` +
      (homogeneityViolated
        ? ` De plus, l'homogénéité des variances est rejetée (${levSummary}) : le choix non paramétrique évite également cette hypothèse.`
        : "");
  } else if (homogeneityViolated) {
    if (groups.length === 2) {
      choice = "t de Welch (variances inégales)";
      rationale =
        `Homogénéité des variances rejetée (${levSummary} ; α = ${alpha}) : le t de Welch ne suppose pas l'égalité des variances et corrige les degrés de liberté en conséquence.` +
        (violatedCount > 0
          ? ` Violation légère de la normalité détectée (groupe(s) : ${violatedLabels.join(
              ", "
            )}) — les effectifs suffisants en limitent l'impact ; rapporter une analyse de sensibilité.`
          : "");
    } else {
      choice = "ANOVA de Welch";
      rationale =
        `Homogénéité des variances rejetée (${levSummary} ; α = ${alpha}) : l'ANOVA de Welch ne suppose pas l'égalité des variances et pondère les groupes par leur variance d'échantillon.` +
        (violatedCount > 0
          ? ` Violation légère de la normalité détectée (groupe(s) : ${violatedLabels.join(
              ", "
            )}) — rapporter une analyse de sensibilité.`
          : "");
    }
  } else if (severity === "mild") {
    if (groups.length === 2) {
      choice =
        "t de Student robuste — violation légère + n>30 : poursuivre en paramétrique, rapporter les résultats de sensibilité";
      rationale = `Violation légère de la normalité (groupe(s) : ${violatedLabels.join(
        ", "
      )} ; p < α = ${alpha}) mais effectifs suffisants (n minimal = ${minN} ≥ 30) : le théorème central limite garantit la robustesse du t de Student ; variances homogènes (${levSummary}). Rapporter en complément un test non paramétrique (Mann-Whitney U) comme sensibilité.`;
    } else {
      choice = "ANOVA robuste — poursuivre + sensibilité";
      rationale = `Violation légère de la normalité (groupe(s) : ${violatedLabels.join(
        ", "
      )} ; p < α = ${alpha}) mais effectifs suffisants (n minimal = ${minN} ≥ 30) : poursuivre avec une ANOVA robuste ; variances homogènes (${levSummary}). Rapporter en complément un test non paramétrique (Kruskal-Wallis) comme sensibilité.`;
    }
  } else {
    if (groups.length === 2) {
      choice = "t de Student (variances égales)";
      rationale = `Normalité non rejetée et variances homogènes (${levSummary} ; α = ${alpha}) : le t de Student à variances égales est adapté pour comparer les deux moyennes.`;
    } else {
      choice = "ANOVA à 1 facteur";
      rationale = `Normalité non rejetée et variances homogènes (${levSummary} ; α = ${alpha}) : l'ANOVA à 1 facteur est adaptée pour comparer les ${groups.length} moyennes de groupes.`;
    }
  }

  // ── Étapes de bonne pratique (3 à 5, toujours affichées) ──
  const steps = [
    "Vérifier les effectifs de chaque groupe (n ≥ 30 par groupe recommandé pour la robustesse du théorème central limite).",
    `Rapporter la taille d'effet avec son intervalle de confiance : d de Cohen pour 2 groupes, η² (eta carré) pour 3 groupes ou plus (seuil α = ${alpha}).`,
    violatedCount > 0 || homogeneityViolated
      ? "Hypothèse(s) violée(s) détectée(s) : rapporter les deux analyses (paramétrique et non paramétrique) comme vérification de sensibilité."
      : "Aucune hypothèse violée au seuil choisi : les analyses paramétriques peuvent être rapportées seules, avec leurs tailles d'effet.",
    "Visualiser la distribution de chaque groupe (boxplot, diagramme quantile-quantile) pour contextualiser les tests.",
    "Ne jamais sélectionner le test après avoir vu les p-values des comparaisons (risque de p-hacking) : le choix repose uniquement sur la vérification des hypothèses.",
  ];

  return {
    groups: groupReports,
    homogeneity: {
      F: lev.F,
      df1: lev.df1,
      df2: lev.df2,
      pValue: lev.pValue,
      violated: homogeneityViolated,
      center: lev.center,
    },
    alpha,
    decision: { choice, rationale, severity, steps },
  };
}
