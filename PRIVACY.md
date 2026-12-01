# Privacy policy

Effective for Fab Free Collector 0.1.0, December 2026.

Fab Free Collector works locally in your browser and contacts Fab to discover products and add eligible free products to your library. It has no project-operated backend, analytics service, advertising service, or AI provider.

## Data handled

| Data | Purpose and location |
| --- | --- |
| Product identifiers and basic product information | Identify candidates and avoid repeated work; stored locally with progress. |
| Scan cursors, queue status, counters, and timestamps | Pause, resume, and recover after worker suspension; stored locally in IndexedDB. |
| Collector preferences and scheduling state | Keep your chosen scope and resume behavior; browser-local storage. |
| Fab authentication and request verification values | Used within the browser's Fab request flow. Cookies and CSRF tokens are not exported as progress or sent to a project service. |

The extension does not request your Epic password. Sign in through Fab's own pages. It does not need access to unrelated browsing history or other websites.

## Permissions

- `storage`: store local settings and collection state.
- `alarms`: schedule a later continuation, including rate-limit waits.
- Host access to `https://www.fab.com/*`: communicate with Fab through the existing signed-in page session.

It does not request `cookies`, `debugger`, broad `tabs`, or `<all_urls>` access. The archives include their manifests so you can inspect permissions before loading them.

## Sharing and retention

### Firefox data declaration

The Firefox manifest declares `websiteContent` and `websiteActivity` as required data-transmission categories. Fab requests use website content and request-verification information, and collection sends library actions to Fab. These categories describe the extension's core Fab interactions; they do not mean that the maintainer receives your session or activity.

Firefox desktop 140 or later provides the built-in consent display for these categories. The Android metadata sets a minimum of 142, but this release does not claim tested mobile support. The extension has no telemetry service, and authentication credentials are not collected by the maintainer. See [Mozilla's taxonomy](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/).

### Destinations and local state

Catalogue and library requests go to Fab. Fab and Epic apply their own privacy policies to that activity. The extension sends no progress or account data to the project author.

Progress stays on the current browser profile until removed or the extension's local data is cleared. Browser or profile removal can delete it. Clearing a collector queue does not remove assets already acquired in your Fab account.

CSV and JSON reports are downloaded to the location chosen by your browser. They describe collection results, not your authentication session. Keep those files private if their product selection or activity is personal.

When filing a public issue, share browser/version information and a redacted description. Never upload cookies, CSRF values, authentication headers, HAR files, account pages, or browser-profile folders. See [SECURITY.md](SECURITY.md) for private vulnerability reporting.

## Distribution services

Downloading a release contacts GitHub. Browser-store distribution, if added later, involves the relevant store. Those services have their own policies; download requests are separate from the extension's runtime activity.

The optional donation link in the project documentation opens PayPal's public page. PayPal handles any payment you choose to make; the extension does not process payments.
