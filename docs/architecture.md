# Architecture

Fab Free Collector 0.1.2 is a browser extension written in native JavaScript. It has no framework, production package dependency, project-operated backend, or external AI service.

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

Quixel Megascans is the focused scope; all-free scans expand discovery to other publishers. Check an eligible offer before an add request: a free search filter alone is insufficient proof of a zero-price acquisition.

Known bundle listings are skipped with `BUNDLE_REQUIRES_SITE_FLOW` before the individual-product add request. Fab's bundle pages use their own acquisition flow, including for zero-price bundles. The extension does not implement that checkout flow. Users acquire bundles directly on Fab; the collector continues eligible free individual listings.

Skipped bundles count as processed and skipped, not confirmed acquisitions. CSV/JSON reports retain the reason, so queue completion does not imply ownership of every entry.

Normally paid offers with a temporary 100% discount are skipped with `PROMOTION_REQUIRES_SITE_FLOW`. Classification occurs on the initial offer inspection and on the pre-acquisition refresh. Normally zero-priced eligible individual assets continue automatically. The collector does not implement promotional checkout; report links let users complete the normal Fab site flow manually. Skipped promotions are processed entries, not confirmed acquisitions.

After a rate limit, wait at least 600 seconds and honor a longer `Retry-After`. Persist the deadline so a worker restart does not reset it.

## Session boundary

Fab's session stays in the browser. Cookies and CSRF values required for requests are not progress fields or diagnostics for the maintainer. Browser profile files and authenticated network captures are excluded from source and release packaging.

Acquisitions belong to the Fab account, while scan state belongs to the browser profile. A scan has pagination and availability limits and cannot establish completeness across all Fab products.

Brain captures durable decisions through its CLI. Graphify provides a development navigation index; source and tests establish behavior. Neither is required at runtime, and standard CI does not need AI credentials.
