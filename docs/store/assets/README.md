# Store screenshots

These are real screenshots of the bundled Chromium extension dashboard, in English and dark mode. **All account, catalogue and acquisition responses are synthetic sample data.** They do not show acquisitions on a real Fab account.

| File | Caption |
| --- | --- |
| `chrome-01-overview.jpg` | Sample data: dashboard before collection, including the data-handling notice. |
| `chrome-02-recap.jpg` | Sample data: one free individual asset added; one bundle and one 100%-discount promotion require manual Fab action. |
| `chrome-03-rate-limit.jpg` | Sample data: a mocked HTTP 429 with `Retry-After: 600` triggers the extension's real automatic rate-limit pause. |
| `icon128.png` | Existing 128 × 128 icon copied from the Chromium package. |

The three JPEGs use a **1280 × 800** viewport, device scale factor 1 and JPEG quality **93**. The recap and wait views may be scrolled to show the relevant dashboard section. No DOM content is injected or changed for the screenshots.

## Reproduce

Prepare the reviewed **0.2.1** `dist/chromium` build and install this repository's pinned development dependencies and Playwright Chromium using the normal development setup. Then run:

```text
node tools/store-assets.mjs
```

The script does not build the extension or install dependencies. It launches fresh temporary Chromium profiles, loads the real extension, intercepts every Fab request with a known local fixture and blocks other external page requests. Unexpected Fab endpoints fail the run. The profiles are closed and removed afterward; an existing browser session is never used.

Fixtures drive the actual content script, background controller, collector, persistence and dashboard. Captures wait for application state, assert the result, and check the JPEG dimensions directly. `capture-evidence.json` records the synthetic scenario outcomes and capture sizes without credentials or profile paths.

This evidence establishes the captured fixture behavior only. It does not prove live Fab behavior, Firefox runtime behavior, signing, or store approval. The countdown changes with elapsed time, so regenerated files are not expected to have identical hashes. The captures and captions must stay consistent with the final package submitted to each store.
