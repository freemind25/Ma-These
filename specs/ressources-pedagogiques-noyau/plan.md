# Plan — Ingestion ressources pédagogiques + onglet unique

## État réel constaté (code lu, chemins + lignes)

| Fait | Preuve |
|---|---|
| 5 ressources affichées en fin de dashboard | `src/components/dashboard/dashboard-page.tsx` l.42 (import) et l.372-373 (`<ResourcesSection />`) |
| Données des 5 ressources (2 pages UWA/Snyder/Sandelowski + 2 simples) | `src/components/dashboard/resources-section.tsx` l.43-134 ; images dans `public/resources/` (8 fichiers) |
| Noyau : contenu injecté = template strings inline | `src/lib/ai/knowledge-core.ts` (constantes `_MODULE` l.77-966, registre l.972-986, `getKnowledgeCore` l.999) |
| 2 ressources non digérées ; 3 déjà digérées | modules `src/lib/ai/knowledge-core/modules/` : `revue-litterature-snyder.md`, `methods-mixtes-sandelowski.md`, `methodes-methodologie-uwa.md` (pas de fichier pour PhDtoProfMentor ni Editage) |
| Version du noyau + règle d'incrémentation | `knowledge-core.ts` l.52 (`"2026-11-28"`) ; table de versions `docs/ARCHITECTURE-CONNAISSANCE.md` l.209-216 |
| Capteur de budget | `src/lib/ai/knowledge-core.budget.test.ts` — full core ≤ 26 000 tok, par mode ≤ 19 800, module ≤ 5 000, **exactement 13 modules** (l.167-172), méthodologie plus grand (l.184-189) |
| Mesures réelles (bun, miroir du capteur) | full core 73 206 car. ≈ 24 402 tok (marge ~1 600) ; methodology 14 997 car. ≈ 4 999 tok (CAP) ; mode directeur 53 625 car. ≈ 17 875 tok (marge ~1 925) |
| Mode `supervision` (documents de direction) n'injecte que `style` | `src/lib/ai/specializations/supervision.ts` l.8 |
| Mode `directeur` injecte 6 modules + ligne d'aiguillage par section du socle | `src/lib/ai/specializations/directeur.ts` l.10 et l.52 |
| Vues/navigation | `src/lib/stores/app-store.ts` l.8-56 (`ViewId`), l.86+ (`NAVIGATION_ITEMS`), catégorie `structure` l.185-190 (boite-doctorale) ; `src/components/layout/app-sidebar.tsx` l.70-76 (`ICON_MAP` — **`GraduationCap` absent** alors que `theses-en-ligne` le déclare l.246 de app-store : icône manquante à l'écran, effet de bord à corriger) |
| Importeurs de `KNOWLEDGE_CORE_VERSION` | `src/app/api/ai-writing/stream/route.ts` l.11, `src/app/api/chapter-draft/stream/route.ts` l.17, `knowledge-stamp.test.ts` l.13 — tous compatibles avec un ré-export |

**Écart doc/code détecté** : `docs/NOTICE-UTILISATION.md` l.61 décrit « 2 infographies » (il y en a
5) et README l.84 renvoie au tableau de bord — corrigés au groupe C.

## Approche retenue

1. **Ingestion (protocole §6 ter + §7)** — nouveau module `supervision` (choix du directeur,
   digest compact ~1 400 car.) ; section « Article de recherche vs article de revue (Editage) »
   dans le module `publication` (digest compact ~950 car.) ; header « Sources distillées » 26 → 28 ;
   version `2026-11-28-b` ; 2 fichiers de détail `.md` dans `knowledge-core/modules/` ;
   propagation : mode `supervision` (+`supervision`), mode `directeur` (+`supervision`, ligne
   d'aiguillage étendue) ; capteur mis à jour (14 modules). `methodology` NON touché (cap).
2. **UI (onglet unique)** — nouvelle vue `ressources` : page `src/modules/ressources/`
   (transfert du visionneur + grille, enrichie de badges de provenance « Digéré → module X » et
   d'un bandeau « 5/5 ressources ingérées — version du noyau ») ; `ResourcesSection` supprimée du
   dashboard et du dépôt ; version du noyau exposée via `knowledge-core-version.ts` (module léger,
   ré-exporté par `knowledge-core.ts` — importable côté client sans embarquer le socle) ;
   `GraduationCap` ajouté à `ICON_MAP` (corrige aussi l'icône manquante de `theses-en-ligne`).
3. **Traçabilité** — ARCHITECTURE-CONNAISSANCE (table §4 + table versions + sous-section dédiée),
   CONTEXT-PROJET §14, worklog (entrée V), docs utilisateurs (README, NOTICE, NOTE-PRESENTATION),
   FICHE_SYNTHESE.

## Alternatives écartées

| Option | Raison du rejet |
|---|---|
| Digester « choix du directeur » dans `methodology` | Module au cap (4 999/5 000 tok) — le capteur refuse toute croissance |
| Digester dans `writing-process` (sans nouveau module) | Le choix d'encadrement n'est pas du processus d'écriture ; mélange de domaines |
| Garder les infographies sur le dashboard (repliées/simplifiées) | Contre la demande explicite (« en bas de la page d'accueil » est le problème) |
| 5 onglets séparés (une par ressource) | Contre la demande (« un seul onglet ») ; densifierait inutilement la sidebar (45+ entrées) |
| Importer `KNOWLEDGE_CORE_VERSION` depuis knowledge-core.ts dans l'UI | Tirerait tout le socle (~73 000 car.) dans le bundle client |

## Fichiers touchés

| Fichier | Nature | Risque |
|---|---|---|
| `src/lib/ai/knowledge-core-version.ts` | création (module léger) | nul |
| `src/lib/ai/knowledge-core.ts` | modification (re-export version, module `supervision`, section Editage dans `publication`, type + registre, header 28 sources) | budget capteur — mesures préalables OK (marge ~1 600 tok full core) |
| `src/lib/ai/specializations/supervision.ts` | modification (modules +`supervision`) | faible |
| `src/lib/ai/specializations/directeur.ts` | modification (modules +`supervision`, ligne d'aiguillage) | budget par mode : 17 875 → ~18 400 tok < 19 800 |
| `src/lib/ai/knowledge-core/modules/choisir-directeur-these-phdtoprofmentor.md` | création | nul |
| `src/lib/ai/knowledge-core/modules/article-recherche-vs-revue-editage.md` | création | nul |
| `src/lib/ai/knowledge-core.budget.test.ts` | modification (14 modules + map + commentaire recalibrage) | capteur — doit rester vert |
| `src/lib/stores/app-store.ts` | modification (`ViewId` + entrée navigation) | faible |
| `src/components/layout/app-sidebar.tsx` | modification (`ICON_MAP` +`GraduationCap`) | faible (corrige icône manquante) |
| `src/modules/ressources/ressources-page.tsx` | création (page onglet unique) | faible |
| `src/components/dashboard/resources-section.tsx` | suppression (transfert) | vérifier aucun autre import |
| `src/components/dashboard/dashboard-page.tsx` | modification (retrait import + rendu) | faible |
| `src/app/page.tsx` | modification (case `ressources`) | faible |
| `docs/ARCHITECTURE-CONNAISSANCE.md`, `CONTEXT-PROJET.md`, `worklog.md`, `README.md`, `docs/NOTICE-UTILISATION.md`, `docs/NOTE-PRESENTATION.md`, `FICHE_SYNTHESE.md` | traçabilité | nul |

## Impacts transverses

- **Capteur de budget** (test permanent) : mise à jour 13 → 14 modules obligatoire, sinon échec.
- **Stamp « Provenance des savoirs »** : `coreVersion` passe à `2026-11-28-b` (tests stamp
  comparatifs → OK car ils dérivent de la constante).
- **Prompts** : modes `supervision` et `directeur` — contenu additionnel (marges de budget
  vérifiées) ; tous les autres modes byte-identiques.
- **Aucune** modification Prisma / route API / build Tauri / variable d'environnement.

## Stratégie de vérification

- `bun run test:run` — capteur budget vert (7 assertions) + tests stamp/non-régression.
- `bun run lint` — 0 erreur.
- Vérification fonctionnelle propagation (bun -e) : `getKnowledgeCore(['supervision'])` contient la
  démarche 7 étapes ; `getKnowledgeCore(['publication'])` contient Editage ;
  `SPECIALIZATION_PROMPTS['supervision']` et `['directeur']` contiennent le savoir ; modes tiers
  inchangés (non-régression byte-identique sur un prompt tiers, ex. `grammaire`).
- Navigateur (agent-browser) : dashboard sans infographies ; onglet visible et rendu ; visionneur
  multi-pages fonctionnel ; badges de provenance ; responsive 390 px ; 0 erreur console ;
  `dev.log` propre.

## Risques

- Budget par mode directeur : +1 module (~1 400 car. + séparation) → reste sous 19 800 (marge
  résiduelle ~1 400 tok). Le capteur restera la sentinelle.
- État de l'arbre git : modifications non commitées des cycles précédents (Scholia/DAS) présentes
  dans le working tree — cette itération travaille par-dessus, aucune opération git (livraison
  séparée sur demande).
- Rendu client de la version du noyau : résolu par le module léger dédié.
