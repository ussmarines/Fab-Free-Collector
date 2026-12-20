# Compatibility

Version 0.3.0 targets current desktop Chromium browsers and Firefox. Packaging and automated checks do not replace browser testing on each physical operating system.

| Environment | Distribution | Validation boundary |
| --- | --- | --- |
| Chrome on Windows, Linux, macOS | [Chrome Web Store](https://chromewebstore.google.com/detail/lpidpkgmpdfhjbiaogpfmgggimbjhlgg), or load `chromium/` from the ZIP in developer mode | Exercise in the actual browser before treating it as verified. |
| Other Chromium browsers on Windows, Linux, macOS | Combined ZIP: load `chromium/` in developer mode | Exercise in the actual browser before treating it as verified. |
| Edge / Brave on Windows, Linux, macOS | Same `chromium/` folder | Browser policies and behavior can differ. |
| Firefox desktop 140+ on Windows, Linux, macOS | Combined ZIP: temporarily load `firefox/manifest.json` | Permanent standard-Firefox installation requires Mozilla signing. |
| Safari | No release package | Not supported by this release. |
| Mobile browsers | No validated installation path | Not claimed as supported. |

CI runs Node tests and static checks on Ubuntu, Windows, and macOS, plus browser fixture checks on Ubuntu. Fixtures exercise Chromium/Firefox with synthetic responses. They do not sign in to a real Fab account or certify live collection on those systems.

The combined `fab-free-collector-0.3.0.zip` is a single download containing two browser builds and an installation guide. It does not turn them into one universal manifest or automatic installer. Browser-only ZIPs remain available; their extracted root is already the extension folder. See [installation](INSTALL.md).

Version 0.2.1 also passed an actual temporary installation in Firefox 161 on Windows: dashboard/runtime messages, background controller, IndexedDB and a synthetic acquisition/recap/export. The test replaces the tab/content transport and makes no live Fab requests. This is native extension evidence, not signed-installation, real Fab or AMO approval evidence. Private/incognito windows are excluded by the manifest. See the [validation record](VALIDATION.md).

## Chromium installation limits

Fab Free Collector is available from the [Chrome Web Store](https://chromewebstore.google.com/detail/lpidpkgmpdfhjbiaogpfmgggimbjhlgg). Developer mode remains an alternative for loading an extracted extension locally. Windows/macOS self-hosted installation is limited to enterprise policy scenarios. A ZIP on GitHub is not a store listing. [Chrome documentation](https://developer.chrome.com/docs/extensions/how-to/distribute).

## Firefox installation limits

The minimum desktop version is Firefox 140 so the browser can display the declared `websiteContent`, `websiteActivity` and `authenticationInfo` data-transmission categories. Android metadata requires 142, but mobile installation and collection are not claimed as supported or validated.

Temporary `about:debugging` installation ends when Firefox closes. Mozilla signatures are required for normal persistent installation in release/beta Firefox, including a self-distributed XPI. Do not disable browser signature protections as an installation procedure. [Mozilla documentation](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/).

## Account and service requirements

Fab bundles use a separate site acquisition flow. Version 0.2.0 skips known bundles with `BUNDLE_REQUIRES_SITE_FLOW`, even if priced at zero, and continues eligible free individual products. Complete bundle acquisition manually on Fab. Skipped products are not confirmed acquisitions, and this release does not provide automated bundle checkout.

Normally paid products temporarily discounted by 100% also require Fab's site flow. They are skipped with `PROMOTION_REQUIRES_SITE_FLOW`, on the initial offer inspection or refresh before acquisition. Use their direct Fab links in the dashboard's not-acquired list and follow the site's normal steps manually. Normally zero-priced eligible individual assets remain automatic; queue completion does not mean skipped promotions were acquired. CSV/JSON exports are optional.

Use your own signed-in Fab account and keep a Fab tab available. Session expiry, licence prompts, account checks, catalogue changes, and rate limits can interrupt collection. Browser storage eviction or removing the extension can remove saved progress.

Recovery is local and uses no AI service, provider key, or additional permission. Transient GET/network/5xx failures use up to six persisted retries with scheduled minimum delays of 30, 60, 120, 240, 480, and 600 seconds; actual browser wake-up may be later. For reads, an active run can reattach an available Fab tab or create an inactive one if none exists. It reuses that tab without navigating or reloading user pages. Closing it repeatedly may cause a later replacement; no lifetime single-tab guarantee is made. Catalogue drift can restart scanning up to three times. Retry exhaustion or an unresolved scan blocks the run for manual attention.

Product filters use Fab productType or listingType, and the first segment of category.path or category.slug. The channel list and category names are bundled snapshots. No extra host permissions are required. Older runs without filters still use all product types.

HTTP 503 reads share the six automatic retries for transient errors, with a minimum ten-minute wait on each 503. HTTP 429 remains a separate rate-limit wait. A regular zero-price licence takes precedence over temporarily discounted offers.

The current build honors longer `Retry-After` deadlines on HTTP errors including 500, 502 and 504. Local recovery of a failed critical write uses the existing storage permission. It requires at least one working storage backend.

An uncertain POST is reconciled through ownership first. If the product remains unowned, it is deferred for ten minutes while others continue. Each product gets up to three add attempts, including the first. If all three remain unconfirmed, the product is marked failed. Only an explicit Resume gives failed products up to three more attempts. A browser restart preserves the count. Unresolved failures block final completion. These limits do not guarantee that every Fab backend error will recover.

An active run can continue after worker/browser restart with the same account and a ready, signed-in Fab tab. Collection does not run while the browser is closed or computer asleep. The extension never signs in for you, bypasses account checks, or automatically resumes your Pause or Stop. Once blocked after recovery limits or a persistent error, fix the cause and choose **Resume**. Rate-limit waits remain at least 600 seconds and preserve longer server deadlines across restarts and explicit user actions.

The dashboard reports added, already-owned, and not-acquired totals, with a 50-row paginated not-acquired list containing direct Fab links and reasons/statuses. Pending/verifying entries may still await confirmation. This view needs neither AI nor a CSV export.

## Updating and retained progress

Version 0.2.0 upgrades the local IndexedDB database from version 1 to 2 while retaining records, confirmed additions and deadlines. Export your report before updating. An older 0.1.x extension cannot open the upgraded database; downgrading in the same profile is not a supported recovery method. Use 0.2.0 or a compatible later version to resume it. A CSV/JSON report is a reference export, not an automatic checkpoint-import feature.

Restart recovery requires the extension to remain installed in the same browser profile and its storage to remain available. A temporary Firefox installation is removed when Firefox closes; use a Mozilla-signed installation for persistent operation. Removing an extension or clearing its storage can remove progress.
