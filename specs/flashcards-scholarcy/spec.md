# Spec — Cycle Flashcards Scholarcy (intégration non-redondante)

Source : application externe `flashcards-scholarcy` (clean-room reverse-engineering de scholarcy.com), fournie par le propriétaire le 2026-11-29 (`flashcards-scholarcy-source.zip`, ~3 600 lignes : moteur NLP local 1 077 l., exports 251 l., UI 1 461 l.).

Objectif : intégrer les fonctionnalités de cette application dans ThesisFrame **sans redondance** avec les fonctionnalités existantes.

## 1. Mapping anti-redondance (décisions)

| # | Fonctionnalité source | Décision | Justification |
|---|---|---|---|
| S1 | Flashcards IMRaD (synopsis, highlights 3-10, résumé par section, extrait revue de litt.) | **NOUVEAU** — moteur porté tel quel dans `src/lib/flashcards/engine.ts` + modèle Prisma `Flashcard` | Aucun équivalent : 0 hit flashcard/fiche de révision dans le dépôt (grep vérifié) |
| S2 | Enhance : 6 styles de lecture + topics ≤5 + 3ᵉ personne | **NOUVEAU** — options du moteur (extractif local, instantané) | Ne duplique pas Harper (paraphrase IA par blocs) ni les 25 modes ai-writing (rédaction) — granularité et périmètre distincts |
| S3 | Robo-Highlighter / Spotlight (surlignage catégorisé + écran scindé synchronisé) | **NOUVEAU** — rendu surligné + navigation synchronisée dans le module | Le surlignage Tiptap existant est MANUEL et intra-éditeur ; aucun modèle d'annotation auto en base |
| S4 | Phrases comparatives : Confirme / Contraste / Prolonge / Réplique | **NOUVEAU** — classification par phrase au sein d'UN article | Ne duplique pas field-analysis (consensus/désaccords AU NIVEAU DU CHAMP sur corpus OpenAlex) ni Scholia (hors app web) |
| S5 | Indicateur qualité scientifique /100 (5 signaux : n=, métriques, limites, reproductibilité, biblio) | **NOUVEAU** — signaux déterministes sur l'article analysé | Ne duplique pas eval-harness (rapports deep-research) ni 8C (auto-édition de la thèse) — objet différent |
| S6 | Concepts clés + glossaire Wikipédia cliquable ; tableaux/figures ; biblio avec liens Scholar/arXiv/DOI | **NOUVEAU** — moteur local (liens externes construits, 0 appel API) | scholar-sidekick/citation-check restent les outils de VÉRIFICATION ; l'extraction instantanée est complémentaire |
| S7 | Bibliothèque : dossiers, recherche, notes, matrice de revue multi-articles | **NOUVEAU** — persistance Prisma (folders = champ simple, notes utilisateur) | Ne duplique pas Scholia (revue fédérée OpenAlex hors app) ni le module bibliotheque (recherche de livres externes) |
| S8 | Exports 1-clic .md / .bib / .ris / .csv | **NOUVEAU** — route `/api/flashcards/export` depuis les fiches stockées | Export .md inexistant ; RIS/CSV depuis la table Reference locaux inexistants ; formats complémentaires |
| S9 | Connecteur LLM multi-providers + réglages BYOK | **RÉUTILISATION** — zéro duplication | resolveAiConfig (cookie httpOnly) + generateCompletion + 28 providers existants ; le mode LLM de la source devient `enrich: true` sur /analyze |

Capteurs respectés : le registre des spécialisations knowledge-core n'est PAS touché (liste fermée 14 modules / 29 modes, test budget) — le compilateur de prompt Scholarcy (rôle/tâche/format uniquement) vit dans la lib du module.

## 2. Architecture

- `src/lib/flashcards/` : `types.ts`, `text-utils.ts`, `engine.ts` (moteur déterministe porté 1:1), `exports.ts` (md/bib/ris/csv), `prompt-compiler.ts`, `samples.ts` (3 articles démo FR/EN).
- `prisma/schema.prisma` : modèle `Flashcard` (JSON-dans-String pour `options` + `analysis`, index folder/thesis/importedDoc ; `sourceText` = instantané immuable garant de la validité des offsets Spotlight ; `importedDocId` = provenance).
- API : `GET/POST /api/flashcards` ; `GET/PATCH/DELETE /api/flashcards/[id]` ; `POST /api/flashcards/analyze` (texte collé OU importedDocId ; `save`, `enrich` optionnels) ; `GET /api/flashcards/export?format=md|bib|ris|csv`.
- UI : `src/modules/flashcards/flashcards-page.tsx` — 3 sous-vues (Analyse / Spotlight / Bibliothèque & Matrice), ViewId `flashcards`, catégorie `recherche`, icône `Highlighter`. Câblage : app-store (ViewId + NAVIGATION_ITEMS), app-sidebar (ICON_MAP), page.tsx (case).

## 3. Critères d'acceptation

- **CA-1** : analyser un texte collé (ou un article démo) produit une fiche complète SANS appel IA : synopsis, N highlights (3-10), résumé par section IMRaD, concepts avec liens Wikipédia, extrait « revue de littérature », gain de temps estimé.
- **CA-2** : sélectionner un document déjà importé (ImportedDoc) analyse son texte extrait (PDF/docx/txt).
- **CA-3** : changer le style Enhance / topics / 3ᵉ personne / N highlights recalcule la fiche (moteur local < 1 s).
- **CA-4** : Spotlight — phrases surlignées par catégorie (Contribution / Résultat clé / Méthodologie / Comparaison / Limite), filtres, écran scindé, clic liste → scroll synchronisé dans le texte intégral.
- **CA-5** : onglet comparatif — phrases classées (Confirme / Contraste / Prolonge / Réplique) + indicateur /100 avec 5 signaux détaillés.
- **CA-6** : Bibliothèque — sauvegarde en base (persistée), dossiers, recherche plein champ, édition de notes, suppression.
- **CA-7** : Matrice multi-articles (tableau comparatif) + synthèse « revue » copiable + exports .md / .bib / .ris / .csv téléchargeables avec Content-Disposition.
- **CA-8** : si une config IA est active, `enrich: true` remplace le résumé calibré par la sortie LLM (engineUsed = « llm », badge visible) ; en cas d'échec IA, repli silencieux sur le résultat local + avertissement.
- **CA-9** : non-régression — suite vitest verte, lint 0 erreur, garde-fou bases synchrones (custom.db blob historique + urbanisme-test.db resynchronisés au schéma).

## 4. Hors périmètre

- Version/tag/release (décision propriétaire) ; connexions Wikipedia/Google Scholar réelles (liens sortants uniquement) ; OCR (réutilise article-imports) ; signature updater.

---

# Mise à jour v2 — FLASHCARD-V2-20261129-AB (2026-11-29)

Source : `flashcards-scholarcy-source.zip` mis à jour par le propriétaire (v2 « Suite Complète », 6 761 l. vs ~3 600 en v1 ; delta moteur 1 077→1 260 l., UI 1 461→2 266 l. + 4 composants et 2 moteurs nouveaux). Ordre : « d'autres fonctionnalités ont été ajoutées… veuillez mettre à jour dans mon application, veuillez à la non-redondance ».

## 5. Mapping anti-redondance du delta v2

| # | Fonctionnalité v2 | Décision | Justification |
|---|---|---|---|
| S10 | Plan d'étude détecté + 8 signaux qualité (v1 : 5) + mention du plan dans la synthèse revue | **AMÉLIORATION** du moteur S5 — port du delta `detectStudyDesign` + signaux Contrôle/Baselines, Structure IMRaD, Éthique/Transparence | Reste déterministe, objet distinct d'eval-harness et 8C (décision v1 inchangée) |
| S11 | Cartes Q/R de révision active (`studyCards` 5 catégories + deck retournable) | **NOUVEAU** — `buildStudyQaCards` moteur + deck UI + export Anki | 0 hit Anki/révision active dans le dépôt (vérifié : seule mention = faux positif « ranking ») |
| S12 | Comparateur d'études côte-à-côte (`compareStudies` + « Comparer ») : concepts communs/uniques, qualité moyenne, meilleure étude, synthèse transversale | **NOUVEAU** — vue dédiée 2..N fiches | La matrice v1 (tableau bibliothèque + export CSV) reste un listing ; le comparateur est une ANALYSE croisée interactive — complémentaire, non doublé (field-analysis = niveau champ OpenAlex, hors app) |
| S13 | Bibliographie 1-clic : 6 styles (APA 7/MLA 9/Chicago 17/Harvard/IEEE/Vancouver) + bibliographie annotée + copie | **NOUVEAU** — `bibliography-formatter.ts` scoped flashcards | apa-format.ts existant = APA-like UNIQUEMENT, modèle Prisma `Reference`, voie export thèse (export-docx/export-pdf) ; ici modèle `ExtractedReference`/fiches analysées + 5 styles inédits + annotations — voies parallèles non fusionnées |
| S14 | Exports Office : Word .docx (OOXML jszip) + Excel .xlsx 3 onglets (matrice + biblio + fiches) | **NOUVEAU** — `office-export.ts` côté serveur | jszip déjà présent (paper2code) ; export-docx existant = chapitres/notes de thèse — objet distinct ; 0 hit xlsx |
| S15 | Export Anki .tsv + sauvegarde/restauration JSON de la bibliothèque | **NOUVEAU** — formats export étendus + route restore | Aucun backup JSON ni deck Anki existant |
| S16 | Parseur multi-formats direct : pptx, tex, html/xml, bib (Zotero), ris (EndNote) | **NOUVEAU** — `document-parser.ts` (port épuré) | PDF et DOCX ne sont PAS portés : ils réutilisent `src/lib/articles/extraction.ts` (extractPdf/extractDocx) — zéro duplication de la chaîne article-imports |
| S17 | Import URL web/arXiv (`/api/flashcards/import-url`) + import en lot N fichiers + listes d'URLs + barre de progression | **NOUVEAU** — 2 routes + UI batch | 0 route import-url existante ; garde-fou SSRF ajouté (boucle/privées bloquées) — durcissement non présent dans la source |
| S18 | Saut direct « Localiser » (highlights/sections/affirmations → Spotlight centré) + `highlightEntries` avec offsets exacts | **AMÉLIORATION** de la synchro CA-4 — boutons Localiser câblés sur le mécanisme de scroll existant | Aucun nouveau modèle ; réutilise l'écran scindé v1 |
| S19 | Confort de lecture : thème Papier/Sépia/Sombre, taille de texte, espacement dyslexie — scoped au lecteur du module | **NOUVEAU** — options locales du module | next-themes global (clair/sombre) inchangé ; sépia/dyslexie/taille inexistants |
| S20 | Métadonnées source : `sourceFormat`, `sourceUrl` + persistance (analysis JSON passthrough, 0 migration Prisma) | **NOUVEAU** — champ affiché sur la fiche + exports | Le schéma Flashcard v1 est inchangé (colonne `analysis` libre) ; le registre knowledge-core reste INTACT (14 modules / 29 modes) |

## 6. Architecture du delta

- `src/lib/flashcards/` : `bibliography-formatter.ts`, `document-parser.ts`, `office-export.ts` (nouveaux) ; `types.ts`, `engine.ts`, `exports.ts` (delta porté).
- API : `POST /api/flashcards/import-file` (multipart lot multi-formats ; pdf/docx via extraction.ts) ; `POST /api/flashcards/import-url` (SSRF-guard + parseHtmlToMarkdown) ; `POST /api/flashcards/restore` (backup JSON) ; `GET /api/flashcards/export?format=md|bib|ris|csv|docx|xlsx|anki|json` (+ `style=apa7…&annotated=1`).
- UI : `src/modules/flashcards/` — sous-vues 3→5 (Analyse / Spotlight / Comparer / Bibliographie / Bibliothèque & Matrice) ; composants `study-recall-deck.tsx`, `study-comparison-panel.tsx`, `bibliography-panel.tsx` ; Localiser ; confort de lecture ; import lot + progression.

## 7. Critères d'acceptation v2

- **CA-10** : l'analyse affiche un Plan d'étude détecté et un score /100 à 8 signaux ; la synthèse revue mentionne le plan d'étude.
- **CA-11** : chaque fiche générée produit des cartes Q/R (Méthode/Résultat/Limite/Comparaison/Concepts) consultables en deck retournable avec export Anki .tsv.
- **CA-12** : sélectionner ≥ 2 fiches → vue Comparer : barres de qualité, concepts communs vs uniques, tableau critère par critère, synthèse transversale avec étude la plus rigoureuse.
- **CA-13** : Bibliographie 1-clic — 6 styles corrects, option annotée, copie presse-papiers, téléchargement .docx/.bib/.ris.
- **CA-14** : exports étendus — .xlsx (3 onglets), .docx multi-fiches, .anki .tsv, backup JSON téléchargeable puis restauré (comptage avant/après identique).
- **CA-15** : import direct d'un .pptx/.tex/.html/.bib/.ris produit une (ou plusieurs, bib/ris) fiche(s) analysée(s) sans passer par article-imports ; pdf/docx continuent de passer par ImportedDoc.
- **CA-16** : import d'une URL publique → fiche analysée (sourceFormat = url, URL conservée) ; URL locale/privée → rejet SSRF.
- **CA-17** : « Localiser » sur un point clé / une section / une affirmation → Spotlight ouvert centré sur la phrase exacte.
- **CA-18** : confort de lecture — bascule Papier/Sépia/Sombre, taille de texte, espacement dyslexie effectifs dans le lecteur, sans toucher au thème global de l'app.
- **CA-19** : import en lot N fichiers avec barre de progression ; compteur bibliothèque incrémenté.
- **CA-20** : non-régression — vitest verte, lint 0, garde-fou bases synchrones (0 migration Prisma), registre knowledge-core inchangé.
