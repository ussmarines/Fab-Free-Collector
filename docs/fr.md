# Fab Free Collector — guide français

Ajoutez les ressources gratuites à votre bibliothèque Fab, avec une progression enregistrée dans le navigateur et la possibilité de reprendre plus tard.

L'extension propose un périmètre **Quixel Megascans**, prioritaire, ou **tous les produits gratuits Fab**. Elle utilise votre session Fab habituelle. Aucun mot de passe Epic n'est demandé par le collecteur.

[README anglais](../README.md) · [Versions](https://github.com/ussmarines/Fab-Free-Collector/releases) · [Confidentialité](../PRIVACY.md)

## Installer la version 0.1.2

Téléchargez **`fab-free-collector-0.1.2.zip`** dans les [versions GitHub](https://github.com/ussmarines/Fab-Free-Collector/releases), puis décompressez l'archive dans un dossier que vous conserverez. Ce téléchargement unique contient les deux versions de l'extension et un guide `INSTALL.md` : utilisez le sous-dossier **`chromium`** pour Chrome, Edge ou Brave, et **`firefox/manifest.json`** pour Firefox.

La version 0.1.2 est une préversion de développement ; les versions 0.x portent le statut de préversion sur GitHub. L'archive commune ne remplace ni une installation Chrome Web Store ni un XPI signé par Mozilla. [Guide d'installation détaillé](INSTALL.md).

### Chrome, Edge, Brave et navigateurs Chromium

1. Décompressez l'archive commune.
2. Ouvrez `chrome://extensions`, `edge://extensions` ou `brave://extensions`.
3. Activez le **mode développeur**, choisissez **Charger l'extension non empaquetée**, puis sélectionnez le sous-dossier **`chromium`**, qui contient `manifest.json`.
4. Ouvrez [Fab](https://www.fab.com/), connectez-vous normalement, puis ouvrez le collecteur depuis son icône.

Il s'agit d'une installation en mode développeur. La publication sur Chrome Web Store n'est pas annoncée comme disponible.

### Firefox

Utilisez Firefox pour ordinateur **140 ou supérieur**. Le manifest déclare les catégories `websiteContent` et `websiteActivity` pour les requêtes et actions de bibliothèque envoyées à Fab. Le mainteneur ne reçoit ni télémétrie ni identifiants de session.

1. Décompressez l'archive commune.
2. Ouvrez `about:debugging#/runtime/this-firefox`.
3. Cliquez sur **Charger un module complémentaire temporaire**, puis choisissez **`firefox/manifest.json`** dans le dossier extrait.
4. Ouvrez Fab, connectez-vous et lancez le collecteur depuis son icône.

Cette installation disparaît à la fermeture de Firefox. Une installation permanente dans Firefox standard exige un **XPI signé par Mozilla**. L'archive ZIP de GitHub ne remplace pas cette signature. [Détails](releases.md#browser-signatures).

Les archives séparées `fab-free-collector-0.1.2-chromium.zip` et `fab-free-collector-0.1.2-firefox.zip` restent disponibles. Avec ces téléchargements, le dossier extrait contient déjà le bon `manifest.json` : chargez directement ce dossier ou ce fichier.

## Scanner et collecter

Gardez un onglet `https://www.fab.com/` ouvert et connecté au compte souhaité. Dans le tableau de bord, choisissez la langue FR ou EN, puis Quixel ou Tous les gratuits. Cliquez sur **Démarrer la collecte** : la recherche identifie les ressources avant leur ajout.

Seules les offres éligibles à zéro euro sont ajoutées. Les offres payantes ou ambiguës sont ignorées. L'extension ajoute les ressources à votre bibliothèque ; elle ne télécharge pas leurs fichiers.

Vous pouvez mettre la collecte en pause puis reprendre, ou l'arrêter. Le bilan disponible peut être exporté en CSV ou JSON. La progression est conservée localement dans IndexedDB, y compris si le navigateur suspend le processus d'arrière-plan. Laissez le navigateur et l'onglet Fab disponibles pendant une collecte. Ne changez pas de compte en cours de route.

En cas de limitation Fab, le collecteur attend au moins **600 secondes**. Si `Retry-After` demande un délai plus long, il le respecte. Une reconnexion, une licence ou une vérification de compte se traite directement sur Fab avant de poursuivre.

Un scan dépend du catalogue et des réponses accessibles au moment de son exécution. Son compteur ne garantit pas que tous les gratuits du site ont été trouvés.

### Bundles et promotions temporaires : récupération sur Fab

La version 0.1.2 ignore les bundles reconnus, même affichés à zéro, avec le motif `BUNDLE_REQUIRES_SITE_FLOW` dans le bilan. Ouvrez le bundle sur Fab et suivez son parcours d'acquisition, en vérifiant le prix et la licence. L'extension n'automatise pas ce passage ; les autres ressources gratuites individuelles continuent à être traitées.

Les offres temporairement remisées à 100 % sont également ignorées, avec le motif `PROMOTION_REQUIRES_SITE_FLOW`. Leur prix normal est positif et leur récupération passe par le parcours Fab, même pendant la gratuité promotionnelle. Ce contrôle s'applique à la première lecture de l'offre et lors de son actualisation avant l'ajout. Les ressources individuelles éligibles dont le prix normal est zéro restent automatisées.

Utilisez les liens Fab de l'export CSV/JSON pour consulter ces produits et suivre manuellement les étapes normales du site. L'extension n'automatise pas leur passage en caisse. Ils figurent dans **Ignorés**, sans être comptés comme des ajouts confirmés. Une file terminée signifie que ses entrées ont été traitées, pas que tous les produits découverts ont été acquis.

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
