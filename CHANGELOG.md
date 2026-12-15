# Changelog

## 0.2.2

- Include the official Chrome Web Store link in the English and French installation guide bundled in the combined GitHub ZIP.
- Align both browser packages and the download documentation with version 0.2.2.
- Update the development-only Playwright test dependency to 1.66.0.

## 0.2.1

- Add a visible English/French Fab data disclosure before Start/Resume and a bundled local privacy policy.
- Clarify session/CSRF handling, the local hashed account guard, exports, retention and optional donations. Declare Firefox authentication information conservatively alongside website content/activity.
- Disable private/incognito operation to keep persistent collection state out of private sessions.
- Prepare separate Firefox AMO and Chrome Web Store submission guides, English listing text and genuine store-sized screenshots using isolated sample data.
- Update Playwright and pinned setup-node actions. Keep zero production dependencies and the same browser permissions.

## 0.2.0

- Recover from transient network and server failures with bounded, persisted retries, without an AI supervisor. Respect manual pause/stop, account checks and fatal validation failures.
- Enforce a ten-minute minimum server pause even for short or past `Retry-After` values, while preserving longer waits.
- Reconcile uncertain acquisitions before retrying; postpone an unconfirmed product while other eligible products continue. Unresolved failures remain visible and prevent a false success state.
- Recover a missing Fab tab for reads, opening an inactive Fab tab when needed. Never move a pending POST to another tab before account revalidation.
- Display a final or partial dashboard recap with paginated unacquired products, reasons and direct Fab links. Bundles and temporarily free promotions keep their manual site flow.
- Keep the combined archive and browser-specific archives, with the same permissions and no production dependency.

## 0.1.2

- Skip normally paid offers temporarily discounted by 100% with `PROMOTION_REQUIRES_SITE_FLOW`, on initial inspection and refresh before acquisition.
- Keep normally zero-priced eligible individual assets automatic. Bundles continue to use `BUNDLE_REQUIRES_SITE_FLOW`.
- Direct manual cases to Fab through the CSV/JSON report links. The extension does not automate bundle or promotional checkout, and skipped products are not confirmed acquisitions.
- Update the combined and browser-specific installation/archive references to 0.1.2.

## 0.1.1

- Skip known Fab bundles with `BUNDLE_REQUIRES_SITE_FLOW`, including zero-price bundles, instead of sending them through the individual-product library flow.
- Continue processing eligible free individual assets. Bundle acquisition remains manual on Fab's own site; no automated bundle checkout is included.
- Explain skipped bundles in the report and documentation. Queue completion does not mean that skipped products were acquired.
- Update the combined and browser-specific installation/archive references to 0.1.1.

## 0.1.0

First development preview of Fab Free Collector. Version 0.1.0 uses GitHub's prerelease status.

- Browser extension with a dedicated collection dashboard.
- Quixel Megascans and all-free catalogue scopes.
- Catalogue scanning followed by collection, with pause/resume and stop controls.
- Dark dashboard, English by default with a remembered French option, and local CSV/JSON report exports.
- Local IndexedDB progress and worker-restart recovery.
- Zero-price offer checks and rate-limit waits of at least 600 seconds, with longer `Retry-After` handling.
- One download containing the Chromium and Firefox folders, plus optional browser-specific development archives.
- MIT licence and ussmarines copyright notice included in every browser package; optional PayPal support link.
- Cross-platform CI, archive checksums, and a GitHub provenance workflow.
- English documentation, French installation guide, and explicit privacy boundaries.
- Genuine English screenshots of the installed extension, cross-platform checks, Dependabot and CodeQL.

The GitHub archives are development distributions. A Firefox ZIP is not a Mozilla-signed XPI, and a GitHub release does not imply publication in a browser store.
