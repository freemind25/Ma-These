# Tasks — Ingestion ressources pédagogiques + onglet unique

## Groupe A — IA / prompts (ingestion noyau) [BLOQUANT pour D]

- [ ] T1 — Créer `src/lib/ai/knowledge-core-version.ts` (version `2026-11-28-b`, module léger sans dépendance) et remplacer la définition dans `knowledge-core.ts` l.52 par un ré-export · preuve : `bun -e` import des deux chemins retourne la même valeur
- [ ] T2 — Ingestion dans `knowledge-core.ts` : nouveau module `SUPERVISION_MODULE` (démarche 7 étapes @PhDtoProfMentor, digest compact, type `supervision`, registre) + section « Article de recherche vs article de revue (Editage) » dans `PUBLICATION_MODULE` + header « Sources distillées » 26 → 28 · preuve : `bun -e` — les deux digests présents dans `getKnowledgeCore()`
- [ ] T3 — Propagation : `specializations/supervision.ts` (modules +`supervision`) ; `specializations/directeur.ts` (modules +`supervision`, ligne d'aiguillage étendue à la section ENCADREMENT) · preuve : `bun -e` — `SPECIALIZATION_PROMPTS['supervision']` et `['directeur']` contiennent le savoir ; prompt tiers (ex. `grammaire`) inchangé
- [ ] T4 — Créer les fichiers de détail `knowledge-core/modules/choisir-directeur-these-phdtoprofmentor.md` et `article-recherche-vs-revue-editage.md` (digest complet + provenance, format des fichiers existants) · preuve : lecture, cohérence avec le contenu injecté
- [ ] T5 — Mettre à jour le capteur `knowledge-core.budget.test.ts` : `SUPERVISION_MODULE` dans `MODULE_NAME_MAP`, 13 → 14 modules, commentaire de recalibrage daté · preuve : `bun run test:run` vert, valeurs mesurées consignées dans `preuves.md`

## Groupe B — Frontend / UI (onglet unique)

- [ ] T6 — Créer la vue `ressources` dans `src/lib/stores/app-store.ts` (`ViewId` + entrée `NAVIGATION_ITEMS` catégorie `structure`, icône `GraduationCap`) et ajouter `GraduationCap` à `ICON_MAP` dans `app-sidebar.tsx` · preuve : entrée visible au menu (navigateur)
- [ ] T7 — Créer `src/modules/ressources/ressources-page.tsx` : onglet unique — en-tête, bandeau d'ingestion (5/5 + version du noyau via le module léger), grille 1/2 colonnes, visionneur multi-pages (dialog + pager), badge « Digéré → module X » par ressource, crédits conservés · preuve : rendu navigateur desktop + mobile
- [ ] T8 — Retirer `ResourcesSection` du dashboard (`dashboard-page.tsx` import l.42 + rendu l.372-373) et supprimer `src/components/dashboard/resources-section.tsx` · preuve : grep — plus aucune référence ; dashboard sans infographies (navigateur)
- [ ] T9 — Enregistrer la page : `src/app/page.tsx` (import + `case "ressources"`) · preuve : navigation depuis la sidebar fonctionne

## Groupe C — Documentation / traçabilité

- [ ] T10 — `docs/ARCHITECTURE-CONNAISSANCE.md` : table §4 (ligne `supervision`, mention Editage dans `publication`), table de versions (ligne `2026-11-28-b`), sous-section dédiée au canal « Ressources pédagogiques » (5 sources, digest → modules, UI onglet unique) · preuve : lecture
- [ ] T11 — `CONTEXT-PROJET.md` (§14) + `worklog.md` (entrée RESS-PEDAGO-20261128-V) · preuve : lecture
- [ ] T12 — Docs utilisateurs : `README.md` (§ Ressources pédagogiques → onglet), `docs/NOTICE-UTILISATION.md` (l.61 : onglet unique, 5 ressources, savoir digéré), `docs/NOTE-PRESENTATION.md` (l.80) · preuve : lecture

## Groupe D — Tests / non-régression [DÉPEND DE A, B]

- [ ] T13 — `bun run test:run` complet (capteur budget 7/7, stamp, autres) · preuve : sortie réelle dans `preuves.md`
- [ ] T14 — `bun run lint` · preuve : 0 erreur
- [ ] T15 — Vérification navigateur agent-browser : dashboard sans ressources, onglet unique rendu (desktop + 390 px), visionneur multi-pages, badges, 0 erreur console · preuves : captures `test-snapshots/ressources-*.png`
- [ ] T16 — `dev.log` propre au terme des vérifications · preuve : extrait dans `preuves.md`
- [ ] T17 — Convergence : relecture spec/plan/tasks vs code, verdict dans `preuves.md`
