# Recette propriétaire — Ressources pédagogiques (29/11/2026)

Exécution : option B du plan proposé au propriétaire — recette **en lecture seule** (navigateur automatisé + capteurs existants), zéro modification de code, zéro appel IA (le critère CA-1.3 est vérifié par construction de prompt, conformément à sa définition dans la spec : « quand un prompt est construit, alors il contient le savoir digéré »).

## Résultat global : **7/7 PASS — recette concluante**

| # | Critère | Contrôle exécuté | Résultat |
|---|---------|------------------|----------|
| 1 | CA-2.1 — dashboard sans infographies | DOM de `/` inspecté : le seul élément « Ressources pédagogiques » est l'entrée de menu latérale (`button.truncate`, attendue) ; aucun contenu infographique dans la page. Capture pleine page. | **PASS** |
| 2 | CA-2.2 — onglet unique complet | Onglet ouvert via le menu : bandeau « Savoir intégré au noyau de connaissances : 5 / 5 ressources » + « Version du noyau : 2026-11-28-b » ; **5 cartes** aux titres exacts (Bien choisir son directeur ; Article vs revue ; UWA ; Revue de littérature ; Méthodes mixtes). | **PASS** |
| 3 | CA-2.2 — visionneur multi-pages | Carte « Bien choisir… » (1 page) : dialogue simple sans pager — conforme (pager réservé aux ressources > 1 page). Carte « La revue de littérature… » : dialogue avec « Page précédente / Page suivante », indicateur **1 / 2 → 2 / 2** après clic Suivante. | **PASS** |
| 4 | CA-2.3 — provenance par carte | 5 badges « Noyau : module … » présents : supervision, publication, methodology (×2), literature-review — mapping conforme à la spec. | **PASS** |
| 5 | CA-2.4 — responsive | Viewport 390×844 : cartes empilées sur 1 colonne (h2 consécutifs hors même rangée, largeur pleine). Viewport 1280×800 : 2 colonnes (x₁=293, x₂=789). | **PASS** |
| 6 | Non-régression | « Boîte doctorale » et « Tableau de bord » rouverts après le parcours : contenu correct, aucune erreur d'application ; dev.log sans erreur sur la session. | **PASS** |
| 7 | CA-1.3 + CA-1.2 — savoir digéré consommé | (a) Prompt du mode supervision (6 557 car.) contient « CHOISIR SON DIRECTEUR DE THÈSE », « Recenser les directeurs potentiels », « portes logiques ». (b) Prompt du mode directeur (56 520 car.) contient le même savoir + « Article de recherche vs article de revue ». (c) Capteur : `knowledge-core.budget` **7/7 vert** — 14 modules, 29 modes. (d) `KNOWLEDGE_CORE_VERSION = 2026-11-28-b` exposé côté client. | **PASS** |

## Captures (test-snapshots/, préfixe recette-r*)

- `recette-r1-dashboard-sans-infos.png` — accueil sans infographies (CA-2.1)
- `recette-r2-onglet-5cartes.png` — onglet complet, bandeau 5/5, version noyau (CA-2.2)
- `recette-r3-visionneur-p1.png` / `recette-r3-visionneur-page2.png` — visionneur pages 1/2 et 2/2 (CA-2.2)
- `recette-r5-mobile-390.png` / `recette-r5-desktop-2col.png` — responsive (CA-2.4)

## Environnement de la recette

- Branche locale = tip livré (`fc279fc`), suite complète 1 671/1 671 verte avant recette.
- Navigateur agent-browser (Chromium headless) contre le serveur de dev local HTTP 200.
- Constat incident hors périmètre, absorbé pendant la recette : second reset environnement de la journée (credentials + refs git locales) — récupération documentée au worklog (RESTAUR-X), sans effet sur la recette.

## Restes après recette

Aucun écart bloquant. Le savoir de l'étape 7 (comportement IA réel en conversation) reste à la discrétion du propriétaire pour un essai vécu ; la construction de prompt vérifiée en garantit le câblage.
