# Fab Free Collector — guide français

Ajoutez les ressources gratuites à votre bibliothèque Fab, avec une progression enregistrée dans le navigateur et la possibilité de reprendre plus tard.

L'extension propose un périmètre **Quixel Megascans**, prioritaire, ou **tous les produits gratuits Fab**. Elle utilise votre session Fab habituelle. Aucun mot de passe Epic n'est demandé par le collecteur.

[README anglais](../README.md) · [Versions](https://github.com/ussmarines/Fab-Free-Collector/releases) · [Confidentialité](../PRIVACY.md)

## Installer la version 0.1.0

La version 0.1.0 est une préversion de développement. Consultez les versions GitHub pour les téléchargements publiés ; les versions 0.x y portent le statut de préversion. Ces archives ne sont pas des publications Chrome Web Store ou des XPI signés par Mozilla.

### Chrome, Edge, Brave et navigateurs Chromium

1. Téléchargez `fab-free-collector-0.1.0-chromium.zip` dans les versions GitHub, puis décompressez l'archive dans un dossier que vous conserverez.
2. Ouvrez `chrome://extensions`, `edge://extensions` ou `brave://extensions`.
3. Activez le **mode développeur**, choisissez **Charger l'extension non empaquetée**, puis sélectionnez le dossier contenant `manifest.json`.
4. Ouvrez [Fab](https://www.fab.com/), connectez-vous normalement, puis ouvrez le collecteur depuis son icône.

Il s'agit d'une installation en mode développeur. La publication sur Chrome Web Store n'est pas annoncée comme disponible.

### Firefox

Utilisez Firefox pour ordinateur **140 ou supérieur**. Le manifest déclare les catégories `websiteContent` et `websiteActivity` pour les requêtes et actions de bibliothèque envoyées à Fab. Le mainteneur ne reçoit ni télémétrie ni identifiants de session.

1. Téléchargez et décompressez `fab-free-collector-0.1.0-firefox.zip`.
2. Ouvrez `about:debugging#/runtime/this-firefox`.
3. Cliquez sur **Charger un module complémentaire temporaire**, puis choisissez `manifest.json`.
4. Ouvrez Fab, connectez-vous et lancez le collecteur depuis son icône.

Cette installation disparaît à la fermeture de Firefox. Une installation permanente dans Firefox standard exige un **XPI signé par Mozilla**. L'archive ZIP de GitHub ne remplace pas cette signature. [Détails](releases.md#browser-signatures).

## Scanner et collecter

Gardez un onglet `https://www.fab.com/` ouvert et connecté au compte souhaité. Dans le tableau de bord, choisissez la langue FR ou EN, puis Quixel ou Tous les gratuits. Cliquez sur **Démarrer la collecte** : la recherche identifie les ressources avant leur ajout.

Seules les offres éligibles à zéro euro sont ajoutées. Les offres payantes ou ambiguës sont ignorées. L'extension ajoute les ressources à votre bibliothèque ; elle ne télécharge pas leurs fichiers.

Vous pouvez mettre la collecte en pause puis reprendre, ou l'arrêter. Le bilan disponible peut être exporté en CSV ou JSON. La progression est conservée localement dans IndexedDB, y compris si le navigateur suspend le processus d'arrière-plan. Laissez le navigateur et l'onglet Fab disponibles pendant une collecte. Ne changez pas de compte en cours de route.

En cas de limitation Fab, le collecteur attend au moins **600 secondes**. Si `Retry-After` demande un délai plus long, il le respecte. Une reconnexion, une licence ou une vérification de compte se traite directement sur Fab avant de poursuivre.

Un scan dépend du catalogue et des réponses accessibles au moment de son exécution. Son compteur ne garantit pas que tous les gratuits du site ont été trouvés.

## Données et permissions

Les permissions sont `storage` et `alarms`, avec un accès limité à `https://www.fab.com/*`. L'extension ne demande pas les permissions cookies, debugger, tous les onglets ou tous les sites.

La session reste dans le navigateur. Les cookies et valeurs CSRF ne sont pas exportés avec la progression, transmis au mainteneur ou enregistrés dans le dépôt. Aucun serveur du projet, service d'IA ou outil de télémétrie n'intervient dans la collecte.

La progression dépend du profil navigateur. Supprimer l'extension ou ses données peut l'effacer. Cela ne retire pas les ressources déjà acquises dans votre compte Fab.

## En cas de problème

Consultez le [dépannage](troubleshooting.md). Indiquez la version, le navigateur, le système et les étapes reproduisant le problème. Ne publiez jamais de cookies, jetons CSRF, en-têtes d'authentification, captures HAR ou dossiers de profil navigateur.

Projet communautaire indépendant, sans affiliation ni approbation d'Epic Games, Fab ou Quixel. Le code est sous [licence MIT](../LICENSE) ; les ressources conservent leurs propres licences.

## Soutenir le projet

Si Fab Free Collector vous fait gagner du temps, vous pouvez soutenir son développement avec un [don PayPal](https://www.paypal.com/paypalme/ussmarinesdot). Les dons sont facultatifs ; toutes les fonctionnalités restent accessibles sans paiement.
