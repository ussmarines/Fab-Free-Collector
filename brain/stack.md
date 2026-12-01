---
slug: stack
title: Choix techniques
role: tech-stack choices
updated: "2026-12-01T18:00:02"
---

# Choix techniques

| Domaine | Choix | Motif |
|---|---|---|
| Produit | WebExtension Manifest V3, JavaScript natif | Session existante, plusieurs navigateurs et OS, pas d'exécutable natif |
| Interface | HTML/CSS/JavaScript locaux, français et anglais | Pas de framework, CDN ou dépendance de production |
| Données | IndexedDB, transactions et révision CAS | Inventaire volumineux et reprise après suspension |
| Développement | Node 24 ou supérieur, tests intégrés et Playwright | Contrôles unitaires et navigateurs isolés sur des réponses simulées |
| Mémoire | Brain CLI épinglé en dépendance de développement | Lectures/écritures identiques en local et CI |
| Carte du code | Graphify local, code-only et sans clustering | Aucun appel LLM ; empreintes vérifiables en CI |

Rust a été considéré pour un exécutable. Le propriétaire a retenu l'extension : une couche native ajouterait distribution, signature et intégration navigateur sans être nécessaire à ce besoin. Les archives GitHub ne remplacent pas une publication/signature en boutique navigateur.
