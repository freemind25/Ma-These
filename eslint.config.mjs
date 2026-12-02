import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    rules: {
      // TypeScript — warn for type safety
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          // Motif canonique d'omission ({ apiKey: _, ...rest }) : le reste
          // sibling est ignoré, la variable dejet aussi.
          ignoreRestSiblings: true,
        },
      ],
      "@typescript-eslint/no-non-null-assertion": "warn",
      "@typescript-eslint/ban-ts-comment": "warn",
      "@typescript-eslint/prefer-as-const": "warn",

      // React — enforce hook rules
      "react-hooks/exhaustive-deps": "warn",
      "react/no-unescaped-entities": "off",
      "react/display-name": "off",

      // Next.js
      "@next/next/no-img-element": "warn",

      // General — encourage quality
      "prefer-const": "warn",
      "no-console": ["warn", { allow: ["warn", "error"] }],
      "no-debugger": "warn",
      "no-empty": ["warn", { allowEmptyCatch: true }],
    },
  },
  {
    // ── Fichiers de test (*.test.ts/x) ────────────────────────────────
    // Pratique standard : les mocks et jeux d'essai utilisent légitimement
    // `any` (fixtures non typées), console.log pour le diagnostic et des
    // non-null assertions sur des structures connues. Les règles qualité
    // strictes restent appliquées au code de production uniquement.
    files: ["**/*.test.ts", "**/*.test.tsx"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "no-console": "off",
      "@typescript-eslint/no-non-null-assertion": "off",
    },
  },
  {
    // ── Bancs d'essai specs/ (scripts Node autonomes, hors bundle app) ──
    files: ["specs/**/*.mjs", "specs/**/*.js"],
    rules: {
      "no-console": "off",
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
  {
    // ── Journalisation serveur ────────────────────────────────────────
    // console.log côté serveur (src/lib, src/app/api) = journal
    // opérationnel capturé par le runner (dev.log / journal système) :
    // circuit breaker, failover IA, migrations DB, backups… Intentionnel
    // par design. La règle reste stricte côté client (bundle navigateur),
    // où les console.log parasites polluent la console utilisateur.
    files: ["src/lib/**", "src/app/api/**"],
    rules: {
      "no-console": "off",
    },
  },
  {
    // ── Affichages image justifiés ────────────────────────────────────
    // logo-showcase / app-sidebar : assets SVG statiques same-origin
    // (charte graphique) — `<img>` est l'outil correct : next/image ne
    // rastérise pas les SVG (exigerait unoptimized + dangerouslyAllowSVG)
    // et ces emplacements n'ont pas d'enjeu LCP.
    // bibliotheque : couvertures de livres provenant de domaines externes
    // hétérogènes (Open Library, presses…) — whitelister tous les domaines
    // dans next/image est irréaliste ; conteneur à taille fixe +
    // object-cover + loading=lazy : `<img>` est le choix pragmatique sûr.
    files: [
      "src/components/logo-showcase.tsx",
      "src/components/layout/app-sidebar.tsx",
      "src/modules/bibliotheque/bibliotheque-page.tsx",
    ],
    rules: {
      "@next/next/no-img-element": "off",
    },
  },
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      "examples/**",
      "mini-services/**",
      "scripts/**",
      "upload/**",
      "docs/source-mirror/**",
      // Artefacts d'audit (scripts d'outillage non applicatifs, preuves) — hors périmètre qualité app
      "audit/**",
      "skills",
      "prisma/seed.ts",
    ],
  },
];

export default eslintConfig;
