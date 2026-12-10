# Fab Free Collector

**Fill your Fab library with free assets. Pick up where you left off.**

[![CI](https://github.com/ussmarines/Fab-Free-Collector/actions/workflows/ci.yml/badge.svg)](https://github.com/ussmarines/Fab-Free-Collector/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/ussmarines/Fab-Free-Collector)](https://github.com/ussmarines/Fab-Free-Collector/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Runtime dependencies: 0](https://img.shields.io/badge/runtime_dependencies-0-315d40)
![Permissions: storage + alarms](https://img.shields.io/badge/permissions-storage_%2B_alarms-315d40)

[Français](docs/fr.md) · [Install](#install) · [Privacy](PRIVACY.md) · [How it works](docs/architecture.md) · [Releases](https://github.com/ussmarines/Fab-Free-Collector/releases)

Fab Free Collector is a small browser extension for adding free products to your existing [Fab](https://www.fab.com/) library. Start with **Quixel Megascans**, or scan the wider free catalogue. Review the progress, pause when you need to, and resume from local saved state.

It uses your normal Fab session in the browser. There is no separate login, backend, AI service, framework, or production package dependency.

![Fab Free Collector running in Chrome: English dashboard in dark mode with collection controls, local progress counters, and CSV/JSON exports](docs/images/dashboard.png)

Real extension dashboard in English and dark mode, captured in an isolated Chrome profile.

## What you get

| Feature | Behavior |
| --- | --- |
| Quixel first | Focus on Megascans, or select all free Fab products. |
| Free products only | Require an eligible zero-price offer before sending an add request. Skip paid or uncertain offers. |
| Scan, then collect | Identify candidates before adding eligible products to the library. |
| Local recovery | Save progress and retry deadlines in IndexedDB; recover transient failures within fixed limits, without AI. |
| Rate-limit handling | Wait at least 600 seconds, or longer when Fab sends a later `Retry-After`. |
| Visible controls | A dedicated dashboard shows progress and provides pause/resume controls. |
| In-dashboard report | See added, already-owned, and not-acquired totals, plus a 50-row paginated list with Fab links and reasons. CSV/JSON exports are optional. |
| Free bundles | Mark known bundles for manual acquisition through Fab's own site flow. |
| Temporary free promotions | Mark 100%-discount offers for manual acquisition on Fab, with links in the report. |

A scan is a snapshot of the products it could reach, not proof that every free listing has been found. Fab can change its catalogue and request behavior. The extension adds library entries; it does not download the asset files.

## Install

**Chrome:** install [Fab Free Collector from the Chrome Web Store](https://chromewebstore.google.com/detail/lpidpkgmpdfhjbiaogpfmgggimbjhlgg), then open [Fab](https://www.fab.com/), sign in normally, and open the collector from its extension icon.

For Firefox or a manual Chromium installation, use the GitHub packages below.

Download **`fab-free-collector-0.2.1.zip`** from [GitHub Releases](https://github.com/ussmarines/Fab-Free-Collector/releases) and extract it once. It contains both browser builds and an `INSTALL.md` guide. Choose the folder for your browser:

| Browser | Folder to load |
| --- | --- |
| Chrome, Edge, Brave, Chromium | `chromium/` |
| Firefox desktop 140+ | `firefox/manifest.json` |

Version **0.2.1** is an official release. The combined ZIP is not a cross-browser installer or a signed store add-on. [Detailed installation guide](docs/INSTALL.md).

### Chrome, Edge, Brave, and other Chromium browsers

Install from the [Chrome Web Store](https://chromewebstore.google.com/detail/lpidpkgmpdfhjbiaogpfmgggimbjhlgg) in Chrome. For manual installation in a Chromium browser:

1. Extract the combined ZIP to a folder you will keep.
2. Open `chrome://extensions`, `edge://extensions`, or `brave://extensions`.
3. Enable **Developer mode**, choose **Load unpacked**, and select its **`chromium`** subfolder containing `manifest.json`.
4. Open [Fab](https://www.fab.com/), sign in normally, and open the collector from its extension icon.

These ZIP instructions use developer mode; Chrome Web Store installation does not require it. See [compatibility](docs/compatibility.md).

### Firefox

**Mozilla submission reported December 2, 2026:** [planned Firefox Add-ons listing](https://addons.mozilla.org/fr/firefox/addon/fab-free-collector/). Public store availability and approval are not yet independently confirmed.

Use Firefox desktop **140 or later**. The manifest declares website content and website activity transmitted to Fab for the collector's core functionality; it does not send telemetry to the maintainer.

1. Extract the combined ZIP.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on**, then select **`firefox/manifest.json`** from the extracted archive.
4. Open Fab, sign in, and open the collector from its extension icon.

This temporary installation ends when Firefox closes. Permanent installation in standard Firefox requires a **Mozilla-signed XPI**; an unsigned GitHub ZIP is not a signed add-on. [Signing details](docs/releases.md#browser-signatures).

If you prefer a smaller browser-only download, the release also provides `fab-free-collector-0.2.1-chromium.zip` and `fab-free-collector-0.2.1-firefox.zip`. Their extracted root already contains the correct `manifest.json`; load that folder or manifest directly.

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
| Transient read/network failure or HTTP 5xx | Up to six persisted retries with scheduled minimum delays of 30, 60, 120, 240, 480, and 600 seconds. Exhaustion leaves the run blocked for manual attention. |
| Fab tab unavailable for a read | Reattach an available Fab tab, or create an inactive Fab tab if none is present, and reuse it for later work. Your pages are never navigated or reloaded for recovery. Sign-in/account checks still apply. |
| Uncertain add request | Read ownership before considering another POST. If unowned, defer that product for ten minutes while other eligible products continue. At most three POSTs are attempted per product; an exhausted product is marked failed. |
| Catalogue changes during scanning | Restart the scan automatically up to three times. An unresolved scan blocks acquisition. |
| Fab rate limit | Wait at least 600 seconds, even for a shorter `Retry-After`; preserve a longer server deadline in full. Continue automatically after the saved deadline when prerequisites are ready. |
| Worker/browser restart | An active run keeps its saved state. After launch it can continue if the extension remains installed in the same profile, with retained storage and the same Fab account; an unavailable tab enters bounded waiting. |
| Your Pause or Stop | Never resumes automatically. An explicit dashboard action is required, and any outstanding deadline still applies. |

No collection takes place while the browser is closed or the computer sleeps. The collector does not sign in for you, switch accounts to recover, or repair every backend error. Resolve authentication/account problems yourself. Once a retry limit or persistent error leaves the run blocked, fix the cause and choose **Resume**.

Retry delays are minimum scheduling values; browser wake-up can happen later. An outstanding server deadline always takes priority. Automatic tab creation belongs to an active run and does not continue after your Pause or Stop. If you repeatedly close the work tab, a later read may create a replacement; this is not a promise of one tab for the run's entire lifetime. Losing a tab during a POST leaves the result uncertain and requires account/ownership reads before another write context is used.

Failed products do not prevent other eligible products from being processed, but unresolved failures leave the run blocked at the end. They are never presented as successful completion or confirmed acquisitions.

### Find what was not acquired

The partial or final dashboard report separates **Added**, **Already owned**, and **Not acquired**. Its not-acquired list shows 50 entries per page with direct Fab links and a reason/status for bundles, temporary free promotions, failed products, and pending or verifying entries. You do not need an AI assistant or a CSV file to find those links.

Pending and verifying entries may still be processing or awaiting ownership confirmation. Their presence does not establish that an uncertain request failed; let reconciliation finish before treating them as unowned.

### Bundles and temporary free promotions need Fab's site flow

Version 0.2.1 skips known bundles with the report reason `BUNDLE_REQUIRES_SITE_FLOW`, even when their displayed price is zero. Open the bundle on Fab and use its own acquisition flow, reviewing the price and licence there. The extension does not automate bundle checkout; other eligible free individual products continue through the queue.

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
```

Linux CI installs browser system dependencies with `playwright install --with-deps`. Browser fixtures use synthetic responses and do not sign in to a real Fab account.

The build produces:

```text
dist/fab-free-collector-0.2.1.zip
dist/fab-free-collector-0.2.1-chromium.zip
dist/fab-free-collector-0.2.1-firefox.zip
dist/SHA256SUMS
```

Graphify is optional contributor tooling, separate from runtime and standard CI. `npm run ai:graph` requires a local Graphify installation; an unavailable tool must be reported as unavailable, not as a successful graph build. See [Contributing](CONTRIBUTING.md).

## Browser-store submission

The [Firefox and Chrome submission kit](docs/store/README.md) provides the correct upload ZIPs, matching source, English listing/privacy/reviewer fields, official portals and real English screenshots using isolated sample data. Store registration, private reviewer access and publication remain owner actions. GitHub releases are not store approvals.

## Project status

Version 0.2.1 is an official release. Automated checks and browser installation are different evidence: passing CI does not establish that every browser/OS combination or every Fab product has been exercised. The [compatibility guide](docs/compatibility.md) records those limits. Report reproducible problems without posting account data or network captures.

The [validation record](docs/VALIDATION.md#dependency-and-action-versions) includes the dependency and GitHub Actions versions checked on 2 December 2026. Runtime has zero production npm dependencies; browser testing and project knowledge tools remain development-only.

Independent community project, not affiliated with or endorsed by Epic Games, Fab, or Quixel. Assets remain subject to their own licences. The [MIT licence](LICENSE) covers this project's code.
