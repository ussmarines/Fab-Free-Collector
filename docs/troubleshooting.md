# Troubleshooting

## The collector cannot reach Fab

Open `https://www.fab.com/` in the same profile and sign in normally. Keep that tab available. Complete account checks or licence prompts directly on Fab, then retry. Do not copy session cookies into the extension or an issue.

## Collection is waiting

When a critical save fails, the extension retries the IndexedDB write and attempts to keep the pause, stop or wait in extension-local storage. If both stores are unavailable, do not rely on a restart to preserve the last command. Resolve the storage error before resuming. Keep the existing browser profile and extension data.

If a previous version saved a completed run as stopped, the extension checks the catalogue proof, completion timestamp and counts before restoring completion. Inconsistent results remain blocked.

When a catalogue check fails, **Resume** runs a fresh check even if you selected **Stop** after the error. A paused or waiting scan still shows the number checked. If Fab returns HTTP 503 repeatedly, the collector stops after six automatic read retries. Resume when Fab is available. The final server deadline still applies.

Fab rate limits cause a wait of at least 600 seconds. Version 0.2.0 applies that minimum even when `Retry-After` contains a shorter numeric delay, a past date, or a near-future date. A longer server delay is preserved in full. Stop, worker restart, browser restart, or a new search does not clear the saved deadline.

Rate-limit waits resume automatically after the deadline if the browser is awake and a signed-in Fab tab is available. Expiry does not override a user-requested pause or stop; continuing requires an explicit dashboard action.

Pause other collectors using the same account before continuing. More concurrent requests can increase rate limits.

## The run is blocked

Transient GET/network/5xx failures use a persisted retry sequence with minimum scheduled delays of 30, 60, 120, 240, 480, and 600 seconds, with at most six automatic retries. Browser wake-up may be later than those minimums; a later server deadline remains in force. If the problem disappears during that waiting sequence, the active run can continue without an AI assistant or a manual click.

For a read, an active run can reattach an available Fab tab or create an inactive Fab tab if none exists, then reuse it. This does not navigate or reload your existing pages. If you close the work tab repeatedly, a later read may create a replacement. User Pause or Stop prevents automatic creation. A tab lost during a POST leaves an uncertain result, followed by account/ownership reads before another write context is used.

After the recovery limit, or for a persistent error requiring attention, resolve the reported cause and choose **Resume**. Once the run is blocked, restoring a tab or connection alone does not resume it. Complete any sign-in or account checks yourself; the collector never bypasses them or changes accounts to recover. An outstanding server deadline continues to apply.

## One product keeps failing

An interrupted or uncertain add request is followed by an ownership read before another POST can be considered. If the product is unowned, it is deferred for ten minutes while other eligible products continue. Each product gets up to three add attempts, including the first. If all three remain unconfirmed, the product is marked failed. Only an explicit Resume gives failed products up to three more attempts. A browser restart preserves the count. Unresolved failures block the end of the run rather than being reported as successful completion.

Use the dashboard's partial/final report for added, already-owned, and not-acquired totals. Its not-acquired list has 50 entries per page with direct Fab links and reasons/statuses for failed, skipped, pending, and verifying entries. No AI or CSV export is needed to find them. A verifying entry may still await ownership confirmation; do not assume an uncertain request failed before reconciliation finishes.

## A product was skipped

Paid, unavailable, or uncertain offers are skipped. A free-filtered search result still needs a valid zero-price offer at collection time. Review its listing directly on Fab without purchasing it if it shows a price.

### `BUNDLE_REQUIRES_SITE_FLOW`

The product is a known Fab bundle. A zero price does not make it compatible with the individual-product library request. In version 0.2.0 the collector skips it and continues eligible free individual products.

Open the bundle's own page on Fab and follow its acquisition flow manually, reviewing its price and licence. It may show **Buy now** or **Add to cart** even for a free bundle. The collector does not automate this flow or treat the skipped bundle as owned.

The bundle is recorded as skipped with `BUNDLE_REQUIRES_SITE_FLOW`. Find its direct Fab link in the dashboard's not-acquired list; CSV/JSON exports are optional. A completed queue can contain skipped bundles; compare confirmed additions and not-acquired entries rather than treating completion as acquisition of every product.

### `PROMOTION_REQUIRES_SITE_FLOW`

The offer has a normally positive price and is temporarily discounted by 100%. A promotional price of zero does not make it compatible with the collector's normal individual-product library flow. Version 0.2.0 skips it and continues eligible individual assets whose normal price is zero.

Use the product's direct Fab link in the dashboard's not-acquired list. Review the current price and licence, then follow Fab's normal acquisition steps manually. CSV/JSON exports remain optional. The collector does not automate checkout or count the skipped promotion as acquired. This classification also applies when an offer is refreshed before acquisition.

## Progress stopped after closing the browser

The browser must be awake and running to process work; no collection takes place while it is closed or the computer sleeps. An active run keeps its state across worker/browser restarts. After reopening the same profile, it can continue when the same account and a signed-in Fab tab are ready; an unavailable tab enters bounded waiting. Inspect the dashboard if it remains blocked, fix the cause, and choose **Resume**. A previous user Pause or Stop never resumes automatically. Removing the extension or clearing its storage can delete progress.

Firefox's temporary installation does not survive closing Firefox. Reload it for development; permanent installation requires Mozilla signing. See [compatibility](compatibility.md).

## The number of products looks incomplete

Search totals can change during a scan. Pagination, unavailable listings, and scope filters affect discovery. A completed queue means its recorded candidates were processed; it does not prove that the entire live catalogue was enumerated.

From 0.3.1, a changed total alone does not restart the scan. Run a new search to find later additions. Stalled pages, repeated cursors or inconsistent counts can trigger up to three automatic restarts. If the scan cannot be verified within that limit, acquisition remains blocked. An incomplete scan is never sufficient to announce successful completion.

## Report a bug

Include extension version, browser/version, system, scope, and short reproduction steps. Use public product URLs only when needed. Never attach account screenshots, HAR files, cookies, tokens, authentication headers, or profile folders. Vulnerabilities follow [SECURITY.md](../SECURITY.md).
