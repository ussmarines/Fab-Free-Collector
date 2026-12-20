# Releases and verification

## 0.3.1 — Catalogue changes during a search

A completed pass keeps its saved listings when Fab’s total changes and the distinct count falls between the two totals. The dashboard and JSON export flag the change. A new search picks up later additions. The three automatic scan retries now cover repeated cursors, stalled pagination and inconsistent counts. Account, ownership and price checks still apply before adding a product.

## Build locally

Use Node.js 24 from the repository root:

```sh
npm ci --ignore-scripts
npm test
npm run check
npm run ai:check
npm run brain:check
npm run build
```

Before tagging, check the browser-fixture CI job as well as the operating-system test matrix. The fixture job installs the locked Playwright test browsers and uses synthetic responses, not a live Fab account.

Version 0.3.1 produces:

```text
dist/fab-free-collector-0.3.1.zip
dist/fab-free-collector-0.3.1-chromium.zip
dist/fab-free-collector-0.3.1-firefox.zip
dist/SHA256SUMS
```

Chrome users can install from the [Chrome Web Store](https://chromewebstore.google.com/detail/lpidpkgmpdfhjbiaogpfmgggimbjhlgg). The combined ZIP is the recommended download for manual installation. It contains `INSTALL.md`, a `chromium/` folder and a `firefox/` folder. Each browser folder has its own manifest and MIT `LICENSE` notice. The browser-only ZIPs remain available for users who need one build. The shared installation guide is authored in `docs/INSTALL.md` and copied to the combined archive root during packaging.

Packages contain only selected extension files. Exclude working directories, browser data, test captures, credentials, progress databases, Brain tooling, Graphify environments, and development dependencies.

## Store submissions

Use the [store submission kit](store/README.md) for the browser-specific ZIPs, matching source, English fields, screenshots and reviewer instructions. The combined download is for users; it is not a store-upload package. Version 0.2.1 adds a bundled privacy policy, visible data disclosure and private-browsing exclusion.

## Publish a version

Version 0.2.0 adds persisted, bounded local recovery without an AI provider: six transient GET/network/5xx retries with minimum scheduled delays of 30, 60, 120, 240, 480, and 600 seconds; ownership reconciliation before retrying an uncertain POST; a ten-minute product deferral with up to three add attempts per product before manual intervention; and up to three automatic restarts for catalogue drift. Browser wake-up may occur later than the scheduled minimum. An explicit Resume gives failed products up to three more attempts. Remaining failures block final completion, and retry exhaustion requires manual attention.

For a read, an active run can reattach an available Fab tab or create an inactive one if no Fab tab exists, then reuse it. It does not navigate or reload user pages. A tab disappearing during a POST leaves an uncertain result and requires account/ownership reconciliation before another write context. User stop/pause prevents automatic tab creation. Tab IDs are not persisted across restart; do not describe the behavior as a lifetime single-tab guarantee.

The dashboard adds a partial/final summary of added, already-owned, and not-acquired products, plus a 50-row paginated not-acquired list with direct Fab links and reasons/statuses. CSV/JSON exports and AI assistance are optional. Check the actual recovery limits, persisted deadlines, stop/pause behavior, interrupted-write reconciliation, and report pagination for the changed source before publishing. Record actual results; earlier results do not qualify 0.2.0.

The rate-limit wait is always at least 600 seconds when `Retry-After` is shorter, including short numeric, past-date, and near-future values. Longer server deadlines remain intact. Browser closure/sleep cannot perform work; active runs can continue after launch only when prerequisites are ready. No sign-in, account check, or user pause/stop is bypassed.

The existing `PROMOTION_REQUIRES_SITE_FLOW` and `BUNDLE_REQUIRES_SITE_FLOW` exclusions remain: bundles and temporary 100%-discount promotions need manual Fab site acquisition through their report links. Normally zero-priced eligible individual products remain automatic. No checkout automation is added.

1. Update package and manifest versions, changelog, and installation documentation together.
2. Run affected checks and review the exact archive contents.
3. Merge reviewed source into `main` and verify CI on that commit.
4. Create and push a matching `vX.Y.Z` tag pointing at the reviewed main commit.
5. Inspect the release workflow and assets before announcing the release.

The workflow checks tag/package version agreement and requires the tagged commit to belong to `main`. It builds archives and runs browser fixture tests before generating GitHub attestations and publishing ZIPs and checksums with a job-scoped token. A failed browser check prevents attestation and publication. PR CI has read-only repository permissions and no Fab account session.

Starting with the owner-approved promotion of `v0.2.1`, releases are official GitHub releases and marked Latest. The workflow does not infer a preview status from a `0.x` version number. Earlier releases retain their historical status. Promotion changes release metadata and notes, not the existing tag or verified archive bytes. A tagged source snapshot may therefore retain wording from before the promotion; the main README and release page give the current status. GitHub release status remains independent of browser-store publication and Mozilla signing. A configured workflow does not mean that a release has already been published; inspect the completed run and release page.

Actions are pinned to full commit SHAs. Dependabot proposes updates; review their source and changes before merging.

### Published 0.1.1 baseline

[Version 0.1.1](https://github.com/ussmarines/Fab-Free-Collector/releases/tag/v0.1.1) was published from source `bf7a3c1`. All three published ZIPs matched their local SHA-256 values and had their GitHub provenance verified. Its CI and CodeQL checks were successful, with 54 Node tests recorded. These results belong to 0.1.1 and do not establish validation of 0.1.2.

### Published 0.1.0 baseline

[Version 0.1.0](https://github.com/ussmarines/Fab-Free-Collector/releases/tag/v0.1.0) was published from source `3f9369f`; all three archives had their SHA-256 values and GitHub provenance verified. Keep that evidence attached to 0.1.0 rather than treating it as validation of later changes.

Version tags are protected by enforced GitHub ruleset `28498838`, which disallows tag updates, deletion, and bypass. Publish fixes under a new version/tag; do not move the existing `v0.1.0` tag.

## Verify downloaded bytes

Download the combined ZIP and `SHA256SUMS` from the same release. On Linux:

```sh
sha256sum fab-free-collector-0.3.1.zip
```

On macOS:

```sh
shasum -a 256 fab-free-collector-0.3.1.zip
```

On PowerShell:

```powershell
Get-FileHash -Algorithm SHA256 .\fab-free-collector-0.3.1.zip
```

Compare the printed hash with the entry for that exact filename in `SHA256SUMS`. For a browser-only download, substitute its filename. If all three ZIPs are present, Linux users can also run `sha256sum --check SHA256SUMS`. Checksums detect changed bytes relative to the checksum file; obtaining both from a compromised source does not independently establish authenticity.

With a current GitHub CLI, verify provenance:

```sh
gh attestation verify fab-free-collector-0.3.1.zip --repo ussmarines/Fab-Free-Collector
```

Inspect the repository, workflow, tag, and source commit. Attestations describe where and how an artifact was built; they do not guarantee harmless code. [GitHub documentation](https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/use-artifact-attestations).

## Browser signatures

Mozilla signing is separate from GitHub checksums and attestations. Standard Firefox requires a signed XPI for permanent installation. A maintainer can submit for a public AMO listing or obtain an unlisted signature for self-distribution, with an appropriate Mozilla account and adherence to add-on policies. An unsigned ZIP must not be labelled signed. [Mozilla documentation](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/).

Before a Mozilla submission, lint the built Firefox folder with the reviewed official tool. This optional maintainer command uses npm's package cache rather than installing a global executable:

```sh
npx --yes --package web-ext@10.8.0 --ignore-scripts web-ext lint --source-dir dist/firefox --output json
```

Review warnings as well as errors. A clean lint result does not establish a successful Firefox installation or Mozilla signing review. The manifest requires Firefox desktop 140 and sets Android metadata to 142 for the built-in data-consent display. Android metadata does not establish tested mobile support.

The Firefox manifest declares `websiteContent` and `websiteActivity` for requests and library interactions sent to Fab. This is separate from telemetry: the project has no telemetry service and the maintainer does not receive session credentials. Recheck the declaration against the actual data flow before an AMO submission. Lint does not certify compliance with Mozilla's policies. [Mozilla consent documentation](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/).

Chrome Web Store publication is a separate step. The Chromium ZIP remains available for manual installation in developer mode. [Chrome documentation](https://developer.chrome.com/docs/extensions/how-to/distribute).

This project does not ship a native executable. Should that change, Windows Authenticode and macOS Developer ID/notarization require their own release design. GitHub attestations do not satisfy OS requirements. [Microsoft signing](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options), [Apple notarization](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution).

## Repository security settings

Verify secret scanning and push protection, enable Dependabot alerts when relevant, and enable private vulnerability reporting. Supported-pattern scanning does not replace checking for browser session material and private local files.

`main` requires the four CI checks and is protected against force pushes and deletion, including administrator bypass. CodeQL default setup is enabled for JavaScript/TypeScript and Actions, with the extended suite and weekly analysis. Review its actual results and triage rationale in [the validation record](VALIDATION.md); configuration alone does not establish a successful scan. Browser-store signing keys and Fab sessions do not belong in PR workflows.
