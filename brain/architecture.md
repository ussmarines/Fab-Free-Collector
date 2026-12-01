---
slug: architecture
title: "Frontières de confiance"
role: system architecture
updated: "2026-12-01T19:05:37"
---

# Frontières de confiance

```mermaid
flowchart LR
 U[Interface locale] --> B[Contrôleur extension]
 B --> C[Collecteur et règles]
 C --> D[(IndexedDB)]
 C --> T[Transport borné]
 T --> S[Script isolé sur Fab]
 S --> F[Endpoints Fab autorisés]
```

Le collecteur indépendant pilote une machine d'état persistée. La confirmation du compte encadre les lectures de possession et précède chaque écriture. Une offre doit présenter un prix effectif numérique égal à zéro. Un POST interrompu conserve un statut incertain avant son émission puis se réconcilie par une nouvelle lecture de possession.

Le script isolé accepte uniquement les messages de sa propre extension et une liste fermée de chemins Fab. Il lit le CSRF uniquement pour l'en-tête d'une écriture Fab et ne l'exporte pas. L'interface utilise du texte, jamais du HTML provenant d'une fiche produit. Les exports publics excluent l'identité et l'empreinte privée du compte.

Les alarmes et le stockage permettent de reprendre après la suspension MV3. Les délais Retry-After sont persistés ; pause et arrêt de l'utilisateur ne déclenchent aucune reprise automatique. La fin n'est annoncée qu'après scan vérifié et absence d'éléments non résolus.

Un scan vérifié exige un total connu avant et après pagination, égal au nombre d’identifiants uniques, puis une nouvelle vérification du compte. Ces étapes sont persistées pour résister à une suspension MV3. La reprise explicite d’un scan bloqué relance le scope concerné avec une nouvelle génération d’appartenance ; elle préserve le compte, les délais et les acquisitions confirmées. Les éléments absents du catalogue revalidé ne sont pas acquis.

Les bundles identifiés par listingType=bundle suivent un parcours Fab distinct (Buy now / Add to cart) ; l’endpoint d’ajout individuel les refuse. Même avec une offre zéro vérifiée, le collecteur les exclut avant le POST avec BUNDLE_REQUIRES_SITE_FLOW et continue les ressources individuelles. Aucun panier ni paiement n’est automatisé. Le bilan renvoie ces bundles vers Fab et ne les présente pas comme acquis.
