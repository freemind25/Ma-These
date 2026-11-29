# Preuves — Ingestion ressources pédagogiques + onglet unique

## Pré-implémentation — mesures du noyau (bun, miroir du capteur, 28/11/2026 15:46 UTC)

```
FULL CORE: 73206 chars ~ 24402 tokens            (budget 26 000 → marge ~1 598 tok)
  METHODOLOGY_MODULE        14997 car ~ 4999 tok  (cap 5 000 — AU CAP, non touché)
  LITERATURE_REVIEW_MODULE  11788 car ~ 3929 tok
  WRITING_PROCESS_MODULE    10908 car ~ 3636 tok
  COHERENCE_MODULE           7548 car ~ 2516 tok
  PUBLICATION_MODULE         7192 car ~ 2397 tok
  ETHICS_MODULE              6026 car ~ 2009 tok
  STYLE_MODULE               4305 car ~ 1435 tok
  VISUALIZATION_MODULE       2500 car ~  833 tok
  PRESENTATION_MODULE        2342 car ~  781 tok
  DATA_ANALYSIS_MODULE       2335 car ~  778 tok
  GRANT_WRITING_MODULE       1615 car ~  538 tok
  PEER_REVIEW_MODULE          979 car ~  326 tok
  AUTO_EDITION_MODULE         671 car ~  224 tok
DIRECTEUR mode: 53625 chars ~ 17875 tok           (budget 19 800 → marge ~1 925 tok)
```

State of the art confirmé : 3/5 ressources déjà digérées (modules `literature-review`,
`methodology` ×2) ; 2 non digérées (PhDtoProfMentor, Editage) ; 13 modules au capteur.

## Groupe A — IA / prompts (28/11/2026)

### Mesures post-ingestion (bun, miroir du capteur — réelles)

```
FULL CORE: 75950 chars ~ 25317 tokens, 14 modules   (budget 26 000 → marge ~683 tok, vert)
  SUPERVISION: 1531 chars ~ 510 tok                  (nouveau module)
  PUBLICATION: 8405 chars ~ 2802 tok                 (section Editage incluse)
MODE directeur: 7 modules, total 56461 chars ~ 18820 tok (budget 19 800 → marge ~980 tok, vert)
MODE supervision: supervision+style, total 6513 chars ~ 2171 tok (vert)
```

### Vérification fonctionnelle (bun -e, sortie réelle)

```
1. version ok: true
2. digest supervision présent: true
3. digest Editage présent: true
4. modules: 14 true
5. mode supervision nourri: true
6. mode directeur nourri: true
7. mode grammaire inchangé (pas de supervision/Editage): true
8. patterns DAS toujours présents (non-régression): true
```

### Capteur de budget (bun run test:run -- knowledge-core.budget — sortie réelle)

```
 ✓ src/lib/ai/knowledge-core.budget.test.ts (7 tests) 8ms
 stdout: Full core: 75950 chars, ~25317 tokens (budget: 26000)
 stdout: Largest: methodology (~4999 tok) — Smallest: auto-edition (~224 tok)
 stdout: Report: 14 modules, 29 modes
 Test Files  1 passed (1) · Tests  7 passed (7)
```

Note de correction : les projections inscrites provisoirement dans le commentaire du capteur
(75 289 car. / 18 398 tok) ont été remplacées par les mesures réelles (75 950 car. / 25 317 tok ;
directeur 56 461 car. / 18 820 tok) avant validation.

## Groupe B — Frontend / UI (28/11/2026)

### Preuves d'exécution

- `rg "ResourcesSection|resources-section" src/ docs/ README.md` → **aucune correspondance**
  (exit 1) après suppression de `src/components/dashboard/resources-section.tsx` — transféré dans
  `src/modules/ressources/ressources-page.tsx`.
- `bun run lint` → `$ eslint .` **0 erreur**.
- `dev.log` (après édition) → `✓ Compiled in 1352ms`, `GET / 200` ; `curl` → `HTTP 200`.

### Changements

- `app-store.ts` : `ViewId` + `"ressources"` (l.57) ; entrée `NAVIGATION_ITEMS` catégorie
  `structure`, après `boite-doctorale` (l.192-198), icône `GraduationCap`.
- `app-sidebar.tsx` : `GraduationCap` ajouté à `ICON_MAP` (l.75) — corrige aussi l'icône
  jusqu'ici manquante de `theses-en-ligne` (elle déclarait déjà cette icône sans être dans la
  carte des icônes).
- `dashboard-page.tsx` : import `ResourcesSection` et rendu retirés (anciennement l.42 et
  l.372-373) — le tableau de bord s'arrête désormais au bloc « Modules disponibles ».
- `page.tsx` : import `RessourcesPage` (l.58) + `case "ressources"` (l.164-165).
- `ressources-page.tsx` (nouveau) : en-tête, bandeau d'ingestion « 5 / 5 ressources — Version du
  noyau : 2026-11-28-b » (module léger `knowledge-core-version.ts` importé côté client), grille
  responsive 1/2 colonnes, visionneur multi-pages (dialog + pager), badge « Noyau : module X »
  par ressource, crédits conservés.

## Groupe D — Tests / non-régression (28/11/2026)

### T13 — bun run test:run (suite complète)

```
 Test Files  5 failed | 74 passed (79)
      Tests  35 failed | 1635 passed (1670)
```

Les 5 fichiers en échec sont **préexistants et hors périmètre** — preuve d'absence de chevauchement :
`rg` des mots-clés de ce cycle (knowledge-core|app-store|ressources|directeur|supervision|…) sur les
5 fichiers (`ai-models`, `ai-test`, `chapters/[id]`, `text-prediction`, `ai-types`) → **exit 1
(aucune correspondance)** ; `git diff --name-only` confirme qu'aucun de ces fichiers (ni leurs
imports) n'est dans le périmètre modifié. Nature des échecs : dérive providers/modèles IA
(« has exactly 20 providers », « zai has ['default'] »), comportements de routes tiers, tests
d'environnement — signalés conformément à la constitution (pas de reconstruction silencieuse).

### Tests du périmètre noyau/spécialisations — tous verts

```
 ✓ src/lib/ai/knowledge-core.budget.test.ts (7 tests)
 ✓ src/lib/ai/knowledge-stamp.test.ts
 ✓ src/lib/ai/specializations/urbanis-dz.test.ts (11 tests)
 ✓ src/lib/ai/post-compaction-digestion.test.ts (24 tests)
 Test Files  4 passed (4) · Tests  56 passed (56)
```

### T14 — bun run lint

`$ eslint .` → **0 erreur** (ré-exécuté après chaque groupe frontend/backend).

### T15 — Vérification navigateur (agent-browser, captures test-snapshots/)

- `ressources-0-dashboard-sans-infos.png` — dashboard ; eval : **aucune image d'infographie**
  (`true`), entrée « Ressources pédagogiques » présente au menu (ref e55).
- `ressources-1-onglet-desktop.png` — onglet rendu : titre + GraduationCap, bandeau « Savoir
  intégré au noyau de connaissances : 5 / 5 ressources », badge « Version du noyau : 2026-11-28-b »,
  cartes. eval : `images: 5`, badges `["Noyau : module supervision", "Noyau : module publication",
  "Noyau : module methodology", "Noyau : module literature-review", "Noyau : module methodology"]`,
  `version: true`, titre OK.
- `ressources-2-visionneur-p2.png` — dialog du guide UWA ouvert, pager « 1 / 2 » → clic « Page
  suivante » → « 2 / 2 » (attentes `--text` satisfaites, sortie `✓`).
- `ressources-3b-mobile-390-clean.png` — 390×844 : grille **1 colonne** (`colonnesGrille: 1`),
  bandeau et cartes corrects, aucun dialog résiduel (le `role="dialog"` observé en transit =
  sheet de la sidebar mobile, comportement shadcn attendu).
- `ressources-4-dashboard-bas.png` — bas du dashboard desktop : la page se termine sur
  « Modules disponibles » + footer « Ma Thèse v1.10.23 » collé au bas, aucune section ressources.
- Icônes : `thesesIcone: true`, `ressourcesIcone: true` (correctif `GraduationCap` dans
  `ICON_MAP` actif pour les deux entrées).
- Console : `grep -icE "error"` → **0** ; `agent-browser errors` → vide.

### T16 — dev.log (fin de vérification)

```
 GET /api/stats 200 in 39ms (compile: 7ms, proxy.ts: 5ms, render: 27ms)
grep erreurs (100 dernières lignes, hors requêtes) → 0
```

### T17 — Convergence

```
## Convergence — 28/11/2026
Critères d'acceptation satisfaits : 7/7
  CA-1.1 ✓ 5/5 ressources digérées avec provenance (modules + fichiers de détail + tables doc)
  CA-1.2 ✓ capteur vert 7/7 (14 modules ; full core 25 317/26 000 ; directeur 18 820/19 800)
  CA-1.3 ✓ propagation vérifiée fonctionnellement (supervision, directeur nourris ; tiers intacts)
  CA-2.1 ✓ dashboard sans infographies (eval + capture)
  CA-2.2 ✓ onglet unique avec 5 ressources + visionneur multi-pages (captures desktop/mobile)
  CA-2.3 ✓ badges « Noyau : module X » + bandeau version (capture, eval)
  CA-2.4 ✓ responsive vérifié 390 px (1 colonne) et 1440 px (2 colonnes)
Écarts au plan : aucun.
Dette introduite : aucune. Signalement hors périmètre : 5 fichiers de tests préexistants en
échec (providers/modèles IA, routes tiers — zéro chevauchement d'imports avec ce cycle).
Verdict : CONVERGÉ
```

## Re-vérification live post-recyclage (29/11/2026)

Contexte : serveur dev tué par OOM pendant la session de report (dmesg : `Out of memory:
Killed process 1681 (next-server) … anon-rss:2364956kB` — comportement connu, consigné).
Redémarrage par la procédure consignée au worklog : kill explicite des restes + script externe
`scripts/tf-start.sh` (binaire next absolu, `NODE_OPTIONS=--max-old-space-size=1400`) +
démonisation start-stop-daemon → HTTP 200.

Vérifications en direct (navigateur, session après purge du tampon d'erreurs) :

```
Dashboard      : img[src*="/resources/"] = 0  · entrée menu « Ressources pédagogiques » = true
                 · page terminant aux « Modules disponibles » = true
Onglet ressources : images = 5 ; badges = [supervision, publication, methodology,
                 literature-review, methodology] ; version « 2026-11-28-b » = true ;
                 bandeau « 5 / 5 » = true ; H1 « Ressources pédagogiques »
Console        : 0 erreur (tampon purgé puis rechargement)
Capture        : test-snapshots/ressources-recette-20261129-desktop.png
Noyau (bun -e) : {"version":"2026-11-28-b","supervision":true,"editage":true,"modules":14}
```

Le cycle reste CONVERGÉ ; l'app en exécution reflète l'état livré le 28/11.
