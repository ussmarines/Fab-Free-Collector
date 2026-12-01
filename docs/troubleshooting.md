# Troubleshooting

## The collector cannot reach Fab

Open `https://www.fab.com/` in the same profile and sign in normally. Keep that tab available. Complete account checks or licence prompts directly on Fab, then retry. Do not copy session cookies into the extension or an issue.

## Collection is waiting

Fab rate limits cause a wait of at least 600 seconds. A longer `Retry-After` extends it. Let the displayed deadline pass; restarting the worker should not erase a saved wait.

Pause other collectors using the same account before continuing. More concurrent requests can increase rate limits.

## A product was skipped

Paid, unavailable, or uncertain offers are skipped. A free-filtered search result still needs a valid zero-price offer at collection time. Review its listing directly on Fab without purchasing it if it shows a price.

### `BUNDLE_REQUIRES_SITE_FLOW`

The product is a known Fab bundle. A zero price does not make it compatible with the individual-product library request. In version 0.1.2 the collector skips it and continues eligible free individual products.

Open the bundle's own page on Fab and follow its acquisition flow manually, reviewing its price and licence. It may show **Buy now** or **Add to cart** even for a free bundle. The collector does not automate this flow or treat the skipped bundle as owned.

The bundle remains in **Skipped** and the CSV/JSON report with the reason `BUNDLE_REQUIRES_SITE_FLOW`. A completed queue can contain skipped bundles; compare confirmed additions and skipped entries rather than treating completion as acquisition of every product.

### `PROMOTION_REQUIRES_SITE_FLOW`

The offer has a normally positive price and is temporarily discounted by 100%. A promotional price of zero does not make it compatible with the collector's normal individual-product library flow. Version 0.1.2 skips it and continues eligible individual assets whose normal price is zero.

Use the product's Fab link in the CSV/JSON report. Review the current price and licence, then follow Fab's normal acquisition steps manually. The collector does not automate this checkout or count the skipped promotion as acquired. This classification also applies when an offer is refreshed before acquisition.

## Progress stopped after closing the browser

The browser must run to process work. Open it again with the same profile, keep the Fab session available, then inspect the dashboard. Removing the extension or clearing its storage can delete progress.

Firefox's temporary installation does not survive closing Firefox. Reload it for development; permanent installation requires Mozilla signing. See [compatibility](compatibility.md).

## The number of products looks incomplete

Search totals can change during a scan. Pagination, unavailable listings, and scope filters affect discovery. A completed queue means its recorded candidates were processed; it does not prove that the entire live catalogue was enumerated.

## Report a bug

Include extension version, browser/version, system, scope, and short reproduction steps. Use public product URLs only when needed. Never attach account screenshots, HAR files, cookies, tokens, authentication headers, or profile folders. Vulnerabilities follow [SECURITY.md](../SECURITY.md).
