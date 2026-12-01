# Fab Free Collector

**Fill your Fab library with free assets. Pick up where you left off.**

[![CI](https://github.com/ussmarines/Fab-Free-Collector/actions/workflows/ci.yml/badge.svg)](https://github.com/ussmarines/Fab-Free-Collector/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/ussmarines/Fab-Free-Collector?include_prereleases)](https://github.com/ussmarines/Fab-Free-Collector/releases)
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
| Resume | Store progress locally in IndexedDB and recover after background-worker restarts. |
| Rate-limit handling | Wait at least 600 seconds, or longer when Fab sends a later `Retry-After`. |
| Visible controls | A dedicated dashboard shows progress and provides pause/resume controls. |
| Local reports | Export a CSV or JSON collection report from the dashboard. |
| Free bundles | Mark known bundles for manual acquisition through Fab's own site flow. |
| Temporary free promotions | Mark 100%-discount offers for manual acquisition on Fab, with links in the report. |

A scan is a snapshot of the products it could reach, not proof that every free listing has been found. Fab can change its catalogue and request behavior. The extension adds library entries; it does not download the asset files.

## Install

Download **`fab-free-collector-0.1.2.zip`** from [GitHub Releases](https://github.com/ussmarines/Fab-Free-Collector/releases) and extract it once. It contains both browser builds and an `INSTALL.md` guide. Choose the folder for your browser:

| Browser | Folder to load |
| --- | --- |
| Chrome, Edge, Brave, Chromium | `chromium/` |
| Firefox desktop 140+ | `firefox/manifest.json` |

Version **0.1.2** is a development preview. Versions 0.x are marked as GitHub prereleases. The combined ZIP is not a cross-browser installer or a signed store add-on. [Detailed installation guide](docs/INSTALL.md).

### Chrome, Edge, Brave, and other Chromium browsers

1. Extract the combined ZIP to a folder you will keep.
2. Open `chrome://extensions`, `edge://extensions`, or `brave://extensions`.
3. Enable **Developer mode**, choose **Load unpacked**, and select its **`chromium`** subfolder containing `manifest.json`.
4. Open [Fab](https://www.fab.com/), sign in normally, and open the collector from its extension icon.

These are developer-mode installation steps. Normal public Chrome installation requires Chrome Web Store distribution; the project does not claim one is available. See [compatibility](docs/compatibility.md).

### Firefox

Use Firefox desktop **140 or later**. The manifest declares website content and website activity transmitted to Fab for the collector's core functionality; it does not send telemetry to the maintainer.

1. Extract the combined ZIP.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on**, then select **`firefox/manifest.json`** from the extracted archive.
4. Open Fab, sign in, and open the collector from its extension icon.

This temporary installation ends when Firefox closes. Permanent installation in standard Firefox requires a **Mozilla-signed XPI**; an unsigned GitHub ZIP is not a signed add-on. [Signing details](docs/releases.md#browser-signatures).

If you prefer a smaller browser-only download, the release also provides `fab-free-collector-0.1.2-chromium.zip` and `fab-free-collector-0.1.2-firefox.zip`. Their extracted root already contains the correct `manifest.json`; load that folder or manifest directly.

## Use it

1. Keep a signed-in `https://www.fab.com/` tab open.
2. Open the dashboard, choose FR or EN, and select **Quixel** or **All free resources**.
3. Choose **Start collecting**. The collector searches for candidates, then adds eligible products.
4. Leave the browser and Fab tab available. Pause, resume, or stop from the dashboard.
5. Export the available CSV/JSON report if needed. Let a rate-limit countdown finish before resuming requests.

If Fab asks you to sign in again, review a licence, or complete an account check, handle that directly on Fab before continuing. Use the same signed-in account for the whole run. [Troubleshooting](docs/troubleshooting.md).

### Bundles and temporary free promotions need Fab's site flow

Version 0.1.2 skips known bundles with the report reason `BUNDLE_REQUIRES_SITE_FLOW`, even when their displayed price is zero. Open the bundle on Fab and use its own acquisition flow, reviewing the price and licence there. The extension does not automate bundle checkout; other eligible free individual products continue through the queue.

It also skips temporarily 100%-discounted offers with `PROMOTION_REQUIRES_SITE_FLOW`. These normally paid products use Fab's site acquisition flow even while their promotional price is zero. This applies when first inspecting an offer and when refreshing it before acquisition. Normally zero-priced eligible individual assets remain automatic.

Use the Fab links in the CSV/JSON report to review and acquire these products manually through the site's normal steps. The extension does not automate their checkout. Both kinds appear in **Skipped**, not in confirmed additions. A completed queue means its entries were processed, not that every discovered product was acquired.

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
dist/fab-free-collector-0.1.2.zip
dist/fab-free-collector-0.1.2-chromium.zip
dist/fab-free-collector-0.1.2-firefox.zip
dist/SHA256SUMS
```

Graphify is optional contributor tooling, separate from runtime and standard CI. `npm run ai:graph` requires a local Graphify installation; an unavailable tool must be reported as unavailable, not as a successful graph build. See [Contributing](CONTRIBUTING.md).

## Project status

Version 0.1.2 is a development preview. Automated checks and browser installation are different evidence: passing CI does not establish that every browser/OS combination or every Fab product has been exercised. The [compatibility guide](docs/compatibility.md) records those limits. Report reproducible problems without posting account data or network captures.

The [validation record](docs/VALIDATION.md#dependency-and-action-versions) includes the dependency and GitHub Actions versions checked on 1 December 2026. Runtime has zero production npm dependencies; browser testing and project knowledge tools remain development-only.

Independent community project, not affiliated with or endorsed by Epic Games, Fab, or Quixel. Assets remain subject to their own licences. The [MIT licence](LICENSE) covers this project's code.
