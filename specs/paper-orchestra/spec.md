# Spec — Paper Orchestra Studio dans ThesisFrame

Cycle : PAPER-ORCH-20261202-AD
Source : `upload/paper-orchestra/paper-orchestra-studio/` (zip Dropbox, reverse-engineered de google-research/paper-orchestra, Apache 2.0) — 6 134 lignes. Miroir de référence : `docs/source-mirror/paper-orchestra/`.

## 1. Objet

Intégrer, **sans aucune redondance**, la suite multi-agents « Paper Orchestra » : transformer deux matériaux bruts (`idea.md` + `experimental_log.md`) en **manuscrit de conférence LaTeX prêt à soumettre** (CVPR 2025 / ICLR 2025 / NeurIPS 2025 / IEEE TPAMI / ACL 2025), avec littérature P0/P1, figures SVG + scripts matplotlib, revue simulée 3-reviewers sur 9 axes, audit de conformité venue, Citation F1, traçabilité numérique et comparateur v0 vs vN.

## 2. Mapping de non-redondance (inventaire agent + vérifications croisées)

| Capacité source | Verdict | Justification (preuves) |
|---|---|---|
| Templates LaTeX de conférence ×5 | LIBRE (port WIP continué) | Seul `thesis-plan-page.tsx` génère un squelette de THÈSE française, aucune conférence ; flashcards importe du .tex mais ne génère rien |
| OutlineAgent (budgets mots + affectations citations/figures/tableaux par section) | LIBRE | Plans existants : chapitres `targetWordCount` global, articles `[{id,heading,brief}]` sans affectations |
| HybridLiteratureAgent (S2 + arXiv bulk, P0/P1, cutoff, repli) | LIBRE | `citation-check` = vérification UNITAIRE ; `arxiv/search` = recherche mono-requête sans classification P0/P1 ni cutoff strict ni agrégation pipeline |
| PlottingAgent (diagrammes SVG + bar charts depuis tableaux expérimentaux + scripts matplotlib + boucle critique) | LIBRE | Scholia `figure.py` = SVG de corpus statiques ; paper2code = code Python sans figures ; aucun parseur de tableaux markdown |
| Parsing de tableaux expérimentaux markdown → booktabs | LIBRE | flashcards capture le texte des « Tableau N » sans structuration headers/rows |
| SectionWritingAgent (LaTeX complet booktabs, \cref, double-aveugle, équations) | LIBRE | Aucune génération LaTeX de conférence |
| AgentReview ensemble 3 reviewers + méta-revue, 9 axes, Accept/Reject | LIBRE | Scholia `peer.py` = grille déterministe 9 critères lexicaux (≠ axes) ; `peer-review.ts` = mono-reviewer LLM gravités FATAL/MAJEUR/MINEUR |
| Audit formatage venue (captions, \linewidth, anonymat, budget pages) | LIBRE | Rien d'équivalent |
| Citation F1 P0/P1 + traçabilité numérique des claims | LIBRE | eval-harness évalue la QUALITÉ DES CITATIONS d'un deep-research (4 axes ≠) ; 8C = 1 score global d'auto-édition |
| Comparateur SxS v0 vs vN (delta par dimension) | LIBRE | Comparateur existant = études entre elles (flashcards), pas versions d'un manuscrit |
| Bundle Overleaf .zip + exports docx/md/tex/bib | LIBRE | Zip-export paper2code = paquet code, pas manuscrit |
| **BibTeX metadata → @article + clé auto** | **RÉDONDANT — réutilisé** | `makeCitationKey`/`buildReferencesBibTeX` du port (pattern des 3 implémentations existantes `references/bibtex`, `flashcards/exports.ts`, `arxiv/search`) : seule l'agrégation pipeline (citation_map.json, F1) est nouvelle |
| **Infra LLM (BYOK)** | **RÉDONDANT — réutilisée** | `resolveAiConfig` + `generateCompletion` + 27 providers ; le moteur orchestra reste déterministe local, prompts exposés pour audit |
| **Job runner** | **Non requis** | Pipeline local < 1 s (déterministe) : exécution synchrone route API, pas de handler worker |
| Registre knowledge-core (14 modules / 27 modes) | INTACT | 0 module/mode ajouté — capteur budget inchangé |
| Harper / field-analysis / eval-harness / 8C / Scholia / flashcards | Non doublés | Vérifications croisées : 0 hit « conference/manuscript latex/overleaf/booktabs » hors thèse |

## 3. Architecture livrée

Convergence de deux instances de travail simultanées (WIP + seconde instance active pendant la session) — arbitrage documenté en recette § Contexte.

- `src/lib/orchestra/` (port 1:1) : `types.ts` (24 types), `templates.ts` (5 venues avec `preambleLatex` + `guidelinesMd`), `samples.ts` (3 kits démo CVPR/ICLR/ACL-FR), `outline-agent.ts`, `literature-engine.ts`, `table-plot-agent.ts`, `autoraters-engine.ts`, `manuscript-builder.ts` (buildBooktabsLatex + buildCompleteManuscript), `pipeline.ts` (orchestrateur 5 stages → `runPaperOrchestraPipeline`), `prompts.ts` (buildAllAgentPrompts), `exports.ts` (Overleaf zip / docx OOXML / markdown, Buffers serveur), `literature-api.ts` (S2 → arXiv Atom, timeouts 5,5/6,5 s), `types-defaults.ts`.
- Routes API (dossiers scaffoldés du WIP, implémentés) :
  - `GET /api/orchestra` — historique 30 derniers (`{ data: runs }`, JSON lourds exclus) ; `POST` — pipeline (zod : `ideaMd`/`experimentalLogMd` ≥ 40 car, `config` requis avec defaults, `liveLiterature` ≤ 3 requêtes × 6 papiers dédupliquées par citationKey, `enrichAi` → réécriture LLM abstract + verdict avec repli déterministe silencieux, `engineUsed` reflète le mode effectif) ; réponse `{ data: { …result, runId, durationMs, aiWarning, livePapersFetched } }`.
  - `GET /api/orchestra/[id]` (`{ data: { …meta, result } }`) / `DELETE` (`{ data: { id } }`).
  - `POST /api/orchestra/export` — body `{ runId, format: 'overleaf'|'tex'|'bib'|'docx'|'md' }` → attachments horodatés.
  - `POST /api/orchestra/literature` — recherche live {query, cutoffDate, limit} (`{ data: { papers, sourceUsed } }`).
- Modèle Prisma `OrchestraRun` (JSON-dans-String config/result ; `overallScore`/`decision` dénormalisés pour le tri) — **0 colonne sur les modèles existants**.
- UI `src/modules/orchestra/orchestra-page.tsx` : matériaux (2 zones + 3 kits), config (venue, cutoff, langue, raffinements, plotting, anonymat, live, enrichissement IA), journal des agents (5 stages horodatés), onglets Plan / Littérature / Figures (SVG sanitisé `sanitizeSvg` + script Python repliable) / Manuscrit (sections + LaTeX v0/vN) / Autoraters (2 revues 9 axes avec ensembles reviewers, audit formatage, F1 + traçabilité, SxS, itérations), exports 1-clic (download blob + nom Content-Disposition), historique (charger/supprimer). Navigation : ViewId `paper-orchestra`, icône `FileCode2` (déjà dans ICON_MAP), catégorie Rédaction.

## 4. Bases (Constitution art. 5)

- `db:push` base vive : table `OrchestraRun` créée ; **survie prouvée** docs=4/refs=4/chapters=7 (avant=après).
- Blob historique `db/custom.db` resynchronisé au schéma via plumbing (hash-object → update-index --cacheinfo, skip-worktree S maintenu, base vive jamais lue par git) ; `db/urbanisme-test.db` resynchronisée via schéma temporaire URL absolue.
- Garde-fous CI simulés : `migrate diff --exit-code` exit 0 ×2.

## 5. Critères d'acceptation (recette navigateur)

- CA-1 : chargement kit démo CVPR → pipeline complet < 1 s, 5 stage logs, 3 figures SVG valides, 2+ tableaux parsés.
- CA-2 : Manuscrit LaTeX conforme venue : `documentClass` correct, booktabs (`\toprule`/`\midrule`/`\bottomrule`), `\cref{}`, captions position venue (below pour CVPR), bibliographystyle correct.
- CA-3 : Littérature P0/P1 avec clés BibTeX stables, references.bib complet.
- CA-4 : AgentReview v0 → vN : score qui augmente, décision Accept en vN, ensemble 3 reviewers.
- CA-5 : Citation F1 100 % P0 recall en vN ; traçabilité numérique : tous les claims des tableaux présents dans le LaTeX.
- CA-6 : Audit formatage : anomalies v0 corrigées en vN (captions above pour ICLR, statements reproducibility).
- CA-7 : SxS : Δ overall positif, gagnant vN.
- CA-8 : Persistance : run en historique, rechargement depuis un autre onglet, suppression.
- CA-9 : Exports : Overleaf zip (contenu main.tex + references.bib + figures + plot_scripts + outline.json + citation_map.json + agent_review_report.json), docx authentique, tex/bib/md.
- CA-10 : Recherche live S2/arXiv (ou repli propre hors-ligne).
- CA-11 : Suite vitest vert + lint 0 + tsc prod 0 ; responsive 390 px.

## 6. Choix d'implémentation notables

- Écart source vs port : le standalone HTML et la CLI sont remplacés par le module ThesisFrame (navigation native) ; le mode « BYOK LLM » de la source (5 providers maison) est porté via l'infra existante (`resolveAiConfig` + `generateCompletion` : enrichissement IA optionnel du résumé et du verdict SxS, repli déterministe silencieux) — les prompts des 5 agents restent exposés dans `result.agentPrompts` pour audit (zéro duplication de client LLM).
- Sanitisation SVG côté UI (`sanitizeSvg` : strip `<script>`/`on*`/`javascript:`) avant injection — le contenu SVG embarque des textes dérivés de idea.md.
- `docs/source-mirror/paper-orchestra/` conservé comme référence hors lint/tsconfig (déjà ignorés par la config établie).
- tsconfig : ajout de `"upload"` aux excludes (extract zip git-ignoré, jamais compilé — isole le typecheck).
