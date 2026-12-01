# Validation of the initial preview

Recorded on 1 December 2026. This is a bounded validation record, not a guarantee of immunity from defects or browser warnings.

## Runtime and privacy boundaries

- Native MV3 JavaScript; no production npm dependencies, local server or native executable.
- Host access restricted to `https://www.fab.com/*`; browser permissions restricted to `storage` and `alarms`.
- Authenticated requests and CSRF handling remain in the isolated Fab content script. Public status and exports exclude the account identity, its private binding fingerprint and credentials.
- The PayPal link is a user-clicked navigation with `noopener noreferrer`. It adds no host permission, background request or payment integration.
- Release archives use an explicit reviewed file list and normalized line endings, with SHA-256 checksums. Browser profiles, private checkpoints and developer dependencies are excluded.

## Checks performed

- Node unit and regression tests cover numeric zero prices, account changes, uncertain writes, stop/resume, pagination counts, hostile messages, ten-minute and longer server waits, storage conflicts, CSV formula neutralization and release packaging.
- Chromium: the actual unpacked MV3 extension completed a synthetic one-asset acquisition in an isolated profile. All network requests were intercepted locally; the fixture checked the CSRF request, confirmed ownership, exports and real IndexedDB reload/index/CAS behavior.
- Firefox: real headless Firefox rendered the shared responsive dashboard and exercised native IndexedDB. This is not a signed Firefox add-on installation test.
- Mozilla `web-ext` 10.8.0 validated the generated Firefox manifest with zero errors, warnings or notices.
- Source syntax, narrow permissions, unsafe HTML/execution sinks and common secret formats are checked by `npm run check`. This scanner does not detect every possible secret format.
- Brain pages are read and written through the pinned reference CLI. Graphify builds a local code-only graph; CI checks its source fingerprints without an LLM or Graphify installation.

## Independent review and limits

Independent reviews found and led to fixes for stopped jobs awaiting confirmation, a STOP race during asynchronous tab lookup and changing the active Fab tab between account checks and writes. Regression tests cover those paths.

The managed Codex Security scan was **NOT EXECUTED**: its Windows output-directory ACL validation failed before source analysis. It must not be reported as a successful scan. The source reviews and tests above are separate evidence.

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
