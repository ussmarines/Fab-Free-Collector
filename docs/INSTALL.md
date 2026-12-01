# Fab Free Collector 0.1.2 — Installation

Download `fab-free-collector-0.1.2.zip` from the project's [GitHub Releases](https://github.com/ussmarines/Fab-Free-Collector/releases), then extract the entire archive to a folder you will keep.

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

The release also provides `fab-free-collector-0.1.2-chromium.zip` and `fab-free-collector-0.1.2-firefox.zip`. If you use one of those instead, its extracted root is already the browser-specific extension folder: select that folder in Chromium, or its `manifest.json` in Firefox.

## Start collecting

Keep your signed-in `https://www.fab.com/` tab available. Choose Quixel or all free resources, then select **Start collecting**. Scanning is followed by eligible zero-price additions. Pause, resume, stop, and CSV/JSON reports are available from the dashboard. Let any Fab rate-limit countdown finish before resuming.

Known bundles are skipped with `BUNDLE_REQUIRES_SITE_FLOW`, including zero-price bundles. Acquire them manually through Fab's own bundle page, reviewing the price and licence there. The extension does not automate bundle checkout, and eligible free individual products continue. Skipped bundles remain in the report; a completed queue does not mean they were acquired.

Temporary 100%-discount promotions are also skipped, with `PROMOTION_REQUIRES_SITE_FLOW`, because they use Fab's own acquisition flow. Open the Fab link in the CSV/JSON report and follow the site's normal steps if you want to acquire the offer. Normally zero-priced eligible individual assets remain automatic. A skipped promotion is not a confirmed acquisition, and the extension does not automate its checkout.

Sign in and handle account checks or licence prompts directly on Fab. Never share cookies, CSRF values, authentication headers, HAR files, or browser profiles. The collector adds products to your library; it does not download the asset files.

Each browser folder includes the MIT licence and copyright notice for ussmarines. Preserve those notices in forks and redistributions. See the [privacy policy](https://github.com/ussmarines/Fab-Free-Collector/blob/main/PRIVACY.md) and [full documentation](https://github.com/ussmarines/Fab-Free-Collector).

## Français

Téléchargez puis décompressez l'archive unique `fab-free-collector-0.1.2.zip`.

- **Chrome, Edge, Brave** : ouvrez la page des extensions, activez le mode développeur et chargez le sous-dossier **`chromium`** avec **Charger l'extension non empaquetée**. Ne sélectionnez pas le dossier extérieur qui contient ce guide.
- **Firefox 140+** : ouvrez `about:debugging#/runtime/this-firefox`, choisissez **Charger un module complémentaire temporaire**, puis sélectionnez **`firefox/manifest.json`**. Cette installation disparaît à la fermeture de Firefox. Une installation permanente exige un XPI signé par Mozilla ; l'archive GitHub ne remplace pas cette signature.

Les archives séparées par navigateur restent disponibles. Dans ce cas, chargez directement leur dossier extrait ou leur `manifest.json`. Gardez un onglet Fab connecté au même compte, puis démarrez la collecte. Les offres payantes ou ambiguës sont ignorées. Conservez les fichiers `LICENSE` et le crédit à ussmarines lors d'une redistribution.

Les bundles reconnus sont ignorés avec le motif `BUNDLE_REQUIRES_SITE_FLOW`, même à zéro euro. Récupérez-les manuellement sur leur page Fab après vérification du prix et de la licence. Les ressources gratuites individuelles continuent ; les bundles ignorés ne sont pas des ajouts confirmés.

Les promotions temporaires à 100 % sont également ignorées, avec le motif `PROMOTION_REQUIRES_SITE_FLOW`. Utilisez le lien Fab du bilan CSV/JSON et suivez le parcours normal du site pour les récupérer. Les ressources individuelles éligibles dont le prix normal est zéro restent automatisées. Une promotion ignorée n'est pas acquise ; l'extension n'automatise pas son passage en caisse.

[Guide français complet](https://github.com/ussmarines/Fab-Free-Collector/blob/main/docs/fr.md).
