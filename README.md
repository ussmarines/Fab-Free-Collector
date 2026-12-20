# Fab Free Collector

**Fill your Fab library with free assets. Pick up where you left off.**

**Install on** [Firefox](https://addons.mozilla.org/en-US/firefox/addon/fab-free-collector/) · [Chrome](https://chromewebstore.google.com/detail/lpidpkgmpdfhjbiaogpfmgggimbjhlgg)

[![CI](https://github.com/ussmarines/Fab-Free-Collector/actions/workflows/ci.yml/badge.svg)](https://github.com/ussmarines/Fab-Free-Collector/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/ussmarines/Fab-Free-Collector)](https://github.com/ussmarines/Fab-Free-Collector/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Runtime dependencies: 0](https://img.shields.io/badge/runtime_dependencies-0-315d40)
![Permissions: storage + alarms](https://img.shields.io/badge/permissions-storage_%2B_alarms-315d40)

[Français](docs/fr.md) · [Install](#install) · [Privacy](PRIVACY.md) · [How it works](docs/architecture.md) · [Releases](https://github.com/ussmarines/Fab-Free-Collector/releases)

Fab Free Collector is a small browser extension for adding free products to your existing [Fab](https://www.fab.com/) library. Choose Quixel, MetaHuman, Unreal Engine, UEFN or the full free catalogue. Review the progress, pause when you need to, and resume from local saved state.

It uses your normal Fab session in the browser. There is no separate login, backend, AI service, framework, or production package dependency.

![Catalogue selection and collection progress in Chrome](docs/images/0.3.0/en/chrome-overview.jpg)

Fab Free Collector 0.3.0 in Chrome with sample data.

<details>
<summary>View Firefox and Chrome screenshots</summary>

| View | Firefox | Chrome |
| --- | --- | --- |
| Dashboard | [Firefox](docs/images/0.3.0/en/firefox-overview.jpg) | [Chrome](docs/images/0.3.0/en/chrome-overview.jpg) |
| Product filters | [Firefox](docs/images/0.3.0/en/firefox-filters.jpg) | [Chrome](docs/images/0.3.0/en/chrome-filters.jpg) |
| Automatic pause requested by Fab | [Firefox](docs/images/0.3.0/en/firefox-rate-limit.jpg) | [Chrome](docs/images/0.3.0/en/chrome-rate-limit.jpg) |
| Collection recap | [Firefox](docs/images/0.3.0/en/firefox-recap.jpg) | [Chrome](docs/images/0.3.0/en/chrome-recap.jpg) |

</details>

## What you get

| Feature | Behavior |
| --- | --- |
| Quixel first | Choose a channel or scan all free products with Quixel first. |
| Free products only | Require an eligible zero-price offer before sending an add request. Skip paid or uncertain offers. |
| Scan, then collect | Identify candidates before adding eligible products to the library. |
| Local recovery | Save progress and retry deadlines in IndexedDB; recover transient failures within fixed limits, without AI. |
| Rate-limit handling | Wait at least 600 seconds, or longer when Fab sends a later `Retry-After`. |
| Visible controls | A dedicated dashboard shows progress and provides pause/resume controls. |
| In-dashboard report | See added, already-owned, and not-acquired totals, plus a 50-row paginated list with Fab links and reasons. CSV/JSON exports are optional. |
| Free bundles | Mark known bundles for manual acquisition through Fab's own site flow. |
| Temporary free promotions | Mark 100%-discount offers for manual acquisition on Fab, with links in the report. |

Search progress counts listings checked in the current pass. **To process** counts distinct pending listings across passes. If a scan restarts, the dashboard shows why and which retry is running. After two minutes without saved activity outside scheduled waits, check the Fab tab and your connection. The warning itself does not restart collection.

A scan is a snapshot of the products it could reach, not proof that every free listing has been found. Fab can change its catalogue and request behavior. The extension adds library entries; it does not download the asset files.

## Install

Get Fab Free Collector from [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/fab-free-collector/) or [Chrome Web Store](https://chromewebstore.google.com/detail/lpidpkgmpdfhjbiaogpfmgggimbjhlgg). Then open [Fab](https://www.fab.com/), sign in, and click the extension icon.

### Manual installation from GitHub

Download **`fab-free-collector-0.3.1.zip`** from [GitHub Releases](https://github.com/ussmarines/Fab-Free-Collector/releases) and extract it once. It contains both browser builds and an `INSTALL.md` guide. Choose the folder for your browser:

| Browser | Folder to load |
| --- | --- |
| Chrome, Edge, Brave, Chromium | `chromium/` |
| Firefox desktop 140+ | `firefox/manifest.json` |

Version **0.3.1** is an official release. The combined ZIP is not a cross-browser installer or a signed store add-on. [Detailed installation guide](docs/INSTALL.md).

#### Chrome, Edge, Brave, and other Chromium browsers

To load the extracted folder in developer mode:

1. Extract the combined ZIP to a folder you will keep.
2. Open `chrome://extensions`, `edge://extensions`, or `brave://extensions`.
3. Enable **Developer mode**, choose **Load unpacked**, and select its **`chromium`** subfolder containing `manifest.json`.
4. Open [Fab](https://www.fab.com/), sign in normally, and open the collector from its extension icon.

These ZIP instructions use developer mode; Chrome Web Store installation does not require it. See [compatibility](docs/compatibility.md).

#### Firefox (temporary installation)

Use Firefox desktop **140 or later**. The manifest declares website content and website activity transmitted to Fab for the collector's core functionality; it does not send telemetry to the maintainer.

1. Extract the combined ZIP.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on**, then select **`firefox/manifest.json`** from the extracted archive.
4. Open Fab, sign in, and open the collector from its extension icon.

This temporary installation ends when Firefox closes. Permanent installation in standard Firefox requires a **Mozilla-signed XPI**; an unsigned GitHub ZIP is not a signed add-on. [Signing details](docs/releases.md#browser-signatures).

If you prefer a smaller browser-only download, the release also provides `fab-free-collector-0.3.1-chromium.zip` and `fab-free-collector-0.3.1-firefox.zip`. Their extracted root already contains the correct `manifest.json`; load that folder or manifest directly.

## Use it

1. Keep a signed-in `https://www.fab.com/` tab open.
2. Open the dashboard, choose FR or EN, and select **Quixel** or **All free resources**.
3. Choose **Start collecting**. The collector searches for candidates, then adds eligible products.
4. Leave the browser and Fab tab available. Pause, resume, or stop from the dashboard.
5. Inspect the live or final report in the dashboard. Use its Fab links and reasons directly; export CSV/JSON only if you want a file. Let a rate-limit countdown finish before resuming requests.

If Fab asks you to sign in again, review a licence, or complete an account check, handle that directly on Fab before continuing. Use the same signed-in account for the whole run. [Troubleshooting](docs/troubleshooting.md).

### Bounded automatic recovery

Recovery runs locally in the extension, using saved state and fixed retry rules. It needs no AI, provider account, API key, or additional browser permissions. An AI assistant can optionally help you inspect the dashboard or a report; it is not part of the recovery loop.

| Situation | Automatic behavior and limit |
| --- | --- |
| Unavailable listing (detail HTTP 404) | Continue with the next listing and show the reason in the report. An earlier unconfirmed write still requires review. |
| Transient read/network failure or HTTP 500, 502 or 504 | Up to six persisted retries with scheduled minimum delays of 30, 60, 120, 240, 480, and 600 seconds. Exhaustion leaves the run blocked for manual attention. |
| Fab tab unavailable for a read | Reattach an available Fab tab, or create an inactive Fab tab if none is present, and reuse it for later work. Your pages are never navigated or reloaded for recovery. Sign-in/account checks still apply. |
| Uncertain add request | Read ownership before considering another POST. If unowned, defer that product for ten minutes while other eligible products continue. Each product gets up to three add attempts, including the first. If all three remain unconfirmed, the product is marked failed. Only an explicit Resume gives failed products up to three more attempts. A browser restart preserves the count. |
| Catalogue changes during scanning (0.3.1) | Keep the listings found once pagination ends and the count is consistent. The dashboard flags the change. Start a new search to pick up later additions. |
| Scan errors | Retry up to three times for a repeated cursor, a page that makes no progress or a distinct count outside the starting and ending totals. If the problem persists, additions remain blocked. |
| Fab rate limit (429) | Wait at least 600 seconds and honor longer server deadlines. Rate limits do not consume read retries. |
| Service unavailable (503) | Wait at least 600 seconds or longer if requested. Each failing read retains its six-retry limit across browser restarts and account or ownership rechecks. After exhaustion, select **Resume** once Fab is available. The final deadline still applies. An uncertain add is checked for ownership before any further attempt. |
| Worker/browser restart | An active run keeps its saved state. After launch it can continue if the extension remains installed in the same profile, with retained storage and the same Fab account; an unavailable tab enters bounded waiting. |
| Your Pause or Stop | Never resumes automatically. An explicit dashboard action is required, and any outstanding deadline still applies. |

Open **Product types** to select multiple types and expand the arrows for first-level categories. Choosing a category includes its descendants. Sources follow Fab’s [Quixel](https://www.fab.com/sellers/Quixel%20Megascans), [MetaHuman](https://www.fab.com/channels/metahuman), [Unreal Engine](https://www.fab.com/channels/unreal-engine) and [UEFN](https://www.fab.com/channels/uefn) pages. Options are bundled with the extension and availability varies. The collector checks the complete free scan before filtering the queue locally and rechecks category membership on the detail page. **All products** removes the filter.

If search results lack the selected type or category, the collector checks the listing before adding it. A confirmed mismatch is excluded. If the category cannot be verified, the report explains why the listing was skipped. If Fab omits channel information, the collector relies on the scoped search. Malformed channels, conflicting duplicate results, contradictory product types and inconsistent category paths and slugs require a detail check. Unresolved entries appear in the report without an automatic addition. A known bundle stays in the manual report even if the listing omits its bundle marker or has no individual licenses. Checking every visible subcategory checks the parent box and keeps the individual choices. If an earlier addition is still unconfirmed and the category, channel or offer becomes ineligible, the run stays blocked at the end until the item is resolved. A new search clears the previous item's local wait and keeps all server deadlines.

The current scan count stays visible during a wait, pause or stop. Resuming a failed catalogue check starts a fresh pass even after Stop. A normal pause keeps the saved position. If a listing offers both a temporary promotion and a regular zero price, only the regular zero-price offer is eligible for automatic collection.

**Your collection** shows the catalogue, product types and categories used by the current collection, even when you prepare a different search during a pause. The summary remains visible after completion.

While Fab verifies your account for a new search, **Saved report** identifies the catalogue and filters behind the displayed counts and exports. **Pending search** shows the next selection separately. If the account changed, sign back in to the original account and select **Resume**.

In 0.3.1, `status.catalogChanged` flags a change in the reported total during a validated pass. In the JSON export, `status.scanned` counts distinct listings examined before filtering. A listing seen in both the Quixel and global passes or during a retry counts once. `status.total` counts the listings retained in `records`. While account verification is pending, `status` describes the saved report. The separate `pendingSearch` object contains the new selection, its phase and any verification error. For older checkpoints that cannot establish the previous state, the export uses `partial` unless completion is verified.

The catalogue and filters become editable once the dashboard has loaded the collection status. Reloading the same tab restores your choices from session storage. Resuming uses the original filters. Pausing again shows the selection you prepared for a new search. Starting a new collection replaces the choices for that catalogue and keeps the others. The first visit to another catalogue carries over compatible filters. If none apply, choose at least one or explicitly select **All products**.

After a pause or stop, **Resume** uses the saved scope. To change channels or categories, select the new options and confirm **New search**. A pending write must be reconciled first. After an interruption or automatic retry wait, the collector checks ownership again for the remaining batch and discards unverified observations from another account. Even an empty report stays available until the original account is verified. Ownership checks expire after 30 seconds. The collector refreshes the remaining batch or checks the current item individually after a long interruption. The collector checks the ten-second price and account validation window again immediately before dispatch.

A new search keeps your previous report until Fab confirms the same account. If the account changes, you can still review or export that report. Sign back in to the original account before resuming the requested search.

The collector respects longer `Retry-After` delays on error responses, including HTTP 500, 502 and 504. If saving a pause, stop or server wait fails, the extension retries and uses browser-local storage as a fallback. If both storage systems fail, close the browser and resolve the storage issue before reopening it. An unsaved instruction cannot be guaranteed to survive a restart.

No collection takes place while the browser is closed or the computer sleeps. The collector does not sign in for you, switch accounts to recover, or repair every backend error. Resolve authentication/account problems yourself. Once a retry limit or persistent error leaves the run blocked, fix the cause and choose **Resume**.

Retry delays are minimum scheduling values; browser wake-up can happen later. An outstanding server deadline always takes priority. Automatic tab creation belongs to an active run and does not continue after your Pause or Stop. If you repeatedly close the work tab, a later read may create a replacement; this is not a promise of one tab for the run's entire lifetime. Losing a tab during a POST leaves the result uncertain and requires account/ownership reads before another write context is used.

Failed products do not prevent other eligible products from being processed, but unresolved failures leave the run blocked at the end. They are never presented as successful completion or confirmed acquisitions.

### Find what was not acquired

The partial or final dashboard report separates **Added**, **Already owned**, and **Not acquired**. Its not-acquired list shows 50 entries per page with direct Fab links and a reason/status for bundles, temporary free promotions, failed products, and pending or verifying entries. You do not need an AI assistant or a CSV file to find those links.

Pending and verifying entries may still be processing or awaiting ownership confirmation. Their presence does not establish that an uncertain request failed; let reconciliation finish before treating them as unowned.

### Bundles and temporary free promotions need Fab's site flow

The collector skips known bundles with the report reason `BUNDLE_REQUIRES_SITE_FLOW`, even when their displayed price is zero. Open the bundle on Fab and use its own acquisition flow, reviewing the price and licence there. The extension does not automate bundle checkout; other eligible free individual products continue through the queue.

It also skips temporarily 100%-discounted offers with `PROMOTION_REQUIRES_SITE_FLOW`. These normally paid products use Fab's site acquisition flow even while their promotional price is zero. This applies when first inspecting an offer and when refreshing it before acquisition. Normally zero-priced eligible individual assets remain automatic.

Use the direct Fab links and reasons in the dashboard's not-acquired list to review these products and follow the site's normal acquisition steps manually. CSV/JSON exports provide an optional file copy. The extension does not automate checkout. Bundles and promotions are skipped rather than counted as confirmed additions. A completed queue means its entries were processed, not that every discovered product was acquired.

## Your session stays in the browser

Host access is limited to `https://www.fab.com/*`. The declared extension permissions are `storage` and `alarms`. The extension does not request cookies, debugger, broad tabs, or all-sites permissions.

Cookies and CSRF values needed by Fab remain within the browser's Fab request flow. They are not exported with progress, written into this repository, or sent to a collector server. Progress contains collection state, not a portable copy of your Fab login. Read [privacy](PRIVACY.md) and [security](SECURITY.md) for the boundaries.

## Support the project

If Fab Free Collector saves you time, you can support its development with a [PayPal donation](https://www.paypal.com/paypalme/ussmarinesdot). Donations are optional; all features remain available without payment.

## Licence and credits

Created by [ussmarines](https://github.com/ussmarines). The code is open source under the [MIT licence](LICENSE). Forks and redistributions must preserve the copyright and licence notice, including the credit to ussmarines. The `LICENSE` file is included in each browser folder of the combined ZIP and in both browser-only archives.

Suggested credit for your fork: **Based on [Fab Free Collector](https://github.com/ussmarines/Fab-Free-Collector) by ussmarines.**

## Develop

Use **Node.js 24**. Install the locked development dependencies with lifecycle scripts disabled. They are used for browser testing and are not included in the extension.

```sh
npm ci --ignore-scripts
npm test
npm run check
npm run build
npm run ai:check
npm run brain:check
```

To run the local browser fixture checks:

```sh
npx --no-install playwright install chromium firefox
npm run test:browser
node tools/large-catalog.mjs  # Optional Chromium and Firefox test with 48,408 synthetic listings
```

Linux CI installs browser system dependencies with `playwright install --with-deps`. Browser fixtures use synthetic responses and do not sign in to a real Fab account.

The build produces:

```text
dist/fab-free-collector-0.3.1.zip
dist/fab-free-collector-0.3.1-chromium.zip
dist/fab-free-collector-0.3.1-firefox.zip
dist/SHA256SUMS
```

Graphify is optional contributor tooling, separate from runtime and standard CI. `npm run ai:graph` requires a local Graphify installation; an unavailable tool must be reported as unavailable, not as a successful graph build. See [Contributing](CONTRIBUTING.md).

## Browser-store submission

The [Firefox and Chrome submission kit](docs/store/README.md) provides the correct upload ZIPs, matching source, English listing/privacy/reviewer fields, official portals and real English screenshots using isolated sample data. Store registration, private reviewer access and publication remain owner actions. GitHub releases are not store approvals.

## Project status

Version 0.3.1 is an official release. Automated checks and browser installation are different evidence: passing CI does not establish that every browser/OS combination or every Fab product has been exercised. The [compatibility guide](docs/compatibility.md) records those limits. Report reproducible problems without posting account data or network captures.

The [validation record](docs/VALIDATION.md#dependency-and-action-versions) includes the dependency and GitHub Actions versions checked on 2 December 2026. Runtime has zero production npm dependencies; browser testing and project knowledge tools remain development-only.

Independent community project, not affiliated with or endorsed by Epic Games, Fab, or Quixel. Assets remain subject to their own licences. The [MIT licence](LICENSE) covers this project's code.
