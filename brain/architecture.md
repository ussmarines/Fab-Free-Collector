---
slug: architecture
title: "Frontières de confiance"
role: system architecture
updated: "2026-12-02T10:02:29"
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

Les offres dont le prix normal est positif et la remise numérique ramène le prix à zéro utilisent également le parcours d’acquisition Fab. Elles sont signalées par PROMOTION_REQUIRES_SITE_FLOW, y compris si une offre ancienne était déjà en attente dans un checkpoint. Les offres normalement gratuites continuent automatiquement. Ces exclusions ne sont jamais présentées comme des acquisitions confirmées et les liens du bilan renvoient vers le site.
## Autonomie sans supervision IA

L’utilisateur demande que l’extension assure elle-même la surveillance et les relances ordinaires. Cette autonomie reste locale : aucun fournisseur IA, service externe, nouvelle permission ou secret n’est nécessaire. Une IA peut toujours aider en utilisant l’interface et les rapports publics.

Les erreurs temporaires déclenchent des relances bornées et persistées. Une acquisition incertaine exige d’abord une nouvelle lecture de possession ; une fiche défaillante est reportée pour laisser avancer les autres. Une course arrêtée ou mise en pause par l’utilisateur ne repart jamais automatiquement. Les erreurs d’authentification, de compte, de schéma ou de stockage restent des blocages explicites, et la fin ne doit jamais masquer les éléments non résolus.

Le bilan final ou partiel doit être directement exploitable dans le tableau de bord : compteurs, motifs et liens Fab pour chaque élément non acquis, avec pagination. L’utilisateur ne doit pas avoir à ouvrir un export ou solliciter une IA pour trouver les packs et promotions à valider dans Fab. Les paniers, paiements et accords juridiques restent hors de l’automatisation du code distribué.
