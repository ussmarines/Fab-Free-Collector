# Fab Free Collector 0.2.1 — Installation

**Chrome:** install [Fab Free Collector from the Chrome Web Store](https://chromewebstore.google.com/detail/lpidpkgmpdfhjbiaogpfmgggimbjhlgg), then open [Fab](https://www.fab.com/), sign in normally, and open the collector from its extension icon. No ZIP or developer mode is needed for this installation.

For Firefox or a manual Chromium installation, use the GitHub packages below.

Download `fab-free-collector-0.2.1.zip` from the project's [GitHub Releases](https://github.com/ussmarines/Fab-Free-Collector/releases), then extract the entire archive to a folder you will keep.

```text
INSTALL.md
chromium/
  manifest.json
  LICENSE
  ...
firefox/
  manifest.json
  LICENSE
  ...
```

Choose the folder for your browser. The outer folder containing this guide is not an extension; load `chromium/` or `firefox/` as described below.

## Chrome, Edge, Brave, and other Chromium browsers

Chrome users can use the [Chrome Web Store listing](https://chromewebstore.google.com/detail/lpidpkgmpdfhjbiaogpfmgggimbjhlgg). To install the ZIP manually instead:

1. Open `chrome://extensions`, `edge://extensions`, or `brave://extensions`.
2. Enable **Developer mode** and choose **Load unpacked**.
3. Select the extracted **`chromium`** folder, which contains `manifest.json`.
4. Open [Fab](https://www.fab.com/) in that browser, sign in normally, and open the collector from its extension icon.

Keep the extracted folder in place. This is a developer-mode installation, not a Chrome Web Store or Edge Add-ons installation.

## Firefox desktop 140 or later

1. Open `about:debugging#/runtime/this-firefox`.
2. Choose **Load Temporary Add-on**.
3. Select **`firefox/manifest.json`** from the extracted archive.
4. Open Fab, sign in normally, and open the collector from its extension icon.

Temporary installation ends when Firefox closes. Permanent installation in standard Firefox requires a **Mozilla-signed XPI**, a separate distribution step. This ZIP is unsigned; do not rename it to XPI or disable Firefox's signature protections to install it permanently.

The Firefox manifest declares `websiteContent` and `websiteActivity` for requests and library actions sent to Fab. These are core collector interactions, not telemetry sent to the maintainer. Android metadata does not establish mobile support. Safari and mobile browsers are not qualified for this release.

## Optional browser-only downloads

The release also provides `fab-free-collector-0.2.1-chromium.zip` and `fab-free-collector-0.2.1-firefox.zip`. If you use one of those instead, its extracted root is already the browser-specific extension folder: select that folder in Chromium, or its `manifest.json` in Firefox.

## Start collecting

Keep your signed-in `https://www.fab.com/` tab available. Choose Quixel or all free resources, then select **Start collecting**. Scanning is followed by eligible zero-price additions. Pause, resume, stop, and CSV/JSON reports are available from the dashboard. Let any Fab rate-limit countdown finish before resuming.

The dashboard's partial/final report shows added, already-owned, and not-acquired totals. Browse its not-acquired list 50 rows at a time for direct Fab links and reasons/statuses, including bundles, promotions, failures, and pending/verifying products. CSV/JSON exports are optional; no AI is needed to find the links. Pending or verifying entries can still be awaiting ownership confirmation.

Recovery is local and needs no AI or provider key. Transient GET/network/5xx failures use up to six saved retries with scheduled minimum delays of 30, 60, 120, 240, 480, and 600 seconds; browser wake-up may be later. For a read, an active run can reattach an available Fab tab or create an inactive one if none is present, then reuse it. Your pages are not navigated or reloaded for recovery. Repeatedly closing that tab can cause a later replacement. Catalogue changes can restart scanning up to three times. Retry exhaustion or an unresolved scan blocks the run for manual attention.

After an uncertain add request, ownership is read before another POST. An unowned product is deferred for ten minutes while other eligible products continue, with at most three POSTs per product. Exhausted products fail; unresolved failures block the end of the run rather than becoming false completion.

Fab rate-limit waits are always at least 600 seconds; a longer `Retry-After` remains intact. Active state survives worker/browser restart if the extension remains installed in the same profile with retained storage, and can continue when the same account and a signed-in Fab tab are ready. A temporary Firefox installation ends when Firefox closes; persistent operation needs a Mozilla-signed installation. No collection occurs while the browser is closed or the computer sleeps. The extension never signs in for you, bypasses account checks, or automatically resumes your Pause or Stop. Those user actions also prevent automatic work-tab creation. If recovery exhausts its limit or remains blocked, fix the cause and choose **Resume**. A restart or manual action does not clear an outstanding deadline.

Known bundles are skipped with `BUNDLE_REQUIRES_SITE_FLOW`, including zero-price bundles. Acquire them manually through Fab's own bundle page, reviewing the price and licence there. The extension does not automate bundle checkout, and eligible free individual products continue. Skipped bundles remain in the report; a completed queue does not mean they were acquired.

Temporary 100%-discount promotions are also skipped, with `PROMOTION_REQUIRES_SITE_FLOW`, because they use Fab's own acquisition flow. Open the Fab link in the dashboard report and follow the site's normal steps if you want to acquire the offer. Normally zero-priced eligible individual assets remain automatic. A skipped promotion is not a confirmed acquisition, and the extension does not automate its checkout.

Sign in and handle account checks or licence prompts directly on Fab. Never share cookies, CSRF values, authentication headers, HAR files, or browser profiles. The collector adds products to your library; it does not download the asset files.

Each browser folder includes the MIT licence and copyright notice for ussmarines. Preserve those notices in forks and redistributions. See the [privacy policy](https://github.com/ussmarines/Fab-Free-Collector/blob/main/PRIVACY.md) and [full documentation](https://github.com/ussmarines/Fab-Free-Collector).

## Français

**Chrome :** installez [Fab Free Collector depuis le Chrome Web Store](https://chromewebstore.google.com/detail/lpidpkgmpdfhjbiaogpfmgggimbjhlgg), sans archive ZIP ni mode développeur. Ouvrez ensuite Fab, connectez-vous et lancez le collecteur depuis son icône.

Pour Firefox ou une installation manuelle sur Chromium, téléchargez puis décompressez l'archive unique `fab-free-collector-0.2.1.zip`.

- **Chrome, Edge, Brave** : ouvrez la page des extensions, activez le mode développeur et chargez le sous-dossier **`chromium`** avec **Charger l'extension non empaquetée**. Ne sélectionnez pas le dossier extérieur qui contient ce guide.
- **Firefox 140+** : ouvrez `about:debugging#/runtime/this-firefox`, choisissez **Charger un module complémentaire temporaire**, puis sélectionnez **`firefox/manifest.json`**. Cette installation disparaît à la fermeture de Firefox. Une installation permanente exige un XPI signé par Mozilla ; l'archive GitHub ne remplace pas cette signature.

Les archives séparées par navigateur restent disponibles. Dans ce cas, chargez directement leur dossier extrait ou leur `manifest.json`. Gardez un onglet Fab connecté au même compte, puis démarrez la collecte. Les offres payantes ou ambiguës sont ignorées. Conservez les fichiers `LICENSE` et le crédit à ussmarines lors d'une redistribution.

Les bundles reconnus sont ignorés avec le motif `BUNDLE_REQUIRES_SITE_FLOW`, même à zéro euro. Récupérez-les manuellement sur leur page Fab après vérification du prix et de la licence. Les ressources gratuites individuelles continuent ; les bundles ignorés ne sont pas des ajouts confirmés.

Les promotions temporaires à 100 % sont également ignorées, avec le motif `PROMOTION_REQUIRES_SITE_FLOW`. Utilisez le lien Fab du récapitulatif dans le tableau de bord et suivez le parcours normal du site pour les récupérer. Les ressources individuelles éligibles dont le prix normal est zéro restent automatisées. Une promotion ignorée n'est pas acquise ; l'extension n'automatise pas son passage en caisse.

Le bilan partiel ou final affiche les ajouts, les produits déjà possédés et les éléments non acquis. Ces derniers sont listés par pages de 50, avec liens directs et motifs/statuts. Les éléments en attente ou en vérification peuvent encore attendre une confirmation de possession. Ni IA ni fichier CSV ne sont nécessaires pour accéder à ces liens ; les exports restent facultatifs.

La reprise est locale, sans IA ni clé fournisseur. Les erreurs transitoires GET/réseau/5xx suivent une séquence limitée à six tentatives, avec des délais minimaux planifiés de 30, 60, 120, 240, 480 et 600 secondes ; le navigateur peut se réveiller plus tard. Pour une lecture, une collecte active retrouve un onglet Fab ou en crée un inactif si aucun n'est présent, puis le réutilise, sans naviguer dans vos pages ni les recharger. Une fermeture répétée peut entraîner son remplacement ultérieur. Un catalogue modifié peut déclencher jusqu'à trois redémarrages de scan. Après un ajout incertain, la possession est vérifiée avant tout nouveau POST ; un produit non possédé attend dix minutes pendant que les autres continuent, avec au plus trois POST par produit. Les échecs non résolus bloquent la fin de la collecte.

Les limitations Fab imposent au moins 600 secondes, ou plus si le serveur le demande. Une collecte active peut continuer après redémarrage avec le même compte et un onglet Fab connecté disponible. Rien n'est collecté navigateur fermé ou ordinateur en veille. Le collecteur ne contourne ni la connexion, ni le contrôle du compte, ni une pause ou un arrêt demandé par vous. Ces actions empêchent aussi l'ouverture automatique d'un onglet de travail. Après épuisement des reprises ou un blocage persistant, corrigez la cause et cliquez sur **Reprendre** ; les échéances restantes sont conservées.

[Guide français complet](https://github.com/ussmarines/Fab-Free-Collector/blob/main/docs/fr.md).
