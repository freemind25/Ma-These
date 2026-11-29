# Ingestion des ressources pédagogiques dans le noyau + regroupement en un seul onglet

## Problème

Observé (réel, vérifié le 28/11/2026) :

1. **Carence d'ingestion** — 5 ressources pédagogiques sont affichées comme infographies au bas du
   tableau de bord (`resources-section.tsx` rendu en fin de `dashboard-page.tsx`). Or le protocole
   d'ingestion des connaissances (knowledge-core) n'a digéré que **3 d'entre elles** (Snyder →
   `literature-review`, Sandelowski → `methodology`, UWA → `methodology`). Les **2 restantes**
   (« Bien choisir son directeur de thèse », « Article de recherche vs article de revue »)
   n'existent que comme images : l'IA ne s'appuie jamais sur leur savoir.
2. **Placement** — ces infographies alourdissent le bas de la page d'accueil (5 cartes-images)
   au lieu d'être regroupées dans un endroit dédié.

Le propriétaire demande : prendre en charge la carence ; si les infographies doivent rester
visibles, les regrouper dans **un seul onglet** (option à étudier).

## Utilisateur concerné

Doctorant (consultation des ressources, mode d'écriture IA qui s'appuie sur leur savoir).

## Comportement attendu

US-1 — En tant que doctorant, je veux que le savoir de chaque ressource pédagogique soit digéré
dans le noyau de connaissances, afin que tous les modes IA s'y appuient et que la provenance soit
traçable.

- CA-1.1 — Étant donné les 5 ressources pédagogiques, quand j'examine le noyau, alors chacune
  correspond à une digestion documentée avec sa provenance (source, date, fichier de détail).
- CA-1.2 — Étant donné l'ingestion des 2 ressources manquantes (choix du directeur ; article vs
  revue), quand le capteur de budget s'exécute, alors il est vert (tous les caps respectés,
  nombre de modules à jour).
- CA-1.3 — Étant donné les modes consommateurs concernés (encadrement, directeur), quand un
  prompt est construit, alors il contient le savoir digéré (vérification fonctionnelle).

US-2 — En tant que doctorant, je veux un onglet unique regroupant toutes les ressources
pédagogiques, afin que le tableau de bord ne les affiche plus en bas de page.

- CA-2.1 — Étant donné le tableau de bord, quand je le consulte, alors aucune infographie
  pédagogique n'y est affichée.
- CA-2.2 — Étant donné le menu latéral, quand j'ouvre l'onglet unique « Ressources pédagogiques »,
  alors les 5 ressources y sont regroupées avec le visionneur multi-pages (agrandissement, pager).
- CA-2.3 — Étant donné chaque ressource dans l'onglet, quand je la consulte, alors un repère
  indique où son savoir est digéré (module du noyau) — traçabilité de provenance.
- CA-2.4 — Étant donné un écran mobile (≥ 390 px) ou desktop, quand j'utilise l'onglet, alors la
  mise en page reste exploitable (grille 1 colonne mobile, 2 colonnes desktop).

## Décisions d'étude (option « à étudier » du propriétaire)

- **Regroupement** : un onglet unique dédié (menu latéral, catégorie « Structure & Planification »,
  à côté de « Boîte doctorale ») — les ressources restent visibles comme référence visuelle MAIS
  leur valeur première devient le savoir digéré, affiché explicitement (CA-2.3).
- **Version du noyau** : deux ingestions le même jour (DAS le matin, ressources l'après-midi) →
  version suffixée `2026-11-28-b` pour préserver la distinctivité du stamp « Provenance des savoirs ».

## Hors périmètre

- Re-digestion des 3 ressources déjà ingérées (Snyder, Sandelowski, UWA) — leur savoir est déjà
  dans le noyau ; seuls les repères d'affichage de provenance sont ajoutés.
- Canal « Compétences livres » (opt-in, budget séparé) — inchangé.
- Nouvelle collecte de ressources externes ; traduction des infographies ; tout module
  `methodology` (au cap de budget 4 999/5 000 — interdit de l'agrandir).
- Livraison git (livrée séparément sur demande, comme les cycles précédents).

## Zones floues

Aucune — les deux points d'étude sont tranchés ci-dessus et motivés dans `plan.md`.
