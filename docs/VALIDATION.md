# Validation record

Initial record: 1 December 2026. Later changes are dated in their own sections. This is a bounded validation record, not a guarantee of immunity from defects or browser warnings.

## 0.3.1 catalogue changes — 20 December 2026

Local checks with synthetic responses and isolated profiles, based on `1300e67` plus the 0.3.1 changes:

- All 163 Node tests passed. Repeated cursors, empty nonterminal pages, duplicate-only pages and inconsistent totals exhausted the three-restart budget without writes. Pause, reload, price changes and missing listings were exercised.
- Chromium MV3 handled a growing catalogue and displayed the change in English and French. The JSON report retained the flag during account verification. The temporarily installed Firefox extension handled a shrinking catalogue with two count reads and a single simulated add.
- In both Chromium and Firefox, the large IndexedDB fixture reported 48,388 then 48,408 listings. After reopening the database, 2,017 pages yielded 48,407 already owned, one simulated add and zero pending. No second pass over the global catalogue was needed.
- Source checks, build, browser fixtures, Brain links, Graphify fingerprints and ZIP checksums passed. Firefox lint reported zero errors, warnings or notices. No live Fab account, store installation or publication was tested.

## 0.2.1 store preparation — 2 December 2026

Local validation on Windows with Node 26.8.1/npm 11.19.0:

- Locked installation with lifecycle scripts disabled; npm audit: **0 known vulnerabilities**. npm outdated returned no updates. Production dependencies: **0**; Playwright **1.65.2**, Brain tooling **0.4.2**. setup-node is pinned to official **7.2.0** commit 8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce; other Actions pins remain unchanged.
- **91/91 Node tests** passed, including package reproducibility, explicit archive allowlist, bundled privacy page and private-browsing manifest exclusion. Source syntax, permissions, executable sinks and secret-pattern boundaries passed.
- Chromium MV3 extension fixture passed: actual content/background/controller/UI flow, one synthetic ordinary addition, two manual site-flow exclusions, recap links, FR/EN, visible pre-start disclosure, bundled privacy page, dark/mobile layout and IndexedDB. Firefox shared dashboard and native IndexedDB fixture passed.
- Actual **Firefox 161** temporary addon installed in an isolated profile using official web-ext **10.8.0**. Its real dashboard/runtime/background/IndexedDB flow completed one synthetic addition and two skipped bundle/promotion cases; safe export excluded the synthetic account ID. New database connection read persisted completion and rows. **Tab/content transport is mocked**: no real Fab account or requests, and no signed-installation or AMO approval claim.
- Final Firefox package lint with web-ext **10.8.0**: **0 errors, 0 warnings, 0 notices**, correct version 0.2.1/minimum Firefox 140. This is separate from native runtime evidence.
- Three real English dashboard screenshots captured with synthetic responses at **1280 × 800 JPEG**, including a mocked HTTP 429/Retry-After 600 reaching the actual persisted waiting state with no POST. Public [capture evidence](store/assets/capture-evidence.json) contains no account data.
- Brain links and Graphify fingerprints passed. Graph regenerated: **377 nodes, 601 edges, 28 source fingerprints**. No live-account collection or browser-store submission was performed for this change.

Final local archives:

| Archive | Bytes | Files | SHA-256 |
| --- | ---: | ---: | --- |
| Chromium | 42,274 | 15 | bfe95bd570c508b79cb276708ad23eda10ab711b1d94211c5aa1dc8bb9c5a73e |
| Firefox | 42,419 | 15 | 199a83ff89d0cc508f9a4459e2e0e0fe839d5c02df3c876ce0d86fcdec8e4255 |
| Combined | 89,479 | 31 | 1c2c89be7f97367714c1988904a721275f4b1839ee4ab7bd57585357b882d03e |

Only browser-specific ZIPs are store upload packages. Matching source is the tagged repository archive. Owner identity/account verification, a usable private review account, final dashboard certifications, store signing/review and any Fab service authorization remain separate from this technical evidence. Earlier managed Codex Security ACL limitations below are not represented as a successful scan. CI/release results must be checked on the actual published commit and tag.

Reproduce the optional native Firefox check with an official web-ext installation:

~~~text
node tools/firefox-runtime-smoke.mjs --web-ext-module /path/to/web-ext/index.js
~~~

The helper creates a temporary profile through web-ext; it does not use or change the owner's browser profile. See its source for the bounded synthetic transport and cleanup.

## 0.2.0 bounded local-recovery scope — 2 December 2026

Version 0.2.0 adds deterministic recovery using persisted local state, without an AI provider, API key, or additional permission. Transient GET/network/5xx failures have up to six retries with minimum scheduled delays of 30, 60, 120, 240, 480, and 600 seconds. Browser wake-up can be later; the background alarm floor is one minute. An exhausted recovery sequence becomes a manual block.

For reads, an active run can reattach an available Fab tab or create an inactive one when none is present, then reuse it. It does not navigate or reload user pages, and repeated closures may lead to later replacements. User stop/pause prevents automatic creation. Tab IDs are not persisted across restart. A POST remains pinned to its chosen context; losing it leaves an uncertain result followed by account/ownership reads before another write context is selected.

Uncertain writes are reconciled through ownership before any further POST. An unowned product is deferred for ten minutes while other eligible products continue. Each product gets up to three add attempts, including the first. If all three remain unconfirmed, the product is marked failed. Only an explicit Resume gives failed products up to three more attempts. A browser restart preserves the count. Unresolved failures block final completion. Catalogue drift permits at most three automatic scan restarts before blocking acquisition.

The partial/final dashboard reports added, already-owned, and not-acquired totals. Its not-acquired list has 50 entries per page, direct Fab links, and reasons/statuses for bundles, temporary promotions, failures, and pending/verifying entries. Pending/verifying entries are not yet confirmed. The dashboard requires neither AI assistance nor a CSV export to expose those links.

The documented **600-second minimum** also applies to short numeric, past-date, and near-future `Retry-After` values. Longer server deadlines remain intact across stop, worker/browser restart, and a new search. Account and price must be revalidated after waits. An active run may continue after launch with the same account and a ready, signed-in Fab tab. Browser closure/sleep performs no work, and user pause/stop, sign-in, and account checks are never bypassed.

Local validation reported on **2 December 2026**: the full Node suite passed **91/91 tests**, including the 62-test focused core group, 11 background tests, 12 UI tests, and content/build coverage. A simulated sleep during pre-write validation resumed through fresh checks without an early or duplicate POST. `npm run check` and the Brain link lint also passed. These are local unit/static results, not browser or remote CI results.

The recorded 0.2.0 build produced:

| Archive | Size in bytes | Files |
| --- | ---: | ---: |
| `fab-free-collector-0.2.0-chromium.zip` | 38,674 | 14 |
| `fab-free-collector-0.2.0-firefox.zip` | 38,806 | 14 |
| `fab-free-collector-0.2.0.zip` | 82,232 | 29 |

The 0.2.0 isolated browser fixture passed on Chromium and Firefox for dashboard/storage behavior. Native IndexedDB v1-to-v2 migration preserved a synthetic 262-record checkpoint, revision, confirmed assets and deadlines. Due-item priority and future-item exclusion, all four unacquired status groups and two-page review of 62 unacquired records were checked while excluding 200 owned records. A tripwire rejected full scans of acquired assets. The actual Chromium MV3 extension also passed the ordinary acquisition, manual bundle/promotion recap links, literal untrusted text, FR/EN, dark/mobile, privacy and compare-and-swap checks.

The Firefox 0.2.0 build also passed Mozilla `web-ext` 10.8.0 static lint with zero errors, warnings or notices. This does not establish actual Firefox extension installation/runtime, Mozilla signing or store approval. No new 0.2.0 CI or CodeQL result is established by these local checks. The managed Codex Security ACL failure below remains separate evidence. Recovery does not guarantee that every backend error can be repaired automatically.

## 0.1.2 promotional-offer scope

The 0.1.2 change classifies normally paid offers with a temporary 100% discount as `PROMOTION_REQUIRES_SITE_FLOW`, both on initial inspection and on refresh before acquisition. It keeps normally zero-priced eligible individual assets automatic and preserves `BUNDLE_REQUIRES_SITE_FLOW` for known bundles. The reports provide Fab links for manual site acquisition; skipped products are not confirmed acquisitions. No bundle or promotional checkout automation is added.

Local validation of the 0.1.2 patch: all **61 Node tests passed**, including a restored promotional offer, refresh after suspension, permanent zero-priced offers and ownership handling. The actual isolated Chromium extension fixture processed three products: one standard addition and two site-flow exclusions, with exactly one ordinary POST and no bundle or promotion POST. Both aggregate reads, report reasons and canonical links were checked. Chromium and Firefox dashboard/storage, dark palette, FR/EN persistence, responsive layout and privacy checks passed. Source/permission/secret-boundary checks, Brain links and Graphify fingerprints also passed.

Historical CI, dependency and CodeQL observations below retain their stated source scope. Use the workflow results for the exact published 0.1.2 revision as the current remote evidence.

## Focused Firefox 0.1.2 static check — 1 December 2026

Mozilla's official `web-ext` **10.8.0** linter inspected the generated Firefox 0.1.2 build and exited with code **0**, reporting **0 errors, 0 warnings, and 0 notices**. Its metadata identified version 0.1.2 and minimum Firefox version 140.0.

The Firefox ZIP contained **14 files**, each matching the generated Firefox build folder byte for byte. The checked artifact was `fab-free-collector-0.1.2-firefox.zip`, with SHA-256:

```text
5ec89ea557dec09712612a0e173942e94c6b00b656154c3097065c5cf0e85796
```

This was a static lint and package-content check. It did not install or run the actual extension in Firefox, and does not establish Firefox extension runtime compatibility, Mozilla signing, or AMO submission or approval. Earlier shared-dashboard and IndexedDB checks are separate evidence and do not close that installation/runtime gap.

## Published 0.1.1 baseline

[The 0.1.1 preview](https://github.com/ussmarines/Fab-Free-Collector/releases/tag/v0.1.1) was published from source `bf7a3c1`. Its combined, Chromium-only, and Firefox-only ZIPs matched the local SHA-256 values and had their GitHub provenance verified. CI and CodeQL were successful, with 54 Node tests recorded. This evidence qualifies that 0.1.1 source, not later changes.

## 0.1.1 bundle-handling scope

The 0.1.1 change skips known bundles with `BUNDLE_REQUIRES_SITE_FLOW`, including listings with zero-price offers, while eligible free individual assets continue. Bundle acquisition uses Fab's own site flow and is not automated by this change. Skipped bundles remain visible in the report and are not confirmed acquisitions.

The motivating site observation was a free bundle whose detail data identified `listingType: bundle`; the individual-product library request returned HTTP 400, while its bundle page offered **Buy now** and **Add to cart**. This observation does not establish a general public API contract or a successful automated bundle acquisition.

Local validation of the 0.1.1 patch: all **54 Node tests passed**, including a bundle and an ordinary free asset in the same catalogue, ownership of an existing bundle, an offer refreshed to a bundle, and canonical report links that ignore supplied URLs and private fields. The actual Chromium extension fixture confirmed one ordinary addition and one skipped bundle, with zero POSTs for the bundle and both aggregates checked before the ordinary POST. Chromium and Firefox dashboard/storage checks also passed. Source/permission/secret-boundary checks and Brain links passed. These checks use synthetic data and do not establish bundle acquisition through Fab.

The dependency and security observations below retain their stated baseline scope. Consult the CI and CodeQL results for the exact published source revision.

## Published 0.1.0 baseline

[The 0.1.0 preview](https://github.com/ussmarines/Fab-Free-Collector/releases/tag/v0.1.0) was published from source `3f9369f`. SHA-256 values and provenance were verified for its combined, Chromium-only, and Firefox-only archives. This release evidence belongs to that source and does not qualify 0.1.1 changes.

## Runtime and privacy boundaries

- Native MV3 JavaScript; no production npm dependencies, local server or native executable.
- Host access restricted to `https://www.fab.com/*`; browser permissions restricted to `storage` and `alarms`.
- Authenticated requests and CSRF handling remain in the isolated Fab content script. Public status and exports exclude the account identity, its private binding fingerprint and credentials.
- The PayPal link is a user-clicked navigation with `noopener noreferrer`. It adds no host permission, background request or payment integration.
- Release archives use an explicit reviewed file list and normalized line endings, with SHA-256 checksums. Browser profiles, private checkpoints and developer dependencies are excluded.

## 0.1.0 distribution layout

The published 0.1.0 combined download is `fab-free-collector-0.1.0.zip`: an `INSTALL.md` guide plus `chromium/` and `firefox/` builds. Each browser folder includes its manifest and the MIT `LICENSE` notice for ussmarines. The release also includes the two browser-only ZIPs.

This layout is one download with two builds, not a universal browser installer or a Mozilla-signed XPI. Changing packaging requires checking the new archive contents and checksums; the earlier CI baseline below must not be assigned to later packaging or interface edits without their own checks.

## Dependency and action versions

Release-preparation snapshot recorded on **1 December 2026**. These are the versions and results already checked during release preparation, rather than a new audit of subsequent edits.

| Development dependency | Recorded version | Registry result |
| --- | --- | --- |
| `playwright` | `1.65.1` | Matches the registry's latest version at the recorded date. |
| `@mindmux/brain-md` | `0.4.2` | Matches the registry's latest version at the recorded date. |

The recorded `npm outdated` JSON result was `{}`. The recorded `npm audit` result reported **0 vulnerabilities** for that dependency snapshot. This does not establish that all code is free of vulnerabilities or that future registry results will remain unchanged. Production npm dependencies remain **zero**; these two packages are development-only.

| GitHub Action | Recorded current official version |
| --- | --- |
| `actions/checkout` | `7.0.1` |
| `actions/setup-node` | `7.1.0` |
| `actions/upload-artifact` | `7.0.2` |
| `actions/attest` | `4.2.2` |

Workflow references use full commit SHAs rather than mutable version tags. Dependabot PR #1 was merged as `1a6b2ff`; its baseline CI completed all four required jobs successfully. Those jobs are `Checks (ubuntu-latest)`, `Checks (windows-latest)`, `Checks (macos-latest)`, and `Browser fixture checks`. Main-branch protection requires those four checks and blocks force pushes and branch deletion. These are dated configuration and baseline observations, not results for later source changes.

## Checks performed for the 0.1.0 baseline

- All 48 Node unit and regression tests passed locally. They cover numeric zero prices, account changes, uncertain writes, stop/resume, pagination counts, hostile messages, ten-minute and longer server waits, storage conflicts, CSV formula neutralization and release packaging.
- Chromium: the actual unpacked MV3 extension completed a synthetic one-asset acquisition in an isolated profile. All network requests were intercepted locally; the fixture checked the CSRF request, confirmed ownership, exports and real IndexedDB reload/index/CAS behavior.
- Firefox: real headless Firefox rendered the shared responsive dashboard and exercised native IndexedDB. This is not a signed Firefox add-on installation test.
- The final browser fixtures checked English by default, persisted FR/EN choices, the dark palette, readable contrast and a 390 px layout without horizontal overflow. Repository illustrations are genuine captures of the unpacked extension in that isolated profile.
- Both catalogue aggregates and the final account check must complete before acquisition. Tests cover a changing total, suspension between validation steps and explicit rescan without losing cooldown or confirmed ownership.
- Mozilla `web-ext` 10.8.0 validated the generated Firefox manifest with zero errors, warnings or notices.
- Source syntax, narrow permissions, unsafe HTML/execution sinks and common secret formats are checked by `npm run check`. This scanner does not detect every possible secret format.
- Brain pages are read and written through the pinned reference CLI. Graphify builds a local code-only graph; CI checks its source fingerprints without an LLM or Graphify installation.

## Independent review and limits

Independent reviews found and led to fixes for stopped jobs awaiting confirmation, a STOP race during asynchronous tab lookup and changing the active Fab tab between account checks and writes. Regression tests cover those paths.

The managed Codex Security scan was **NOT EXECUTED**: its Windows output-directory ACL validation failed before source analysis. It must not be reported as a successful scan. The source reviews and tests above are separate evidence.

GitHub CodeQL default setup is enabled for JavaScript/TypeScript and Actions, with the extended suite, remote and local sources, and weekly analysis. Its first analysis completed on commit `1a6b2ff34515948f6783c1da1e232f09b8107264`. Five development-tool findings were statically triaged: three VM calls execute fixed repository sources in test fixtures, and two CLI wrappers accept explicit developer executable overrides. No Fab/runtime input reaches these paths; tools and tests are excluded from the extension archives. The three test findings were classified as **used in tests** and the two operator-configuration findings as **false positives**, with individual rationales retained on alerts 1–5. This is static triage, not runtime validation or a claim that CodeQL proves the software safe. Review future changes to these boundaries.

The new extension has not been used to acquire assets from a real Fab account during these tests. The owner's separate, authorized collection was left running independently. Fab's interfaces are not a public stability contract and may change.

The initial GitHub release is a preview. Chrome Web Store/Edge Add-ons publication and Mozilla signing are separate distribution steps. No unsigned GitHub archive should be described as a signed store installation. Safari and mobile Firefox have not been qualified.

## Reproduce

```sh
npm ci --ignore-scripts
npm test
npm run check
npm run build
npx --no-install playwright install chromium firefox
npm run test:browser
npm run brain:check
npm run ai:check
```

For the optional Mozilla linter, see [the release guide](releases.md). CI repeats the supported platform checks; use the workflow results for the exact published commit as the current evidence.
