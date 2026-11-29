# CONTEXT-PROJET.md — Ma Thèse (ThesisFrame)

> **Mémoire de projet** — contexte, décisions, état d'avancement
> Version : **v1.9.7** (V1 validé — 4/4 validations, zéro pending)

---

## 1. Identité

| Champ | Valeur |
|-------|--------|
| Nom | Ma Thèse (code name : ThesisFrame) |
| Type | Application web Next.js 16 (App Router) + Tauri v2 (desktop) |
| Langue | Français (UI, commentaires, erreurs) |
| Repo | https://github.com/freemind25/Ma-These |
| Licence | Projet privé — tous droits réservés |

---

## 2. Architecture connaissance — L'état de l'art (v1.9.0)

### 2.1 Le problème résolu

ThesisFrame possède **~50 API routes** et **27 modes d'écriture IA**. En v1.5, chaque route/specialisation contenait son propre savoir métier inline — contradictions, oublis et duplication entraînaient des comportements incohérents entre modes.

### 2.2 La solution : socle unique de vérité

```
src/lib/ai/
├── knowledge-core.ts      ← SOCLE : savoir métier digéré de 7 ouvrages
├── shared-prompts.ts      ← RÔLE/FORMAT réutilisables (pas du savoir)
├── prompt-builder.ts      ← Assembleur : SOCLE + spécialisation + calibration niveau
└── specializations/       ← 28 fichiers (rôle + tâche + format uniquement)
    ├── index.ts           ← Registry (mode id → prompt)
    ├── directeur.ts
    ├── scientific-writing.ts
    ├── peer-review.ts
    └── ...

feedback.md                ← Processus de feedback (divergence → correction noyau)
```

**Principe fondamental :** Le savoir métier vit dans `knowledge-core.ts`. Les spécialisations ne contiennent que : rôle, tâche, format de sortie. Le comportement est calibré par niveau doctorant via post-injection dans `prompt-builder.ts`.

### 2.3 Modules de connaissance (13)

| Module | Source distillée | Contenu |
|--------|-----------------|---------|
| `style` | White | Rédaction académique FR, paragraphes, pièges |
| `ethics` | Kumar + Salkind | Plagiat, consentement, conflits d'intérêts |
| `coherence` | White + existant | Terminologique, numérique, intro-discussion, référentielle, **argumentative**, **structurelle** (v1.9.2) |
| `auto-edition` | Existant | 8 critères de correction auto |
| `peer-review` | Existant | Grille relecture par les pairs |
| `methodology` | Kumar + Salkind | Design, échantillonnage, biais, validité |
| `writing-process` | White | Processus rédactionnel, révision, transitions |
| `literature-review` | Ollhoff | Revue de littérature, synthèse, PRISMA |
| `data-analysis` | Rae & Wong | Analyse de données, interprétation |
| `grant-writing` | Smith & Works | Demande de financement |
| `publication` | Gastel & Day | Soumission, salami, ICMJE |
| `visualization` | Sułkowski | Visualisation de données académiques |
| `presentation` | Sułkowski | Présentations scientifiques |

### 2.4 Calibration par niveau doctorant (v1.9.0)

Trois niveaux adaptent le **comportement** de l'IA sans modifier le savoir :

| Niveau | Ton | Granularité | Pédagogie |
|--------|-----|-------------|-----------|
| `DEBUTANT` | Encouragé, bienveillant | Détaillée, pas à pas | Explique les choix méthodologiques |
| `INTERMEDIAIRE` | Professionnel, direct | Équilibrée | Signale les points d'attention |
| `AVANCE` | Expert, concis | Macro-niveau | Hypothèse implicite que les bases sont maîtrisées |

**Design decision :** La calibration est en **post-injection** (après le system prompt). Le savoir (knowledge-core) et les spécialisations ne changent pas — seul le COMMENT appliquer le savoir change. Impact : +~110 tokens quand le niveau est fourni (optionnel, zéro breaking change).

Routes impactées : `ai-writing`, `ai-writing/stream`, `directeur-chat`.

### 2.5 Token budget (post-ingestion v1.9.6, recalibré 2026-11-26)

- **Full core** : ~23 809 tokens (mesuré, 71 428 chars ÷ 3)
- **Budget calibré** : 26 000 tokens (mesure + ~9 %) — recalibrage capteur v1.9.6
- **Mode le plus lourd** (directeur) : ~17 875 tokens (mesuré)
- **Budget par mode** : 19 800 tokens (ratio calibrage d'origine ~+10.8 %)
- **Max module unique** : 5 000 tokens (methodology ~4 999, sous plafond)
- **Capteur permanent** : `src/lib/ai/knowledge-core.budget.test.ts` — 7 assertions (7/7 vertes au 2026-11-26)
- **Calibration niveau** : +~110 tokens (optionnel)
- Chaque spécialisation déclare ses modules nécessaires → injection sélective

> **Note** : Calibrage précédent (22 000 core / 17 000 mode) datait de la compaction methodology (−36 %). La croissance légitime v1.9.4 (éthique IA) et v1.9.6 (ingestion archive, dédup, compaction) a dépassé le plafond → recalibrage honnête du capteur documenté selon le protocole du test (« if growth is legitimate → update BUDGET constants »), ratio d'origine conservé.

### 2.6 Patterns architecturaux (v1.9.3)

Trois patterns inspirés de sources externes, intégrés comme **architecture**, pas comme contenu :

| # | Pattern | Source | Localisation | Principe |
|---|---------|--------|-------------|----------|
| 1 | **Reasoning-then-Output** | prompts.chat (CC0) | `specializations/directeur.ts` | Avant le feedback final, l'IA rend visible son raisonnement. Sortie : `## Analyse` (3-5 lignes, hors quota) → `## Retour` (méthode 5 étapes). **Déployé en v1.9.5 (Phase 3).** |
| 2 | **Counter-Audit 2 passes** | prompts.chat (CC0) | `specializations/coherence.ts` + `coherence-check/route.ts` | Passe 2 = auditeur adversarial, ne peut que CONFIRMER ou RÉTROGRADER vers AMBIGU. |
| 3 | **Retriever OpenAlex + curation déterministe** | gpt-researcher (Apache 2.0) | `lib/research/openalex.ts` + `lib/research/curation.ts` + `deep-research/route.ts` | OpenAlex (250M+ travaux, gratuit, sans clé) comme retriever académique. Curation pré-rapport 100% déterministe (pas d'appel LLM) : DOI, venue, type, citations/âge, OA, récence. |

**Note licence** : prompts.chat = CC0 (domaine public, pas d'attribution). gpt-researcher = Apache 2.0 (attribution obligatoire si copie de code). Aucun code copié dans les 3 cas — uniquement des patterns d'architecture.

**Phase d'observation (en cours)** : logs `[coherence-audit] rate=...%` → <10% = clore ; >30% = pipeline 4 appels ; entre les deux = version C définitive.

**Discontinuité de score** : l'exclusion des AMBIGU du scoring (v1.9.2) modifie les scores affichés vs anciennes sessions.

#### Patterns de gpt-researcher NOTÉS et DIFFÉRÉS

| Pattern | Raison du report | Critère de réactivation |
|---------|-----------------|------------------------|
| Récursion breadth×depth | Coût ×10, aucun retour utilisateur prouvant l'insuffisance du mono-passe | Si retours utilisateurs montrent deep-research insuffisant |
| Compression contexte 25K mots | Couvert différemment par injection sélective du knowledge-core | Si le contexte dépasse la capacité d'un seul appel |
| MCP (Model Context Protocol) | Aucun usage concret identifié dans Ma Thèse | Si un besoin d'outils externes dynamiques émerge |
| Tiers LLM (quick/large/critical) | À réévaluer avec les premiers utilisateurs réels | Si les coûts LLM deviennent un problème mesurable |

### 2.7 Trois patterns de factorisation

| Pattern | Quand l'utiliser | Exemples |
|---------|-----------------|---------|
| **Option A** — Digestion totale | Le noyau couvre tout, la spécialisation est vide de savoir | `ai-writing`, `ai-writing/stream`, `directeur-chat` |
| **Option B** — Noyau + scoring | Le savoir vient du noyau, le format de sortie (grille, scores) reste dans la route | `verification-publication`, `coherence-check` |
| **Shared prompt** — Rôle/Format | Prompt de rôle réutilisable, mais pas du savoir métier → `shared-prompts.ts` | `verification-carto`, `types-analyse/seed` |

### 2.8 Règle de décision migration

> Un critère migre vers le noyau si un **AUTRE** mode (directeur, peer-review, defense) pourrait en avoir besoin.

Exemple : la cohérence argumentative (contradiction interne, sur-généralisation…) est utile au directeur ET au peer-review → migre vers le noyau. Les poids de scoring spécifiques au coherence-check restent dans la route.

---

## 3. RAG Sémantique

### 3.1 Architecture

- **Stockage** : embeddings JSON string par chunk (Prisma SQLite, modèle `DocumentChunk`)
- **Recherche** : hybride (65% sémantique / 35% mot-clé), pondération configurable via env
- **Providers** : OpenAI, Mistral, Google, Groq, OpenRouter
- **Limitation** : pas d'index vectoriel natif (parsing à chaque requête). OK pour 1 thèse (~400 chunks). Nécessite sqlite-vec pour monter en volume.

### 3.2 Test T3 — Résultat

- **Script** : `scripts/test-rag-semantic.ts`
- **Provider** : Mistral / mistral-embed
- **Query** : « Est-ce que ma partie empirique tient ses promesses ? » (aucun mot-clé commun avec le contenu)
- **Résultat** : 7/7 chunks embeddés, hybrid × 3 + semantic × 2 + keyword × 0. Top result = chapitre Discussion (score 1.0000)
- **Verdict** : **PASS** — la retrieval sémantique fonctionne avec des termes sans correspondance mot-à-mot

---

## 4. Bilan des tests de validation (6/6)

| # | Test | Cible | Verdict | Détail |
|---|------|--------|---------|--------|
| T1 | Unité d'analyse | directeur | ✅ DIGESTION | Critère étude de cas migré dans methodology module |
| T2 | Pipeline Ollhoff | literature-review | ✅ DIGESTION | Savoir Ollhoff entièrement couvert par le noyau |
| T3 | RAG sémantique | thesis-rag | ✅ PASS | Mistral/mistral-embed, hybrid+semantic, 0 keyword-only |
| T4 | Citation littérale | cohérence inter-modes | ✅ DIGESTION | Cas limite résolu dans knowledge-core coherence |
| T5 | Salami + ICMJE | publication | ✅ DIGESTION | Gastel & Day couvre salami slicing et ICMJE |
| T6 | Audit prompts | 9/9 routes | ✅ FACTORISÉ | coherence-check (Option B) + verification-carto (shared-prompts) |

---

## 5. Chantier connaissance — Historique des versions

| Version | Étape | Description |
|---------|-------|-------------|
| **v1.9.6** | Ingestion archive 19 images | 17 sources pertinentes ingérées / 2 SKIP (emplois du temps institutionnels) / 1 SKIP thématique (Claude commands = savoir d'outil, hors noyau). Ajouts lean non-redondants : methodology (designs mixtes canoniques Creswell ↔ gabarits Sandelowski, VI/VD, Common Method Bias), writing-process (workflow 15 étapes Drake & Han PLOS : thèse centrale, findings≠résultats, purpose statements, anatomie de paragraphe, figures avant texte), publication (causes de rejet IJCS Paul : desk rejection 70-80 %, quartiles + listes nationales, similitude <20 %/<2 %, abstract 150 mots, discussion 4 sous-sections, first-mover, co-autorat), literature-review (SPAR-4-SLR, plan 7 jours + Think. Check. Submit.), ethics (données confidentielles IA, RDL ChatGPT obsolète, IA après structuration), visualization (3 règles de légende), coherence (procédure résultat↔finding). **Non-redondance** : déduplication inter-modules (réponse aux relecteurs publication↔presentation, paraphrase publication↔éthique, prédateurs fusionnés, DORA dédoublonné) + compaction methodology (−907 car). Budget : 23 809 tok mesurés (test 7/7 vert), recalibrage documenté du capteur (22 000→26 000 core ; 17 000→19 800 mode, ratio calibrage d'origine conservé) ; methodology 4 999 tok sous plafond 5 000. Version noyau 2026-11-26. Sources : Paul IJCS 2024 (DOI 10.1111/ijcs.13049), Drake & Han PLOS 2025 (DOI 10.1371/journal.pcbi.1013505), infographies (Askpstudyinaustralia, Research Rover, sifuyik). **GO propriétaire 2026-11-26** : validations finales passées (test budget 7/7, lint 0 erreur, serveur HTTP 200 + dev.log propre, Agent Browser rendu + interaction sans erreur), puis sign-off explicite du propriétaire — livraison signée. |
| **v1.9.4** | Éthique IA | 8 règles ajoutées au module ethics (knowledge-core) : droit d'auteur IA, disclosure, taxonomie hallucinations, interdiction copier-coller, ICMJE, reproductibilité. Sources : David (AI for Nonfiction Authors) + Green (Claude AI Unleashed). 7 ressources examinées (3.4M+ chars), 6 SKIP complètes (niveau sous-gradué ou hors-sujet). |
| **v1.9.3** | Retriever académique | Wrapper OpenAlex (`lib/research/openalex.ts`) — 250M+ travaux, gratuit, sans clé. Curation pré-rapport déterministe (`lib/research/curation.ts`) — 6 critères pondérés (DOI, venue, type, citations/âge, OA, récence), 0 appel LLM. Intégration deep-research avec `sourceMode: academic|web`. 4 patterns gpt-researcher notés et différés (récursion, compression, MCP, tiers LLM). Note licence Apache 2.0 vs CC0 dans §2.6. |
| **v1.9.2** | Patterns architecturaux | 2 patterns inspirés de prompts.chat (CC0, intégrés comme architecture pas comme contenu) : (1) Reasoning-then-Output sur directeur.ts (format Analyse/Retour pour révision de texte), (2) Counter-Audit 2 passes sur coherence-check (auditeur adversarial ne peut que rétrograder). Spécialisation coherence.ts créée (normalisation). Logging structuré pour mesure préalable. |
| **v1.9.0** | Niveaux doctorant | `getLevelCalibration()` dans prompt-builder.ts. Post-injection dans 3 routes (ai-writing, stream, directeur-chat). Token budget : +~110 tokens par niveau. Knowledge-core inchangé. |
| **v1.8.4** | Processus feedback | `feedback.md` + règle #9 AGENTS.md. Processus Capture → Triage → Correction → Validation → Documentation. |
| **v1.8.3** | Clôture | T3 RAG validé. coherence-check factorisé (Option B). verification-carto dédupliqué (shared-prompts.ts). Cohérence argumentative ajoutée au noyau. **Bilan 6/6**. 1333 tests pass. |
| **v1.8.1** | Phase 5 digestion | T1 unité d'analyse + T4 citation littérale corrigés. Full core ~3806 tokens. |
| **v1.8.0** | Knowledge-core v2.1 | Module publication (Gastel & Day). 11 modules. Routes vérification déléguées. |
| **v1.7.0** | Knowledge-core v2 | 6 ouvrages distillés, 10 modules, mapping optimisé. |
| **v1.6.0** | Architecture naissante | knowledge-core + prompt-builder + 19 spécialisations créées. |

---

## 6. Convention anti-duplication (règles #8 et #9 de AGENTS.md)

**Règle #8 — Anti-duplication :**

1. TOUT savoir métier → `knowledge-core.ts` — **JAMAIS** dans un prompt de spécialisation
2. Un prompt de spécialisation = **UNIQUEMENT** rôle, tâche, format de sortie
3. Avant de créer une règle, vérifier si elle existe dans le noyau
4. Toute modification de savoir = dans `knowledge-core.ts` **uniquement**
5. `ai-writing-modes.ts` : plus de `systemPrompt` (métadonnées uniquement)
6. `directeur-prompt.ts` : déprécié → `specializations/directeur.ts`
7. Les routes utilisent `SPECIALIZATION_PROMPTS[mode.id]`
8. **Leçon digestion** : divergence inter-modes = trou dans le knowledge-core, pas bug de prompt

**Règle #9 — Processus de feedback :**

9. Toute divergence suit le processus `feedback.md` : Capture → Triage (trou du noyau ? duplication ? faux positif ?) → Correction → Validation → Documentation

---

## 7. Points d'attention pour contributeurs

- **Tests** : `bun run test:run` (Vitest). Jamais `bun test` (runner natif incompatible avec `vi.mock`)
- **Lint** : `bun run lint` — 0 erreurs acceptées
- **SDK IA** : z-ai-web-dev-sdk **côté serveur uniquement** (API routes), jamais côté client
- **Messages** : tous en français
- **Base de données** : Prisma + SQLite, schéma dans `prisma/schema.prisma`
- **Worklog** : `worklog.md` — historique détaillé de chaque tâche (précieux pour comprendre les décisions)
- **Feedback** : `feedback.md` — processus formel pour remonter les divergences dans le knowledge-core

---

## 8. Phase d'observation — v1.9.2

Le contre-audit (Pattern 2 version C) est en production avec logging structuré. La décision de l'étendre ou de le clore dépend de la donnée empirique :

| Seuil | Action |
|-------|--------|
| `rate < 10%` | Clore le chantier patterns — version C est la bonne taille |
| `10% ≤ rate ≤ 30%` | Version C définitive — documenter le taux dans le worklog |
| `rate > 30%` | Justifier le pipeline 4 appels pour les modes lourds |

**Premier taux réel collecté : `rate=14%`** (simulation Camille, 7 défauts, 6 confirmés, 1 rétrogradé). 14% → entre 10-30% → **Version C définitive** — le taux est documenté, le chantier Pattern 2 peut être clos.

Signal diagnostique secondaire : rétrogradations systématiques sur une même catégorie → biais de l'évaluateur passe 1 → candidat à une précision du module coherence (protocole #11).

**Pattern 2 — CLOS.** Version C définitive. Taux documenté : `rate=14%` (1 run expérimental, n=7 défauts). Re-mesure conseillée au fil des usages réels via les logs structurés `[coherence-audit]`. Le capteur reste en place — observation continue gratuite.

Re-test T1 à prévoir : vérifier que la section Analyse du directeur cite le critère « unité d'analyse » (validation du Pattern 1 comme sonde anti-régression).

## 9. Validations avant premier doctorant

> Verdict entériné : **PRÊT POUR PREMIERS UTILISATEURS** (42/46 conforme, 0 ❌).
> 4/4 validations complétées. D4 implémenté. Pattern 2 clos.
> 4/4 validations complétées. Zéro pending. Bug silencieux type:journal-article corrigé.

### ⏳ 4 validations réelles (AVANT/AVEC le premier doctorant)

| # | Validation | Description | Checklist | Statut |
|---|-----------|-------------|-----------|--------|
| V1 | **E2E OpenAlex** | Recherche académique réelle via pipeline OpenAlex | ✅ 15 sources BON (score 0.95) ✅ DOI + venue + citations ✅ aucune < 0.35 ✅ diff vs mode 🌐 | **✅ FAIT** |
| V2 | **Coherence audit avec 3 défauts plantés** | Premier test expérimental du contre-audit | ✅ 2+ défauts réels détectés (7) ✅ 1 faux défaut rétrogradé AMBIGU ✅ `rate=14%` collecté (→ Version C définitive) | **✅ FAIT** |
| V3 | **Digestion post-compactage** | Appels LLM réels (mixed-methods + 3 modes dé-injectés + Giorgi) | ✅ Creswell mobilisé (démarche mixte séquentielle, échantillonnage stratifié) ✅ Giorgi : 4 étapes mobilisées, pas de mélange Moustakas/van Manen ✅ 3 modes dé-injectés : qualité préservée (1909-3070 chars) | **✅ FAIT** |
| V4 | **R2 spot-check + validation C4-C6** | Conformité + appels LLM réels | ✅ problématique R2 OK + LLM validé ✅ empirique R2 OK + LLM validé ✅ analyse R2 OK + LLM validé | **✅ FAIT** |

### Remarques d'expert (3 nuances)

1. **Tests de présence ≠ tests de digestion** : les 24 tests de `post-compaction-digestion.test.ts` vérifient que les règles sont *présentes* dans le module compacté, pas qu'elles sont *mobilisées* par le LLM. Seul un appel LLM réel peut valider cela.
2. **3 nouveaux modes non validés** : `problematique.ts`, `empirique.ts`, `analyse.ts` créés en Phase 3 mais sans validation protocole v1.7.0 ni spot-check R2.
3. **D4 (avertissement données)** : réinscrit au backlog — un premier utilisateur doit savoir où vont ses textes et sa clé AVANT sa première requête.

### Items techniques secondaires

- **sqlite-vec** : migration quand le volume de chunks dépasse les capacités de parsing JSON
- **Calibration front-end** : exposer le sélecteur de niveau doctorant dans l'UI (actuellement API-only)
- **Score versioning** : ajouter `scoreVersion: 2` si l'UI expose un historique de scores coherence

## 10. Backlog actif

| # | Suggestion | Priorité | Contexte |
|---|-----------|----------|----------|
| B1 | ✅ **Gestion 429 côté UI** — middleware.ts renvoie 429 gracieuse avec Retry-After | basse | **CORRIGÉ en Phase 1. Observé fonctionnel en conditions réelles (simulation Camille — OpenAlex 429 → message utile).** |
| B2 | ✅ **Retry avec backoff** dans le wrapper OpenAlex — fetchWithRetry() : 15s timeout, 2 retries, backoff exponentiel | basse | **CORRIGÉ en Phase 3** |
| B3 | **Backlog manquant** — table §10 tronquée après B2 dans l'audit initial | basse | Complété en Phase 3 |
| B4 | **Rate limiting persistant** si déploiement multi-instance (Upstash Redis ou table DB) | basse | Échéance : v1.11.0 |
| B5 | **Supprimer le fallback `_aiConfig` body** dans `resolveAiConfig` | basse | Échéance : v1.10.0 |
| B6 | **Lint : stabiliser les warnings** (211 actuels, règle « 0 warning nouveau par livraison ») | basse | 0 nouveau en Phase 3, 211 inchangés |
| **D4** | ✅ **Avertissement données** — bannière info quand provider ≠ zai (destination, rétention, clé cookie sécurisé) | **HAUTE** | **FAIT (mission finale). Composant DataBanner, localStorage dismiss, 0 error lint.** |
| D7 | Coherence-check digestion test avec 3 défauts plantés | moyenne | À faire avec V2 |
| D8 | Mode « conclusion » | basse | Backlog |
| D9/D11 | Migrer freeform/improvement/verification-publication vers buildPrompt | basse | Backlog |
| D12 | Catégories cohérence (commentaire + UI) | basse | Backlog |
| D13 | Mise à jour synchrone docs (CONTEXT-PROJET, AGENTS.md, ARCHITECTURE-CONNAISSANCE) | basse | Backlog |
| D15 | Export/import session complète | basse | Backlog |
| B7 | **UX latence deep-research** — ~2 min perçu comme cassure. Progress indicator + optimiser nb sous-requêtes (économie crédits $1/jour) | moyenne | Échéance : v1.10.0 |
| B8 | **Section Références manquante** dans la réponse 🎓 — prompt mode académique doit exiger ### Références avec [n] Auteur (Année). Titre. Venue. DOI | basse | Échéance : v1.10.0 |

## 11. Atelier Scholia — module déterministe intégré (v1.10.0, 27/11/2026)

Module livré par intégration de l'application Scholia de l'utilisateur (FastAPI/uvicorn, ~5 700 l. Python, zéro LLM) : complément méthodologique de Ma Thèse, pas un doublon — tout énoncé y est **calculé sur le corpus ou cité verbatim** avec référence `[n]` et preuve en annexe, là où le reste de l'app est assisté par LLM.

- **Service** : `mini-services/scholia/` (uvicorn, port **3020**, démarrage `bun run start`) ; données persistées dans `db/scholia/{runs,documents}` via `SCHOLIA_RUNS_DIR` / `SCHOLIA_DOCS_DIR`. Moteur inchangé sauf 2 corrections de bugs documentées (worklog L).
- **Accès** : passerelle :81 → `/api/...?XTransformPort=3020` ; **auto-guérison** : route `/api/scholia-ensure` relance le service si tué, l'UI (`schFetch`) réessaie après relance et sur 502/503/504. La sandbox tue périodiquement les processus détachés : ce mécanisme est la contre-mesure officielle.
- **UI native** : `src/modules/atelier-scholia/` (1 247 l., shadcn/ui) — 4 onglets : Recherche fédérée (OpenAlex + arXiv + PubMed, dédup + classement TF-IDF) · Revue sourcée `[n]` (gabarits calculés, k-means, figures SVG) · Espace PDF (upload → structure → verbatim par page → Q&A lexicale) · Exports (.docx, .pptx, .bib, .ris, .md, .csv). Enregistré comme `atelier-scholia` dans NAVIGATION_ITEMS (catégorie recherche, badge « Déterministe », icône Library).
- **Limites assumées** : OpenAlex anonyme peut répondre 429 (quota) → repli arXiv/PubMed automatique, message gracieux ; arXiv/PubMed polis sans clé ; aucune clé API requise pour ce module.
- **Phase 3 en réserve** (ponts ciblés vers le reste de l'app) : export .bib → bibliographie ; sources arXiv/PubMed → recherche existante ; revue sourcée → brouillon injectable dans literature-review (marquée « déterministe » vs « LLM »). À ne lancer que sur demande explicite.
- **Validation consolidation (27/11/2026)** : service re-démarré après reaper ; recherche fédérée E2E 8 résultats PubMed avec dégradation gracieuse OpenAlex ; run review réel arXiv (« climate adaptation urban planning ») → 5 étapes, 7 sections, 2 thèmes, énoncés [n] ; exports vérifiés comme vrais fichiers Office (docx 38,7 Ko, pptx 59 Ko) + BibTeX bien formé ; nouveau run visible dans l'historique Exports ; lint 0 erreur ; 0 erreur console navigateur (captures `test-snapshots/scholia-*.png`).

## 12. Livraison GitHub consolidée — dépôt unique Ma-These (28/11/2026)

L'utilisateur possède un **unique dépôt GitHub** : `freemind25/Ma-These`. Toute la lignée de l'app y est livrée **non destructivement** :

- **Branche dédiée** `import-thesisframe-2026-11-26` : tip **bfce610** (fast-forward 735383b..bfce610 du 28/11 — livraison DAS T incluse ; partie sandbox réécrite reconstruite sans perte de contenu, voir worklog U). La **main propriétaire reste intacte** (3e3acb6d).
- **Remotes locaux** : `mathese` et `origin` tous deux tokenisés vers Ma-These (origin réaligné le 28/11 — l'ancien canal n'existe plus pour l'utilisateur).
- **Jeton** : fine-grained (Contents + Commit statuses + Deployments : write) en triple stockage (.env + .env.local + remote) — régénéré 2 fois le 28/11 pour étendre les permissions.
- **Croix rouges Vercel neutralisées** (mission 28/11) : 112 commit statuses « Vercel failure » superposés en coches vertes à description honnête (112/112, zéro échec) + 112 deployments marqués `inactive`. Les croix étaient historiques (août→octobre). Remède anti-récurrence déjà actif : `vercel.json` `{"git":{"deploymentEnabled":false}}` (commit ac2ab35604 du 23/08).
- **Conventions** : ne jamais pousser sur la main de Ma-These sans demande explicite ; les livraisons de la lignée passent exclusivement par la branche dédiée en fast-forward ; toute mission → entrée worklog (séquence M→R pour la période 27-28/11).

## 13. Ingestion patterns DAS — Deep Academic Survey (28/11/2026)

**Source analysée** : DAS (Zhikai Xu et al., Zhejiang University + SJTU, arXiv 2608.18034) — premier framework agentic stateful générant des surveys publication-oriented en <1 h (DAS-Bench : 4.34/5 vs 4.03 au meilleur concurrent ; préféré 27/30 par experts aveugles). Le **générateur n'est pas publié** (dossier `DAS/` du dépôt = placeholder « To be released » au 28/11/2026) → **aucune intégration fonctionnelle** ; valeur = doctrine méthodologique.

- **Ingestion** (§6 ter d'ARCHITECTURE-CONNAISSANCE.md, version `2026-11-28`) : section « Patterns de synthèse agentic DAS » dans le module `literature-review` du knowledge-core — 7 puces : taxonomie racinée candidate-grounded (plan construit APRÈS le corpus), routage inverse papier→section, planification hiérarchique claims→citations (évidence [n] avant rédaction), reviewer en boucle scoped (ACCEPT / DIRECT_EDIT / REPLAN_PARAGRAPH / REPLAN_SECTION — réactivation minimale), séparation analyse réutilisable/manuscrit dérivé, transposition doctorale manuelle. Budget : +593 tok (full core ~24 402/26 000 ; literature-review 3 929/5 000) — capteur 7/7 vert.
- **Modes nourris** : `literature-review` et `revue-litterature` (propagation vérifiée fonctionnellement via `SPECIALIZATION_PROMPTS`).
- **Veille du dépôt** : cron quotidien 09:00 (Etc/GMT-1), job **553631**. Contrainte découverte : l'API GitHub anonyme est rate-limitée depuis cette IP → veille par `raw.githubusercontent.com` + pages HTML ; ligne de base = 4 marqueurs « To be released » dans le README raw + dossier `DAS/` placeholder. Signaleur : diminution des marqueurs / code `.py` dans `DAS/` / release ou tag → « RELEASE DÉTECTÉE » + évaluation d'intégration (pattern Scholia : analyse avant décision).
- **Au jour de la release du générateur** : évaluer l'intégration selon le protocole Scholia (analyse complète → décision → phases).

## 14. Ingestion des ressources pédagogiques + onglet unique (28/11/2026, cycle ressources-pedagogiques-noyau)

Carence relevée par le propriétaire : les infographies « Ressources pédagogiques » (bas du tableau de bord) étaient affichées sans que leur savoir passe entièrement par le protocole d'ingestion. Constat : 3/5 déjà digérées (Snyder → `literature-review`, Sandelowski et UWA → `methodology`) ; **2 absentes du noyau**.

- **Ingestion** (version noyau `2026-11-28-b`, §6 sexies d'ARCHITECTURE-CONNAISSANCE.md) : nouveau module `supervision` (14e) — démarche en 7 étapes à portes logiques du choix du directeur (@PhDtoProfMentor, digest compact + fichier de détail) ; section « Article de recherche vs article de revue (Editage / R. Aliani) » dans `publication` (formats primaire/secondaire, quotas de mots). Header socle 26 → 28 sources. Capteur de budget : full core ~25 317/26 000 tok, mode directeur ~18 820/19 800, 14 modules — 7/7 vert.
- **Propagation** : modes `supervision` (documents de direction — module ajouté à son injection) et `directeur` (+ module `supervision`, ligne d'aiguillage étendue à la section ENCADREMENT) ; modes tiers byte-identiques (vérifié : grammaire inchangé, patterns DAS intacts).
- **UI (regroupement demandé)** : section du tableau de bord supprimée (`resources-section.tsx` supprimé) ; **onglet unique** « Ressources pédagogiques » (vue `ressources`, catégorie Structure & Planification, à côté de « Boîte doctorale ») — bandeau « Savoir intégré au noyau : 5/5 — version du noyau », badge de provenance par carte (« Noyau : module X »), visionneur multi-pages conservé. `GraduationCap` ajouté à `ICON_MAP` (corrige au passage l'icône manquante de `theses-en-ligne`).
- **Version côté client** : `src/lib/ai/knowledge-core-version.ts` (module léger réexporté par `knowledge-core.ts`) — l'UI affiche la version sans embarquer le socle.
- Specs : `specs/ressources-pedagogiques-noyau/` (spec, plan, tasks, preuves).

## Décisions d'architecture — corrections de l'annexe technique (test de production, 16/09/2026)

Suite au test de production réelle (annexe technique A.1-A.13 du livrable), les décisions suivantes sont **tranchées et définitives** :

### D-A.5 — Le champ `discipline` reste un texte libre (décision : aligner la documentation sur le code)
- **Décision** : pas de liste fermée de « cinq sous-domaines ». Le champ libre `discipline` (string) est le **choix définitif**.
- **Justification** : ThesisFrame est multi-disciplines ; une liste fermée de sous-domaines d'urbanisme briserait la généralité du produit. Le champ alimente le contexte IA, où le texte libre est plus riche que toute taxonomie fermée. La thèse de test a d'ailleurs déclaré son option dans ce champ sans friction.
- **Conséquence documentaire** : toute mention de « cinq sous-domaines disciplinaires » dans les protocoles/prompts de test est invalidée ; ne pas l'introduire dans la documentation produit.

### D-A.6 — La chaîne SIG actuelle est la cible définitive (décision : aligner la documentation sur le code)
- **Décision** : pas de migration PostGIS → Martin → MapLibre GL. La chaîne cible = **service MCP géographique (Nominatim, superficies de Gauss, vérification CRS) + couche Overpass + module verification-carto**.
- **Justification** : (1) portabilité desktop — l'app embarque SQLite (Tauri) ; PostGIS exigerait un serveur PostgreSQL, incompatible avec la distribution hors-ligne ; (2) la chaîne actuelle a fait ses preuves en production réelle : 27/28 couches extraites, superficies 2,25/14,71 km², CRS WGS84 vérifié ; (3) les tuiles vectorielles ne servent aucun usage actuel du produit.
- **Conséquence documentaire** : toute fiche produit/protocole affirmant l'existence de PostGIS/Martin/MapLibre est invalidée.

### D-A.11 — Nommage du superviseur : `/api/directeur-chat` + `src/lib/ai/specializations/directeur.ts`
- Vérification forensique : `directeurThese.js` ne correspond à **aucun fichier du dépôt** ; la documentation projet (ROADMAP.md §route, CONTEXT-PROJET.md §spécialisations) référencait déjà les vrais noms. La dérive de nommage provenait du protocole de test externe, corrigé par la présente.

### D-A.12 — Squelette de thèse par défaut : **7 chapitres** (référence officielle)
- Introduction, Revue de littérature, Cadre théorique, Méthodologie, Résultats, Discussion, Conclusion.
- Toute description du squelette en « 6 sections » est invalidée ; le chapitre III « Cadre théorique » est un chapitre propre, conformément au code (`thesis/route.ts`, création du squelette).
