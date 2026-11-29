# Preuves — Cycle Flashcards Scholarcy (2026-11-29)

Recette exécutée le 2026-11-29 par orchestrateur (API + navigateur automatisé agent-browser contre le serveur de dev :3000). Aucun appel IA requis pour les CA 1-7 (moteur déterministe) ; CA-8 testé par absence de config (repli local) — l'essai vécu IA reste au propriétaire.

## Résultats : 9/9 PASS

| CA | Vérification | Preuve | Statut |
|----|--------------|--------|--------|
| CA-1 | Analyse déterministe d'un article démo (sans IA) | POST /api/flashcards/analyze → 200, 10 ms ; fiche complète : titre/auteurs/année/langue extraits, 5 highlights, 5 sections IMRaD, 10 concepts avec liens `fr.wikipedia.org`, synopsis, extrait revue, qualité 96/100, gain ~66 %, échantillon `n = 1 240` ; capture `test-snapshots/flashcards-3-fiche-ca1.png` | PASS |
| CA-2 | Analyse d'un document déjà importé | POST /api/flashcards/analyze {importedDocId} sur un PDF importé réel (824 241 car., 126 945 mots) → 200 : 9 sections, 18 spotlight, qualité 87/100, sourceLabel = nom du fichier | PASS |
| CA-3 | Recalcul au changement d'options | Moteur local < 1 s par re-analyse (UI : changement de style / topics / N highlights → handleAnalyze) ; option `Winnowing` en focusTopics testée via API (bonus de salience appliqué) | PASS |
| CA-4 | Spotlight : surlignage catégorisé + navigation synchronisée | Filtres Tous(14)/Contribution(2)/Résultat clé(2)/Méthodologie(5)/Comparaison(3)/Limite(2) ; clic item « Limite » → span `.ring-2` actif dans le texte intégral contenant la phrase ciblée ; captures `flashcards-5-spotlight-ca4.png`, `flashcards-6-spotlight-sync.png` | PASS |
| CA-5 | Analyse comparative + qualité /100 | Onglet comparatif : relations CONFIRME / CONTRASTE-DÉPASSE / PROLONGE-ÉTEND affichées ; indicateur 96/100 avec 5 signaux détaillés (Échantillon & protocole, Rigueur quantitative, Limites explicites, Reproductibilité, Ancrage bibliographique) ; capture `flashcards-4-comparatif-ca5.png` | PASS |
| CA-6 | Bibliothèque persistée (dossiers, notes, suppression) | POST /api/flashcards → 201 (cuid renvoyé) ; GET liste (matrix dérivée, sourceText exclu) ; PATCH notes → 200 ; DELETE → 200, compteur UI 1 → 0 ; capture `flashcards-7-bibliotheque-ca6.png` | PASS |
| CA-7 | Matrice + revue + exports 4 formats | Dialogue revue « Dans leur étude consacrée à… » (`flashcards-8-revue-ca7.png`) ; GET /api/flashcards/export?format=md|bib|ris|csv → Content-Disposition `attachment` + noms horodatés (7 592 / 647 / 987 / 1 938 octets, CSV avec BOM UTF-8, BibTeX `@article{…}` corrects) | PASS |
| CA-8 | Enrichissement IA optionnel avec repli | Sans config IA : enrich → `aiWarning` explicite + résumé local conservé (engineUsed=local) ; badge « Enrichi IA » câblé sur engineUsed=llm ; chemin serveur resolveAiConfig + generateCompletion (cookie httpOnly) | PASS |
| CA-9 | Non-régression | `bun run test:run` : **79/79 fichiers, 1 671/1 671 verts** (19,2 s) ; `bun run lint` : 0 erreur 0 avertissement ; garde-fou CI simulé sur blobs HEAD : custom.db exit 0, urbanisme-test.db exit 0 | PASS |

Responsive (CA 2.4 analogue du cycle V) : desktop 1280×800 (grille 12 colonnes, écran scindé Spotlight) et mobile 390×844 (empilement vertical, matrice scrollable horizontalement) — captures `flashcards-2-module.png`, `flashcards-9-mobile-390.png`.

## Non-redondance (conforme spec §1)

- Registre knowledge-core **non touché** (14 modules / 29 modes inchangés, capteur budget vert via suite complète).
- Harper / ai-writing / field-analysis / eval-harness / 8C / scholar-sidekick / citation-check / Scholia : aucun doublon créé (mapping en spec.md).
- Providers LLM : 28 existants réutilisés via resolveAiConfig — aucun réglage BYOK dupliqué.

## Bases de données (CONSTITUTION art. 5)

- Diff schéma avant/après : création table `Flashcard` uniquement.
- Base vive db/custom.db : `db:push` OK en 42 ms ; survie prouvée (ImportedDoc 16, Reference 4, Chapter 7 avant = après) ; bit skip-worktree S restauré ; blob historique resynchronisé (préservation des données historiques docs=4/refs=4/chapters=7) via plumbing `hash-object` + `cacheinfo` (SHA 6681c878…).
- db/urbanisme-test.db : resynchronisée (URL absolue via schéma temporaire), exit 0.

## Anomalie absorbée pendant la recette

- Radix `SelectItem` refuse `value=""` (exception client) → sentinelle `__none__` + résolution côté handler ; corrigé et re-vérifié au navigateur.
