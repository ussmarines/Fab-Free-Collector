# Troubleshooting

## The collector cannot reach Fab

Open `https://www.fab.com/` in the same profile and sign in normally. Keep that tab available. Complete account checks or licence prompts directly on Fab, then retry. Do not copy session cookies into the extension or an issue.

## Collection is waiting

Fab rate limits cause a wait of at least 600 seconds. A longer `Retry-After` extends it. Let the displayed deadline pass; restarting the worker should not erase a saved wait.

Pause other collectors using the same account before continuing. More concurrent requests can increase rate limits.

## A product was skipped

Paid, unavailable, or uncertain offers are skipped. A free-filtered search result still needs a valid zero-price offer at collection time. Review its listing directly on Fab without purchasing it if it shows a price.

## Progress stopped after closing the browser

The browser must run to process work. Open it again with the same profile, keep the Fab session available, then inspect the dashboard. Removing the extension or clearing its storage can delete progress.

Firefox's temporary installation does not survive closing Firefox. Reload it for development; permanent installation requires Mozilla signing. See [compatibility](compatibility.md).

## The number of products looks incomplete

Search totals can change during a scan. Pagination, unavailable listings, and scope filters affect discovery. A completed queue means its recorded candidates were processed; it does not prove that the entire live catalogue was enumerated.

## Report a bug

Include extension version, browser/version, system, scope, and short reproduction steps. Use public product URLs only when needed. Never attach account screenshots, HAR files, cookies, tokens, authentication headers, or profile folders. Vulnerabilities follow [SECURITY.md](../SECURITY.md).
