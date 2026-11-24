// ═══════════════════════════════════════════════════════════════
// ThesisFrame — Audit DÉTERMINISTE du code généré (P3-9)
// (inspiration : agent Feynman, MIT — audit des runs : jamais un
// « LLM judge », toujours des contrôles mécaniques reproductibles)
// ═══════════════════════════════════════════════════════════════
// Le pipeline Article→Code produit du code plausible mais non
// vérifié. Cet audit applique la chaîne de traçabilité de Feynman :
//   AFFIRMATION DU PAPIER → CONSTANTE DE CONFIG → IMPLÉMENTATION
//   • complétude    : chaque fichier planifié est-il généré et réel ?
//   • placeholders  : TODO / pass / NotImplementedError / « … » ?
//   • constantes    : chaque valeur numérique de config.yaml
//     réapparaît-elle dans le code (mapping config → implémentation) ?
//   • interfaces    : les imports internes importent-ils des symboles
//     réellement définis dans les fichiers partenaires ?
//   • entrée        : main.py présent et branché sur la config ?
//   • analyses      : analyses échouées signalées honnêtement.
// TOUT est calculé par comptage de chaînes — même entrée → même
// verdict (aucun appel LLM). Chaque constat porte une GRAVITÉ
// (FATAL / MAJEUR / MINEUR — même sémantique que la relecture
// critique : FATAL = code inutilisable ou non conforme au papier).
// Module PUR (aucune dépendance, aucun I/O) : importable côté client
// pour l'affichage comme côté serveur pour le pipeline.
// ═══════════════════════════════════════════════════════════════

// ── Types ────────────────────────────────────────────────────────

export type AuditSeverity = "FATAL" | "MAJEUR" | "MINEUR";

export interface AuditFinding {
  severity: AuditSeverity;
  /** contrôle qui a produit le constat (stable, pour le tri) */
  check: string;
  /** fichier concerné, le cas échéant */
  file?: string;
  detail: string;
}

export type AuditVerdict = "PASS" | "PASS_WITH_NOTES" | "FAIL";

export interface CodeAuditStats {
  filesPlanned: number;
  filesGenerated: number;
  filesEmptyOrError: number;
  placeholderFiles: number;
  numericConfigValues: number;
  constantsImplemented: number;
  internalImportsChecked: number;
  internalImportsBroken: number;
  analysesFailed: number;
}

export interface CodeAuditResult {
  verdict: AuditVerdict;
  findings: AuditFinding[];
  stats: CodeAuditStats;
  /** QUOI a été contrôlé et COMMENT — règle d'honnêteté de AGENTS.md */
  checks: string[];
  summary: string;
}

export interface AuditablePlan {
  file_list: string[];
  config_yaml: string;
}

// ── Helpers purs ─────────────────────────────────────────────────

/**
 * Extrait les valeurs numériques SCALAIRES d'un config.yaml (chemin
 * d'imbrication conservé sous forme de chemin pointé). Analyse
 * superficielle par lignes — suffisant pour l'audit de traçabilité :
 * `learning_rate: 0.001` → { key: "training.learning_rate", value: "0.001" }.
 * Les listes (cities: [Paris, London]) et les chaînes sont ignorées.
 */
export function extractNumericConfigValues(
  configYaml: string
): Array<{ key: string; value: string }> {
  const out: Array<{ key: string; value: string }> = [];
  const stack: string[] = [];
  for (const rawLine of configYaml.split("\n")) {
    const line = rawLine.replace(/#.*$/, "").trimEnd();
    if (!line.trim()) continue;
    const indent = line.length - line.trimStart().length;
    const match = /^([A-Za-z_][\w-]*)\s*:\s*(.*)$/.exec(line.trim());
    if (!match) continue;
    const key = match[1];
    const value = match[2].trim();
    // Niveau d'imbrication : 2 espaces par niveau (convention du prompt planning)
    const depth = Math.floor(indent / 2);
    stack.length = depth;
    stack[depth] = key;
    // Scalaire numérique uniquement
    if (/^-?\d+(?:\.\d+)?$/.test(value)) {
      out.push({ key: stack.slice(0, depth + 1).join("."), value });
    }
  }
  return out;
}

/** Import interne : `from model import X` ou `from .model import X`. */
const FROM_IMPORT_RE = /^[ \t]*from\s+\.?([A-Za-z_][\w]*)[.\w]*\s+import\s+([^#\n]+)/gm;

/** Modules tolérés sans vérification (stdlib + paquets scientifiques usuels). */
const EXTERNAL_MODULES = new Set([
  "os", "sys", "json", "math", "re", "time", "datetime", "pathlib", "argparse",
  "typing", "collections", "itertools", "functools", "random", "copy", "abc",
  "enum", "warnings", "logging", "pickle", "glob", "shutil", "io", "csv",
  "hashlib", "tempfile", "uuid", "textwrap", "dataclasses", "types", "traceback",
  "numpy", "pandas", "torch", "torchvision", "sklearn", "scipy", "matplotlib",
  "seaborn", "tqdm", "yaml", "requests", "transformers", "datasets", "gensim",
  "networkx", "statsmodels", "joblib", "PIL", "cv2", "nltk", "spacy", "openpyxl",
  "keras", "tensorflow", "lightgbm", "xgboost", "h5py", "jsonschema",
]);

/** Symbole importé présent dans le code partenaire (classe, fonction ou assignation). */
function symbolDefinedIn(code: string, symbol: string): boolean {
  const escaped = symbol.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(`^\\s*class\\s+${escaped}\\b`, "m"),
    new RegExp(`^\\s*def\\s+${escaped}\\b`, "m"),
    new RegExp(`^\\s*${escaped}\\s*[:=]`, "m"),
  ];
  return patterns.some((re) => re.test(code));
}

const PLACEHOLDER_RE = /\bTODO\b|\bFIXME\b|NotImplementedError|^\s*pass\s*$|^\s*\.\.\.\s*$/m;

// ── Audit principal ──────────────────────────────────────────────

/**
 * Audit déterministe du code généré. PURE — aucun appel réseau ni LLM :
 * deux exécutions sur le même lot donnent le même verdict.
 */
export function auditGeneratedCode(
  plan: AuditablePlan,
  codes: Record<string, string>,
  analyses: Record<string, string>
): CodeAuditResult {
  const findings: AuditFinding[] = [];
  const pyPlanned = (plan.file_list || []).filter((f) => f.endsWith(".py"));
  const codeEntries = Object.entries(codes).filter(([f]) => f.endsWith(".py"));

  // ── Contrôle 1 : complétude des fichiers planifiés ──
  let filesEmptyOrError = 0;
  for (const file of pyPlanned) {
    const code = codes[file];
    if (code === undefined) {
      filesEmptyOrError++;
      findings.push({
        severity: "FATAL",
        check: "complétude",
        file,
        detail: "fichier planifié mais jamais généré — le projet ne peut pas s'exécuter en l'état",
      });
    } else if (code.trim().length === 0) {
      filesEmptyOrError++;
      findings.push({
        severity: "FATAL",
        check: "complétude",
        file,
        detail: "fichier généré VIDE",
      });
    } else if (/^#\s*Erreur/.test(code.trim())) {
      filesEmptyOrError++;
      findings.push({
        severity: "FATAL",
        check: "complétude",
        file,
        detail: "fichier en état d'erreur de génération (contenu = message d'erreur)",
      });
    }
  }

  // ── Contrôle 2 : placeholders (code incomplet) ──
  let placeholderFiles = 0;
  for (const [file, code] of codeEntries) {
    if (PLACEHOLDER_RE.test(code)) {
      placeholderFiles++;
      findings.push({
        severity: "FATAL",
        check: "placeholders",
        file,
        detail:
          "contient TODO / pass / NotImplementedError / « … » — implémentation incomplète, interdite par les règles de génération",
      });
    }
  }

  // ── Contrôle 3 : mapping constantes de config → implémentation ──
  // Chaque valeur numérique de config.yaml doit se retrouver quelque
  // part dans le code (littéral, mention ou chargement). Sinon la
  // constante existe sur le papier mais ne pilote rien — le défaut
  // type d'une reproduction.
  const numericValues = extractNumericConfigValues(plan.config_yaml || "");
  const allCode = codeEntries.map(([, c]) => c).join("\n");
  let constantsImplemented = 0;
  for (const { key, value } of numericValues) {
    const lastKeyPart = key.split(".").pop() ?? key;
    const found = allCode.includes(value) || allCode.includes(lastKeyPart);
    if (found) {
      constantsImplemented++;
    } else {
      findings.push({
        severity: "MAJEUR",
        check: "constantes",
        detail: `valeur « ${value} » (${key}) définie dans config.yaml mais introuvable dans le code — constante non implémentée (ou sous forme calculée/transformée : à vérifier manuellement)`,
      });
    }
  }

  // ── Contrôle 4 : main.py point d'entrée ──
  if (pyPlanned.length > 0 && !pyPlanned.includes("main.py")) {
    findings.push({
      severity: "MAJEUR",
      check: "point d'entrée",
      detail:
        "aucun main.py planifié — les règles de planification imposent un point d'entrée unique",
    });
  }

  // ── Contrôle 5 : intégrité des imports internes ──
  let internalImportsChecked = 0;
  let internalImportsBroken = 0;
  const plannedBasenames = new Set(
    pyPlanned.map((f) => f.replace(/\.py$/, "").split("/").pop() ?? f)
  );
  for (const [file, code] of codeEntries) {
    FROM_IMPORT_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    let scanned = 0;
    while ((m = FROM_IMPORT_RE.exec(code)) !== null && scanned < 100) {
      scanned++;
      const moduleName = m[1];
      const symbolList = m[2]
        .split(",")
        .map((s) => s.trim().replace(/\s+as\s+\w+$/, ""))
        .filter((s) => /^[A-Za-z_]\w*$/.test(s));
      const partnerPath = `${moduleName}.py`;
      const partnerCode = codes[partnerPath];

      if (partnerPath === file) continue; // auto-import bizarre mais non bloquant
      if (plannedBasenames.has(moduleName)) {
        internalImportsChecked++;
        if (partnerCode === undefined) {
          internalImportsBroken++;
          findings.push({
            severity: "FATAL",
            check: "imports internes",
            file,
            detail: `importe « ${moduleName} » mais ${partnerPath} n'a pas été généré`,
          });
        } else {
          for (const symbol of symbolList.slice(0, 8)) {
            if (!symbolDefinedIn(partnerCode, symbol)) {
              internalImportsBroken++;
              findings.push({
                severity: "MAJEUR",
                check: "imports internes",
                file,
                detail: `« from ${moduleName} import ${symbol} » mais « ${symbol} » n'est défini nulle part dans ${partnerPath} — NameError garanti à l'exécution`,
              });
            }
          }
        }
      } else if (!EXTERNAL_MODULES.has(moduleName) && !moduleName.startsWith("_")) {
        findings.push({
          severity: "MINEUR",
          check: "imports internes",
          file,
          detail: `importe « ${moduleName} » qui n'est ni au plan ni dans la liste des dépendances externes connues — ajoutez-le à requirements.txt ou au plan de fichiers`,
        });
      }
      if (FROM_IMPORT_RE.lastIndex === m.index) FROM_IMPORT_RE.lastIndex++;
    }
  }

  // ── Contrôle 6 : main.py branché sur la config ──
  const mainCode = codes["main.py"];
  if (mainCode && mainCode.trim().length > 0 && !/^#\s*Erreur/.test(mainCode.trim())) {
    const configWired = /load_config|config\[|config\.get|\.yaml|argparse|dotenv/i.test(mainCode);
    if (!configWired) {
      findings.push({
        severity: "MINEUR",
        check: "point d'entrée",
        file: "main.py",
        detail:
          "ne charge visiblement ni config.yaml ni argparse — la configuration risque de ne pas être utilisée",
      });
    }
  }

  // ── Contrôle 7 : analyses échouées (honnêteté) ──
  let analysesFailed = 0;
  for (const [file, analysis] of Object.entries(analyses)) {
    if (analysis.startsWith("[ERREUR]")) {
      analysesFailed++;
      findings.push({
        severity: "MINEUR",
        check: "analyses",
        file,
        detail: `l'analyse pré-codage a échoué (${analysis.slice(9, 120)}) — le fichier a été codé sans plan détaillé, relisez-le avec plus d'attention`,
      });
    }
  }

  // ── Verdict ──
  const fatals = findings.filter((f) => f.severity === "FATAL").length;
  const majeurs = findings.filter((f) => f.severity === "MAJEUR").length;
  const mineurs = findings.filter((f) => f.severity === "MINEUR").length;
  const verdict: AuditVerdict =
    fatals > 0 ? "FAIL" : majeurs > 0 || mineurs > 0 ? "PASS_WITH_NOTES" : "PASS";

  // ── Checks : QUOI et COMMENT ──
  const checks: string[] = [
    `complétude : ${pyPlanned.length} fichier(s) planifié(s) vs ${codeEntries.length} généré(s) — vides/erreurs : ${filesEmptyOrError}`,
    `placeholders : scan TODO|FIXME|NotImplementedError|pass|« … » sur ${codeEntries.length} fichier(s) — suspects : ${placeholderFiles}`,
    `constantes : ${numericValues.length} valeur(s) numérique(s) extraite(s) de config.yaml (analyse superficielle par lignes), ${constantsImplemented} retrouvée(s) dans le code — une constante introuvable peut aussi être calculée/transformée : vérification manuelle conseillée`,
    `imports internes : ${internalImportsChecked} import(s) inter-fichiers contrôlé(s) (symbole défini chez le partenaire) — cassés : ${internalImportsBroken}`,
    `point d'entrée : main.py ${pyPlanned.includes("main.py") ? "planifié" : "ABSENT du plan"}${mainCode ? ", branchement config vérifié" : ""}`,
  ];
  if (Object.keys(analyses).length > 0) {
    checks.push(
      `analyses : ${Object.keys(analyses).length} analyse(s) pré-codage, ${analysesFailed} en échec`
    );
  }
  checks.push(
    "audit 100 % déterministe : comptage de chaînes, aucun juge LLM — même entrée → même verdict (principe d'éval Feynman)"
  );

  // ── Résumé ──
  const summary =
    fatals > 0
      ? `Audit : ${fatals} FATAL, ${majeurs} MAJEUR, ${mineurs} MINEUR — code non utilisable en l'état, corrigez les FATAL d'abord`
      : majeurs > 0
        ? `Audit : 0 FATAL, ${majeurs} MAJEUR, ${mineurs} MINEUR — exécutable sous réserve, traitez les MAJEUR avant de l'utiliser`
        : mineurs > 0
          ? `Audit : 0 FATAL, 0 MAJEUR, ${mineurs} MINEUR — solide, quelques finitions signalées`
          : "Audit : aucun constat — chaîne papier → config → code traçable";

  return {
    verdict,
    findings: findings.slice(0, 60), // garde-fou d'affichage
    stats: {
      filesPlanned: pyPlanned.length,
      filesGenerated: codeEntries.length,
      filesEmptyOrError,
      placeholderFiles,
      numericConfigValues: numericValues.length,
      constantsImplemented,
      internalImportsChecked,
      internalImportsBroken,
      analysesFailed,
    },
    checks,
    summary,
  };
}
