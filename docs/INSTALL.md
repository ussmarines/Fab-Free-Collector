# Fab Free Collector 0.3.1 — Installation

**Chrome:** install [Fab Free Collector from the Chrome Web Store](https://chromewebstore.google.com/detail/lpidpkgmpdfhjbiaogpfmgggimbjhlgg), then open [Fab](https://www.fab.com/), sign in normally, and open the collector from its extension icon. No ZIP or developer mode is needed for this installation.

For Firefox or a manual Chromium installation, use the GitHub packages below.

Download `fab-free-collector-0.3.1.zip` from the project's [GitHub Releases](https://github.com/ussmarines/Fab-Free-Collector/releases), then extract the entire archive to a folder you will keep.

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

The release also provides `fab-free-collector-0.3.1-chromium.zip` and `fab-free-collector-0.3.1-firefox.zip`. If you use one of those instead, its extracted root is already the browser-specific extension folder: select that folder in Chromium, or its `manifest.json` in Firefox.

## Start collecting

Keep your signed-in `https://www.fab.com/` tab available. Choose Quixel, MetaHuman, Unreal Engine, UEFN or all free resources. Open **Product types** and tick any combination of types or expand a type to choose subcategories. For example, choose **Material & Textures** and **Decals**, or just **3D › Characters & Creatures**. **All products** clears the filter. Select **Start collecting**. Scanning is followed by eligible zero-price additions. Pause, resume, stop, and CSV/JSON reports are available from the dashboard. Let any Fab rate-limit countdown finish before resuming.

If search results lack the selected type or category, the collector checks the listing before adding it. A confirmed mismatch is excluded. If the category cannot be verified, the report explains why the listing was skipped. If Fab omits channel information, the collector relies on the scoped search. Malformed channels, conflicting duplicate results, contradictory product types and inconsistent category paths and slugs require a detail check. Unresolved entries appear in the report without an automatic addition. A known bundle stays in the manual report even if the listing omits its bundle marker or has no individual licenses. Checking every visible subcategory checks the parent box and keeps the individual choices. If an earlier addition is still unconfirmed and the category, channel or offer becomes ineligible, the run stays blocked at the end until the item is resolved. A new search clears the previous item's local wait and keeps all server deadlines.

The dashboard's partial/final report shows added, already-owned, and not-acquired totals. Browse its not-acquired list 50 rows at a time for direct Fab links and reasons/statuses, including bundles, promotions, failures, and pending/verifying products. CSV/JSON exports are optional; no AI is needed to find the links. Pending or verifying entries can still be awaiting ownership confirmation.

Recovery is local and needs no AI or provider key. Transient GET/network/5xx failures use up to six saved retries with scheduled minimum delays of 30, 60, 120, 240, 480, and 600 seconds; browser wake-up may be later. For a read, an active run can reattach an available Fab tab or create an inactive one if none is present, then reuse it. Your pages are not navigated or reloaded for recovery. Repeatedly closing that tab can cause a later replacement. If the catalogue changes, the collector keeps the listings it found after a consistent scan. Start a new search to find later additions. Only stalled pagination, repeated cursors or inconsistent counts can restart a scan up to three times. Retry exhaustion or an unresolved scan blocks the run for manual attention.

After an uncertain add request, ownership is read before another POST. An unowned product is deferred for ten minutes while other eligible products continue. Each product gets up to three add attempts, including the first. A pause or missing CSRF token does not use an attempt when the extension can confirm that no request was sent. If all three remain unconfirmed, the product is marked failed. Only an explicit Resume gives failed products up to three more attempts. A browser restart preserves the count. Unresolved failures block the end of the run rather than becoming false completion.

The open dashboard remembers the choices for each catalogue. On the first switch, it keeps compatible filters. If none apply, choose another filter or select **All products**. Closing or reloading the dashboard discards unsaved choices. Resume always uses the saved selection. Pause again to return to the choices prepared for a new search.

The scan checks the whole free catalogue in the selected channel. Only matching products enter the queue. Categories are based on Fab’s product taxonomy and may have no free results. Resume keeps the original selection and rechecks ownership, price and account before an add. Use a new search to change the selection.

A completed search with no matches shows 100% and an empty report. A new search replaces that report only after the original account is verified. Ownership checks expire after 30 seconds. If another interruption invalidates an individual check, the collector repeats the check before updating the report. This does not consume an add attempt. If the results expire before the batch is confirmed, the collector checks the whole batch again before counting already-owned items. After a server delay or automatic retry wait, the collector checks ownership again for the remaining batch. If you see an account mismatch, export the retained report before resuming with the original account.

A 503 response requires a wait of at least ten minutes, or longer if Fab requests it. After six unsuccessful automatic retries of a read, select **Resume** when the service recovers. Restarting the browser preserves the retry count and the last wait.

Fab rate-limit waits are always at least 600 seconds; a longer `Retry-After` remains intact. Active state survives worker/browser restart if the extension remains installed in the same profile with retained storage, and can continue when the same account and a signed-in Fab tab are ready. A temporary Firefox installation ends when Firefox closes; persistent operation needs a Mozilla-signed installation. No collection occurs while the browser is closed or the computer sleeps. The extension never signs in for you, bypasses account checks, or automatically resumes your Pause or Stop. Those user actions also prevent automatic work-tab creation. If recovery exhausts its limit or remains blocked, fix the cause and choose **Resume**. A restart or manual action does not clear an outstanding deadline.

Known bundles are skipped with `BUNDLE_REQUIRES_SITE_FLOW`, including zero-price bundles. Acquire them manually through Fab's own bundle page, reviewing the price and licence there. The extension does not automate bundle checkout, and eligible free individual products continue. Skipped bundles remain in the report; a completed queue does not mean they were acquired.

Temporary 100%-discount promotions are also skipped, with `PROMOTION_REQUIRES_SITE_FLOW`, because they use Fab's own acquisition flow. Open the Fab link in the dashboard report and follow the site's normal steps if you want to acquire the offer. Normally zero-priced eligible individual assets remain automatic. A skipped promotion is not a confirmed acquisition, and the extension does not automate its checkout.

Sign in and handle account checks or licence prompts directly on Fab. Never share cookies, CSRF values, authentication headers, HAR files, or browser profiles. The collector adds products to your library; it does not download the asset files.

Each browser folder includes the MIT licence and copyright notice for ussmarines. Preserve those notices in forks and redistributions. See the [privacy policy](https://github.com/ussmarines/Fab-Free-Collector/blob/main/PRIVACY.md) and [full documentation](https://github.com/ussmarines/Fab-Free-Collector).

## Français

**Chrome :** installez [Fab Free Collector depuis le Chrome Web Store](https://chromewebstore.google.com/detail/lpidpkgmpdfhjbiaogpfmgggimbjhlgg), sans archive ZIP ni mode développeur. Ouvrez ensuite Fab, connectez-vous et lancez le collecteur depuis son icône.

Pour Firefox ou une installation manuelle sur Chromium, téléchargez puis décompressez l'archive unique `fab-free-collector-0.3.1.zip`.

- **Chrome, Edge, Brave** : ouvrez la page des extensions, activez le mode développeur et chargez le sous-dossier **`chromium`** avec **Charger l'extension non empaquetée**. Ne sélectionnez pas le dossier extérieur qui contient ce guide.
- **Firefox 140+** : ouvrez `about:debugging#/runtime/this-firefox`, choisissez **Charger un module complémentaire temporaire**, puis sélectionnez **`firefox/manifest.json`**. Cette installation disparaît à la fermeture de Firefox. Une installation permanente exige un XPI signé par Mozilla ; l'archive GitHub ne remplace pas cette signature.

Les archives séparées par navigateur restent disponibles. Dans ce cas, chargez directement leur dossier extrait ou leur `manifest.json`. Gardez un onglet Fab connecté au même compte, puis démarrez la collecte. Les offres payantes ou ambiguës sont ignorées. Conservez les fichiers `LICENSE` et le crédit à ussmarines lors d'une redistribution.

Choisissez Quixel, MetaHuman, Unreal Engine, UEFN ou tous les gratuits. Ouvrez **Types de produits** pour cocher plusieurs types ou dépliez un type pour choisir ses sous-catégories. Vous pouvez par exemple sélectionner **Matériaux et textures** et **Décalcomanies**, ou uniquement **3D › Personnages et créatures**. **Tous les produits** retire le filtre. Cocher toutes les sous-catégories visibles coche aussi la case du type et conserve les choix individuels.

Le tableau de bord mémorise vos choix pour chaque catalogue tant qu’il reste ouvert. Au premier changement, il reprend les filtres compatibles. Si aucun ne convient, sélectionnez un autre filtre ou cochez **Tous les produits**. Fermer ou recharger le tableau de bord efface les choix en préparation. Le bouton **Reprendre** utilise toujours la sélection enregistrée pour la collecte en cours. Remettez la collecte en pause pour retrouver vos choix en préparation dans chaque catalogue.

La recherche vérifie tout le catalogue gratuit du canal choisi. Si la recherche ne précise pas le type ou la catégorie demandée, l’extension consulte la fiche avant tout ajout. Elle exclut les produits hors sélection et signale dans le bilan les fiches dont la catégorie reste invérifiable. Si Fab omet les canaux, l’extension se fie à la recherche filtrée. Si les données du canal sont illisibles ou que les catégories se contredisent, elle consulte la fiche et signale les cas non résolus dans le bilan. En cas de doublons contradictoires ou de conflit entre deux types de produits connus, l’extension consulte la fiche avant tout ajout. Un lot identifié reste à récupérer manuellement, même si sa fiche ne mentionne plus le lot ou ne fournit aucune licence individuelle. Si la catégorie, le canal ou l’offre ne convient plus après un ajout non confirmé, la collecte reste bloquée en fin de parcours jusqu’à résolution. Une catégorie peut ne contenir aucun produit gratuit. **Reprendre** conserve la sélection initiale et revérifie le compte, la possession et le prix avant un ajout. Pour modifier la sélection, lancez une nouvelle recherche. Elle annule l’attente locale liée à la ressource précédente et conserve les délais imposés par Fab.

Les bundles reconnus sont ignorés avec le motif `BUNDLE_REQUIRES_SITE_FLOW`, même à zéro euro. Récupérez-les manuellement sur leur page Fab après vérification du prix et de la licence. Les ressources gratuites individuelles continuent ; les bundles ignorés ne sont pas des ajouts confirmés.

Les promotions temporaires à 100 % sont également ignorées, avec le motif `PROMOTION_REQUIRES_SITE_FLOW`. Utilisez le lien Fab du récapitulatif dans le tableau de bord et suivez le parcours normal du site pour les récupérer. Les ressources individuelles éligibles dont le prix normal est zéro restent automatisées. Une promotion ignorée n'est pas acquise ; l'extension n'automatise pas son passage en caisse.

Le bilan partiel ou final affiche les ajouts, les produits déjà possédés et les éléments non acquis. Ces derniers sont listés par pages de 50, avec liens directs et motifs/statuts. Les éléments en attente ou en vérification peuvent encore attendre une confirmation de possession. Ni IA ni fichier CSV ne sont nécessaires pour accéder à ces liens ; les exports restent facultatifs.

Le bilan précédent reste disponible tant que le compte Fab d’origine n’a pas été vérifié. Si le compte a changé, vous pouvez encore exporter le bilan. Reconnectez le compte initial avant de reprendre la recherche demandée.

Après une erreur 503, l’extension attend au moins dix minutes et respecte tout délai supérieur demandé par Fab. Si les six nouvelles tentatives de lecture échouent, cliquez sur « Reprendre » une fois le service rétabli. Un redémarrage du navigateur conserve le nombre de tentatives et le dernier délai.

La reprise est locale, sans IA ni clé fournisseur. Les erreurs transitoires GET/réseau/5xx suivent une séquence limitée à six tentatives, avec des délais minimaux planifiés de 30, 60, 120, 240, 480 et 600 secondes ; le navigateur peut se réveiller plus tard. Pour une lecture, une collecte active retrouve un onglet Fab ou en crée un inactif si aucun n'est présent, puis le réutilise, sans naviguer dans vos pages ni les recharger. Une fermeture répétée peut entraîner son remplacement ultérieur. Si le catalogue évolue, la collecte conserve les fiches trouvées lors d’un scan cohérent. Relancez une recherche pour découvrir les nouveautés. Le scan peut redémarrer jusqu’à trois fois si la pagination ne progresse plus, si un curseur se répète ou si le décompte est incohérent. Après un ajout incertain, l’extension vérifie votre bibliothèque avant toute nouvelle demande. Si la ressource en est absente, elle attend dix minutes avant de réessayer et poursuit les autres ajouts entre-temps.

Une recherche terminée sans résultat affiche 100 % et un bilan vide. Ce bilan reste disponible jusqu’à la vérification du compte d’origine lors de la recherche suivante. La vérification de possession reste valable 30 secondes. Si une nouvelle interruption invalide une vérification individuelle, l’extension la répète avant de modifier le bilan. Cette vérification ne consomme aucune tentative d’ajout. Si ce délai expire avant la validation du lot, l’extension revérifie le lot entier avant de compter les ressources déjà possédées. Après un délai imposé par Fab ou une attente avant une nouvelle tentative automatique, l’extension revérifie la possession des ressources restantes du lot.

Chaque ressource dispose de trois tentatives d’ajout au maximum, première demande comprise. Une pause ou un jeton CSRF manquant ne consomme aucune tentative si l’extension peut confirmer que la demande n’est pas partie. Après trois tentatives sans confirmation, elle est marquée en échec. Seul un clic sur « Reprendre » accorde jusqu’à trois nouvelles tentatives aux ressources en échec. Redémarrer le navigateur conserve le compteur. Les ajouts confirmés restent acquis et les délais imposés par Fab restent en vigueur. Les échecs non résolus bloquent la fin de la collecte.

Les limitations Fab imposent au moins 600 secondes, ou plus si le serveur le demande. Une collecte active peut continuer après redémarrage avec le même compte et un onglet Fab connecté disponible. Rien n'est collecté navigateur fermé ou ordinateur en veille. Le collecteur ne contourne ni la connexion, ni le contrôle du compte, ni une pause ou un arrêt demandé par vous. Ces actions empêchent aussi l'ouverture automatique d'un onglet de travail. Après épuisement des reprises ou un blocage persistant, corrigez la cause et cliquez sur **Reprendre** ; les échéances restantes sont conservées.

[Guide français complet](https://github.com/ussmarines/Fab-Free-Collector/blob/main/docs/fr.md).
