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
