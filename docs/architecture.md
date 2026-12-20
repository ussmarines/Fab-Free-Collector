# Architecture

Fab Free Collector is a browser extension written in native JavaScript. It has no framework, production package dependency, project-operated backend, or external AI service.

## Components

| Component | Responsibility |
| --- | --- |
| `extension/dashboard/index.html` | User-facing scope, scan, progress, and collection controls. |
| Background context | Coordinates durable work and scheduled continuation. Chromium MV3 may suspend it between events. |
| Fab content bridge | Performs narrow Fab interactions through the existing page session. |
| Collection core | Validates free offers, tracks candidates, and determines rate-limit waits. |
| IndexedDB | Persists progress independently of the worker's lifetime. |

Browser-specific manifests declare Fab host access and `storage`/`alarms` permissions. Packaging selects the correct manifest.

## Collection flow

```mermaid
flowchart LR
  A[Choose scope and start] --> B[Scan catalogue]
  B --> C[Persist candidates]
  C --> J{Known bundle?}
  J -->|Yes| K[Skip: BUNDLE_REQUIRES_SITE_FLOW]
  K --> G[Persist outcome]
  J -->|No| L{Temporary 100% discount?}
  L -->|Yes| M[Skip: PROMOTION_REQUIRES_SITE_FLOW]
  M --> G
  L -->|No| E[Validate zero-price offer]
  E --> F[Add to library]
  F --> G[Persist outcome]
  G --> J
  F --> H[Rate limit]
  H --> I[Persist wait and schedule continuation]
  I --> E
```

Quixel uses its seller filter. MetaHuman, Unreal Engine and UEFN use the allowlisted channels parameter on the existing free search endpoint. All-free mode verifies Quixel and then the full catalogue. The optional type and category selection is local. Excluded rows support deduplication and catalogue totals but never enter the acquisition queue or report. When search metadata is incomplete, a preliminary detail read resolves the filter before ownership checks. A fresh detail read checks category and price before acquisition. An unverifiable category is reported as skipped, or failed if a previous write remains uncertain. Short waits of up to five seconds stay in the worker to cover adaptive request spacing up to three seconds. Longer waits use the wake alarm. Read retry counts are persisted per step and listing so that replaying other checks after a restart cannot reset them.

On resume or worker recovery, discard provisional ownership results and queued offers. Repeat the account and ownership checks before fetching a fresh offer. A provisional POST returns to confirmation before any further acquisition. Check an eligible offer before an add request: a free search filter alone is insufficient proof of a zero-price acquisition.

Known bundle listings are skipped with `BUNDLE_REQUIRES_SITE_FLOW` before the individual-product add request. Fab's bundle pages use their own acquisition flow, including for zero-price bundles. The extension does not implement that checkout flow. Users acquire bundles directly on Fab; the collector continues eligible free individual listings.

Skipped bundles count as processed and skipped, not confirmed acquisitions. The dashboard's not-acquired list and optional CSV/JSON exports retain the reason and a direct Fab link, so queue completion does not imply ownership of every entry.

Normally paid offers with a temporary 100% discount are skipped with `PROMOTION_REQUIRES_SITE_FLOW`. Classification occurs on the initial offer inspection and on the pre-acquisition refresh. Normally zero-priced eligible individual assets continue automatically. The collector does not implement promotional checkout; dashboard report links let users complete the normal Fab site flow manually. Skipped promotions are processed entries, not confirmed acquisitions.

After a rate limit, persist a deadline no earlier than 600 seconds from the response and honor any later `Retry-After` deadline. Short numeric headers, past dates, and near-future dates cannot shorten this minimum. Worker/browser restart, stop, and a new search do not clear a saved deadline. Revalidate account and price after waits.

## Persisted local recovery

Transient GET/network/5xx failures use a persisted sequence of up to six retries with minimum scheduled delays of 30, 60, 120, 240, 480, and 600 seconds. Browser wake-up can occur later; the background alarm floor is one minute, so the 30-second value is not a promise of a wake at that exact time. Retry exhaustion becomes a manual block. Each pass ends on a null cursor. After the final account check the distinct count must fall between the two reported totals, inclusive. Equal totals require an exact match. The same rule validates saved passes on reload. A changed total sets `status.catalogChanged` in the dashboard and JSON report. Selection uses the saved identifiers from the final pass, including when Quixel was scanned first. Completion describes that queue only. Repeated cursors, stalled pagination and inconsistent counts allow up to three automatic restarts of the affected pass before acquisition is blocked.

During a read, an unavailable or no-longer-Fab bound tab can be replaced by another available Fab tab. If none exists, an active run can create an inactive Fab tab and reuse it. Recovery does not navigate or reload user pages. Repeated closures can cause later replacements, so this is not a lifetime single-tab guarantee. User stop/pause prevents automatic creation. Browser tab IDs are not persisted across browser restarts because IDs may be reused; account and collection state are persisted instead.

A Fab tab opened before extension installation may lack its content script. When a read encounters the recognized missing-connection error, recovery can create one recognized inactive Fab work tab and reuse it, instead of reloading the user's page. GET recovery remains bounded; this fallback is never applied directly to a POST.

A POST remains pinned to its chosen tab. If that context disappears, the write is treated as uncertain; account and ownership are read before any new write context is selected.

Uncertain writes require an ownership read before a further POST. An unowned product is deferred for ten minutes while other eligible products continue. Each product gets up to three add attempts, including the first. If all three remain unconfirmed, the product is marked failed. Only an explicit Resume gives failed products up to three more attempts. A browser restart preserves the count. Unresolved failures cause a final block instead of a false completion.

Rate-limit waits continue automatically after their saved deadline, subject to an awake browser and the same account in an available signed-in Fab tab. Active state survives worker/browser restart. No collection occurs while the browser is closed or the computer sleeps. User pause/stop, authentication, account checks, and server deadlines are never bypassed. Once blocked after recovery limits or a persistent error, user action is required.

Recovery uses local state and deterministic rules, not an AI model or remote provider. No additional permission or provider key is needed. Optional AI assistance with the UI or reports is outside the recovery loop.

## Dashboard report

The partial/final dashboard separates added, already-owned, and not-acquired counts. A status-indexed query retrieves only not-acquired entries for a 50-row paginated list, including skipped bundles/promotions, failed products, and pending/verifying entries. Each row has a direct Fab link and reason/status. Pending or verifying entries remain unconfirmed until reconciliation completes. Exports are optional, and the dashboard needs no AI to expose this information.

## Session boundary

Fab's session stays in the browser. Cookies and CSRF values required for requests are not progress fields or diagnostics for the maintainer. Browser profile files and authenticated network captures are excluded from source and release packaging.

Acquisitions belong to the Fab account, while scan state belongs to the browser profile. A scan has pagination and availability limits and cannot establish completeness across all Fab products.

Brain captures durable decisions through its CLI. Graphify provides a development navigation index; source and tests establish behavior. Neither is required at runtime, and standard CI does not need AI credentials.
