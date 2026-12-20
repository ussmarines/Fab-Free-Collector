---
id: selection-catalogue
title: "Périmètre de recherche et sélection des ressources Fab"
category: decision
status: active
created: "2026-12-20T14:03:29"
updated: "2026-12-20T16:39:26"
---

<!-- compiled_truth -->
La recherche porte sur un seul périmètre à la fois. Quixel désigne le vendeur Megascans. MetaHuman, Unreal Engine et UEFN désignent les canaux Fab. La recherche globale conserve la priorité Quixel.

Les types et catégories sont combinables dans ce périmètre. La sélection est locale pour que les compteurs de vérification avant et après pagination portent toujours sur le même catalogue, y compris les ressources hors sélection. Une sous-catégorie s’applique uniquement à son type parent et inclut ses descendants. La sélection figure dans la sauvegarde. La reprise conserve cette sélection et réévalue le compte, la possession et le prix avant tout ajout.

Une variation du total Fab entre le début et la fin de la pagination ne justifie plus à elle seule une relance. Conserver les identifiants distincts du passage terminé, signaler la variation et réserver les nouveautés non vues à une nouvelle recherche. Le bilan décrit la liste enregistrée sans garantir la couverture du catalogue en direct. Réserver les trois relances aux erreurs de scan (boucle, absence de progression, décompte incohérent).


## Timeline

- time: 2026-12-20T14:03:29
  kind: decision
  summary: "Distinguer le catalogue analysé des ressources à ajouter."
  source: created via brain create-page
  affects: [selection-catalogue]

- time: 2026-12-20T14:03:29
  kind: decision
  summary: "Conserver la vérification complète du catalogue et limiter les ajouts à la sélection enregistrée."
  source: brain update-truth
  affects: [selection-catalogue]

- time: 2026-12-20T16:39:26
  kind: decision
  summary: "Conserver la liste parcourue quand le catalogue évolue et réserver les trois relances aux erreurs de scan."
  source: brain update-truth
  affects: [selection-catalogue]
