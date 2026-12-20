# Fab Free Collector — guide français

Ajoutez les ressources gratuites à votre bibliothèque Fab, avec une progression enregistrée dans le navigateur et la possibilité de reprendre plus tard.

**Installer sur** [Firefox](https://addons.mozilla.org/fr/firefox/addon/fab-free-collector/) · [Chrome](https://chromewebstore.google.com/detail/lpidpkgmpdfhjbiaogpfmgggimbjhlgg)

Vous pouvez choisir **Quixel Megascans**, **MetaHuman**, **Unreal Engine**, **UEFN** ou **Tous les gratuits**. La recherche globale commence par Quixel. Elle utilise votre session Fab habituelle. Aucun mot de passe Epic n'est demandé par le collecteur.

[README anglais](../README.md) · [Versions](https://github.com/ussmarines/Fab-Free-Collector/releases) · [Confidentialité](../PRIVACY.md)

![Sélection du catalogue et suivi de la collecte dans Firefox](images/0.3.0/fr/firefox-overview.jpg)

Fab Free Collector 0.3.0 dans Firefox, avec des données de démonstration.

<details>
<summary>Voir les captures Firefox et Chrome</summary>

| Vue | Firefox | Chrome |
| --- | --- | --- |
| Tableau de bord | [Firefox](images/0.3.0/fr/firefox-overview.jpg) | [Chrome](images/0.3.0/fr/chrome-overview.jpg) |
| Filtres par type de produit | [Firefox](images/0.3.0/fr/firefox-filters.jpg) | [Chrome](images/0.3.0/fr/chrome-filters.jpg) |
| Pause automatique demandée par Fab | [Firefox](images/0.3.0/fr/firefox-rate-limit.jpg) | [Chrome](images/0.3.0/fr/chrome-rate-limit.jpg) |
| Récapitulatif de la collecte | [Firefox](images/0.3.0/fr/firefox-recap.jpg) | [Chrome](images/0.3.0/fr/chrome-recap.jpg) |

</details>

## Installer l'extension

Installez Fab Free Collector depuis [Firefox Add-ons](https://addons.mozilla.org/fr/firefox/addon/fab-free-collector/) ou [Chrome Web Store](https://chromewebstore.google.com/detail/lpidpkgmpdfhjbiaogpfmgggimbjhlgg). Ouvrez ensuite [Fab](https://www.fab.com/), connectez-vous et cliquez sur l’icône de l’extension.

### Installation manuelle depuis GitHub

Téléchargez **`fab-free-collector-0.3.1.zip`** dans les [versions GitHub](https://github.com/ussmarines/Fab-Free-Collector/releases), puis décompressez l'archive dans un dossier que vous conserverez. Ce téléchargement unique contient les deux versions de l'extension et un guide `INSTALL.md` : utilisez le sous-dossier **`chromium`** pour Chrome, Edge ou Brave, et **`firefox/manifest.json`** pour Firefox.

La version 0.3.1 est une version officielle. L'archive commune ne remplace ni une installation Chrome Web Store ni un XPI signé par Mozilla. [Guide d'installation détaillé](INSTALL.md).

#### Chrome, Edge, Brave et navigateurs Chromium

Pour charger le dossier extrait en mode développeur :

1. Décompressez l'archive commune.
2. Ouvrez `chrome://extensions`, `edge://extensions` ou `brave://extensions`.
3. Activez le **mode développeur**, choisissez **Charger l'extension non empaquetée**, puis sélectionnez le sous-dossier **`chromium`**, qui contient `manifest.json`.
4. Ouvrez [Fab](https://www.fab.com/), connectez-vous normalement, puis ouvrez le collecteur depuis son icône.

Ces étapes d'installation manuelle utilisent le mode développeur ; l'installation depuis le Chrome Web Store n'en a pas besoin.

#### Firefox (chargement temporaire)

Utilisez Firefox pour ordinateur **140 ou supérieur**. Le manifest déclare les catégories `websiteContent` et `websiteActivity` pour les requêtes et actions de bibliothèque envoyées à Fab. Le mainteneur ne reçoit ni télémétrie ni identifiants de session.

1. Décompressez l'archive commune.
2. Ouvrez `about:debugging#/runtime/this-firefox`.
3. Cliquez sur **Charger un module complémentaire temporaire**, puis choisissez **`firefox/manifest.json`** dans le dossier extrait.
4. Ouvrez Fab, connectez-vous et lancez le collecteur depuis son icône.

Seul le module chargé depuis le ZIP disparaît à la fermeture de Firefox. Pour conserver l’extension après redémarrage, installez-la depuis [Firefox Add-ons](https://addons.mozilla.org/fr/firefox/addon/fab-free-collector/). [Détails sur la signature](releases.md#browser-signatures).

Les archives séparées `fab-free-collector-0.3.1-chromium.zip` et `fab-free-collector-0.3.1-firefox.zip` restent disponibles. Avec ces téléchargements, le dossier extrait contient déjà le bon `manifest.json` : chargez directement ce dossier ou ce fichier.

## Scanner et collecter

Gardez un onglet `https://www.fab.com/` ouvert et connecté au compte souhaité. Dans le tableau de bord, choisissez la langue FR ou EN, puis le catalogue. Ouvrez **Types de produits** et cochez une ou plusieurs familles. La flèche à droite de chaque ligne donne accès aux catégories. Par exemple, pour des vêtements MetaHuman, choisissez **MetaHuman**, dépliez **3D** et cochez **Vêtements et accessoires**. Pour retirer tous les filtres, cochez **Tous les produits**.

Le panneau **Votre collecte** affiche le catalogue, les types de produits et les catégories de la collecte en cours, même si vous préparez une autre recherche pendant une pause. Ce récapitulatif reste visible une fois la collecte terminée.

Pendant la vérification du compte Fab, **Bilan conservé** indique le catalogue et les filtres associés aux compteurs et aux exports. **Recherche en attente** affiche séparément la nouvelle sélection. Si le compte a changé, reconnectez-vous au compte d’origine et cliquez sur **Reprendre**.

Dans l’export JSON, `status.scanned` compte les ressources distinctes examinées avant filtrage. Une ressource vue dans les passages Quixel et global ou lors d’une nouvelle tentative ne compte qu’une fois. `status.total` indique combien de ressources figurent dans `records` après filtrage. Pendant la vérification du compte, `status` décrit le bilan conservé. La sélection en attente, son état et son éventuelle erreur figurent dans `pendingSearch`. Pour les anciennes sauvegardes dont l’état précédent est inconnu, l’export indique `partial` sauf si la fin de la collecte est vérifiée.

Vous pouvez modifier le catalogue et les filtres dès que le tableau de bord a chargé l’état de la collecte. Vos choix restent dans la session de l’onglet après actualisation. À la prochaine pause, vous retrouvez la sélection préparée pour une nouvelle recherche. Démarrer une collecte remplace les choix du catalogue concerné et conserve ceux des autres catalogues. Si la sélection est vide, choisissez au moins un filtre ou cochez **Tous les produits**.

Cliquez sur **Démarrer la collecte**. Le compteur de recherche couvre tout le catalogue gratuit choisi. Seules les ressources qui correspondent à votre sélection passent dans la file. **Reprendre** conserve la sélection initiale et vérifie à nouveau le compte, la possession et le prix avant tout ajout. Pour appliquer les choix préparés pendant une pause, utilisez **Nouvelle recherche**.

Seules les offres éligibles à zéro euro sont ajoutées. Les offres payantes ou ambiguës sont ignorées. L'extension ajoute les ressources à votre bibliothèque ; elle ne télécharge pas leurs fichiers.

Vous pouvez mettre la collecte en pause puis reprendre, ou l'arrêter. Le récapitulatif partiel ou final affiche les ajouts confirmés, les produits déjà possédés et les éléments non acquis. La liste de ces derniers est paginée par 50, avec liens directs Fab et motifs/statuts : bundles, promotions temporaires, échecs, éléments en attente ou en vérification. Il n'est pas nécessaire d'utiliser une IA ou d'ouvrir un CSV pour retrouver les liens ; les exports CSV/JSON restent facultatifs.

Les éléments en attente ou en vérification peuvent encore être traités ou attendre une confirmation de possession. Leur présence ne prouve pas l'échec d'une écriture incertaine. La progression reste dans IndexedDB, y compris si le navigateur suspend le processus d'arrière-plan. Ne changez pas de compte en cours de route.

En cas de limitation Fab, le collecteur attend au moins **600 secondes**, même si `Retry-After` indique moins. Si le serveur demande plus longtemps, le délai complet est conservé. Une reconnexion, une licence ou une vérification de compte se traite directement sur Fab avant de poursuivre.

### Reprise automatique locale, avec des limites

La reprise utilise l'état enregistré et des règles locales. Elle ne demande ni IA, ni compte fournisseur, ni clé d'API, ni permission supplémentaire. Un assistant IA peut éventuellement vous aider à lire le tableau de bord ou un bilan ; il ne pilote pas cette reprise.

- **Erreur transitoire de lecture/réseau ou HTTP 5xx** : jusqu'à six nouvelles tentatives, avec des délais minimaux planifiés de 30, 60, 120, 240, 480 et 600 secondes. Les échéances et compteurs sont conservés. Une fois la limite atteinte, une intervention manuelle est requise.
- **Onglet Fab absent lors d'une lecture** : le collecteur retrouve un onglet Fab disponible ou en crée un inactif si aucun n'est présent, puis le réutilise. Il ne navigue pas dans vos pages et ne les recharge pas pour récupérer. Connexion et contrôles du compte restent obligatoires.
- **Ajout dont le résultat est incertain** : vérification de possession avant toute nouvelle écriture. Si le produit n'est pas possédé, il attend dix minutes pendant que les autres continuent. Au plus trois POST sont tentés par produit ; un produit épuisant cette limite passe en échec.
- **Catalogue modifié pendant le scan (0.3.1)** — Si Fab annonce 48 408 ressources au départ et 48 410 à la fin, une liste de 48 408 à 48 410 fiches distinctes est conservée. Le tableau de bord signale le changement, ainsi que le champ `status.catalogChanged` de l’export JSON. Le bilan porte sur les fiches trouvées. Lancez une nouvelle recherche pour récupérer les nouveautés.
- **Erreur de scan** — Si un curseur se répète, si la pagination ne progresse plus ou si le nombre de fiches distinctes sort de cet intervalle, l’extension relance le scan jusqu’à trois fois. Si le problème persiste, les ajouts restent bloqués.
- **Limitation Fab** : attente d'au moins 600 secondes et conservation intégrale d'un délai serveur plus long. La reprise après l'échéance est automatique si les conditions sont réunies.
- **Redémarrage du navigateur ou de son processus d'arrière-plan** : une collecte active conserve son état et peut continuer avec le même compte et un onglet Fab connecté disponible. Un onglet absent déclenche l'attente limitée.
- **Pause ou arrêt demandé par vous** : aucune reprise automatique ; une action explicite dans le tableau de bord est nécessaire. Le délai Fab restant s'applique toujours.

Aucune collecte ne s'effectue navigateur fermé ou ordinateur en veille. Le collecteur ne se connecte pas à votre place, ne change pas de compte pour récupérer et ne résout pas toutes les erreurs serveur. Corrigez vous-même les problèmes de connexion ou de compte. Après un blocage définitif ou une limite atteinte, corrigez la cause puis cliquez sur **Reprendre**.

Les délais indiqués sont des minimums de planification : le navigateur peut se réveiller plus tard. Une échéance serveur restante reste prioritaire. La création automatique d'un onglet concerne une collecte active et ne continue pas après votre pause ou arrêt. Fermer cet onglet à répétition peut entraîner son remplacement lors d'une lecture ultérieure ; le collecteur ne promet pas un seul onglet sur toute la durée de la collecte. La disparition d'un onglet pendant un POST laisse l'ajout incertain et exige des lectures du compte et de la possession avant un nouveau contexte d'écriture.

Les autres produits éligibles continuent après l'échec d'un produit, mais les échecs non résolus bloquent la fin de la collecte. Ils ne sont jamais présentés comme une collecte réussie ou des acquisitions confirmées.

Un scan dépend du catalogue et des réponses accessibles au moment de son exécution. Son compteur ne garantit pas que tous les gratuits du site ont été trouvés.

### Bundles et promotions temporaires : récupération sur Fab

La version 0.2.0 ignore les bundles reconnus, même affichés à zéro, avec le motif `BUNDLE_REQUIRES_SITE_FLOW` dans le bilan. Ouvrez le bundle sur Fab et suivez son parcours d'acquisition, en vérifiant le prix et la licence. L'extension n'automatise pas ce passage ; les autres ressources gratuites individuelles continuent à être traitées.

Les offres temporairement remisées à 100 % sont également ignorées, avec le motif `PROMOTION_REQUIRES_SITE_FLOW`. Leur prix normal est positif et leur récupération passe par le parcours Fab, même pendant la gratuité promotionnelle. Ce contrôle s'applique à la première lecture de l'offre et lors de son actualisation avant l'ajout. Les ressources individuelles éligibles dont le prix normal est zéro restent automatisées.

Utilisez les liens directs Fab et motifs du récapitulatif dans le tableau de bord pour consulter ces produits et suivre manuellement les étapes normales du site. Les exports CSV/JSON restent disponibles si vous souhaitez un fichier. L'extension n'automatise pas ce passage ; les bundles et promotions sont ignorés, sans être comptés comme des ajouts confirmés. Une file terminée signifie que ses entrées ont été traitées, pas que tous les produits découverts ont été acquis.

## Données et permissions

Les permissions sont `storage` et `alarms`, avec un accès limité à `https://www.fab.com/*`. L'extension ne demande pas les permissions cookies, debugger, tous les onglets ou tous les sites.

La session reste dans le navigateur. Les cookies et valeurs CSRF ne sont pas exportés avec la progression, transmis au mainteneur ou enregistrés dans le dépôt. Aucun serveur du projet, service d'IA ou outil de télémétrie n'intervient dans la collecte.

La progression dépend du profil navigateur. Supprimer l'extension ou ses données peut l'effacer. Cela ne retire pas les ressources déjà acquises dans votre compte Fab.

## En cas de problème

Consultez le [dépannage](troubleshooting.md). Indiquez la version, le navigateur, le système et les étapes reproduisant le problème. Ne publiez jamais de cookies, jetons CSRF, en-têtes d'authentification, captures HAR ou dossiers de profil navigateur.

Projet communautaire indépendant, sans affiliation ni approbation d'Epic Games, Fab ou Quixel. Le code est sous [licence MIT](../LICENSE) ; les ressources conservent leurs propres licences.

## Soutenir le projet

Si Fab Free Collector vous fait gagner du temps, vous pouvez soutenir son développement avec un [don PayPal](https://www.paypal.com/paypalme/ussmarinesdot). Les dons sont facultatifs ; toutes les fonctionnalités restent accessibles sans paiement.

## Licence et crédits

Projet créé par [ussmarines](https://github.com/ussmarines), publié en open source sous [licence MIT](../LICENSE). Les forks et redistributions doivent conserver la notice de copyright et de licence, avec le crédit à ussmarines. Le fichier `LICENSE` est inclus dans chacun des deux dossiers navigateur de l'archive commune et dans les deux archives séparées.

Crédit proposé pour votre fork : **Basé sur [Fab Free Collector](https://github.com/ussmarines/Fab-Free-Collector), par ussmarines.**
