# Changelog

## 0.3.0

- Count distinct listings before filtering in JSON exports and keep the saved report’s status separate from a pending search during account verification.

- Keep a completed empty report at 100% during an account change, including after reload. An unfinished scan with zero results stays incomplete.

- Keep the saved report’s catalogue and filters with its counters while Fab verifies the account for a pending search.

- Show the collection’s catalogue and filters in the progress panel while users prepare a separate search.

- Keep the prepared catalogue when pausing again, protect drafts while the dashboard loads and preserve other catalogues’ filters when a new collection starts.

- Restore the selected catalogue and per-catalogue filter drafts after a dashboard reload in the same tab, including empty selections. Resume keeps the original run filters.

- Discard individual ownership results that expire during a second interruption. Recheck ownership before counting an item or declaring an addition unsuccessful, even after the third attempt.

- Preserve filter drafts through pause and resume without changing the saved run. Recheck expired batch results before counting items as already owned, including after sleep.

- Refresh ownership after 30 seconds, including when a browser wakes mid-batch. Keep the ten-second account and price checks.
- Remember each catalogue's filter choices while the dashboard is open. On the first switch, carry over compatible selections only.

- Recheck ownership across the remaining batch after automatic waits and reconcile pending additions first.
- Keep empty reports until account verification, show completed empty searches at 100%, and match a bundle's product type in either field.

- Check conflicting duplicate listings and product types against the detail page. Keep known bundles without individual licenses in the manual report.
- Restore unused add attempts after a confirmed pre-dispatch pause or missing CSRF token. Keep the collection progress visible during ownership checks.

- Keep short pacing waits inside the worker after repeated throttling so ownership verification can finish. Server deadlines still apply.
- Remember bundle markers across scans and reloads. Resolve missing product types, conflicting category roots and malformed channels before adding anything.
- Show a checked parent when all visible subcategories are selected, preserving the explicit choices.

- Reject contradictory channel metadata in search results and listing details. Keep uncertain additions open if the offer or channel changes.
- Refresh the filters and report for each new run even when counts match. A new search drops the previous item's local wait while keeping server deadlines.

- Select Quixel, MetaHuman, Unreal Engine, UEFN or all free products, with multiple product types and expandable categories in English and French.
- Refresh ownership and price on resume. Discard ownership results obtained under another Fab account, including interrupted add confirmations.

- Restart failed scans correctly after Stop and keep scan progress visible while waiting or paused.
- Check incomplete search categories on listing pages and report unverifiable categories. Keep uncertain additions unresolved if their category changes or disappears.
- Preserve read retry limits when the background worker restarts and revalidates ownership.
- Prioritize regular zero-price offers over promotions and limit automatic HTTP 503 read retries to six while honoring server deadlines.

- Keep the previous report until the original account is verified for a new search.
- Recover saved pauses, stops and server waits after IndexedDB write failures using local extension storage.
- Honor longer server delays on HTTP errors, maintain request spacing after slow saves and repair verified legacy completions.

- Reset read retries when a listing is skipped and handle items that become due during a queue lookup.
- Preserve completed runs when a late Stop arrives. Explain exhausted read and scan retries in English and French.
- Clarify when failed products receive another set of three add attempts.

- Respect HTTP 503 delays after add requests and reconcile ownership before retrying.
- Recheck validation expiry after storage and tab delays, before sending an add request.
- Continue past missing listing details (404) and retain unresolved additions for review.
- Allow a different scope for a new search without changing the saved scope on resume.

- Show progress for the current Quixel or full catalogue pass, with a reason and attempt number for automatic rescans.
- Show the last saved activity and warn after two minutes without activity outside scheduled waits.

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
