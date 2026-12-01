# Contributing

Use Node.js 24 and a current desktop browser. Runtime has no third-party package dependencies or framework. Keep that small footprint unless a change has a concrete need for a dependency.

## Local checks

```sh
npm ci --ignore-scripts
npm test
npm run check
npm run build
npm run ai:check
npm run brain:check
```

The locked Playwright development dependency supports browser fixture tests; it is not shipped with the extension. Install the test browsers and run them separately:

```sh
npx --no-install playwright install chromium firefox
npm run test:browser
```

On Linux CI, `playwright install --with-deps chromium firefox` installs browser system dependencies too. Fixtures use synthetic responses instead of a real Fab login.

Tests use Node's built-in runner. Run affected checks after changing their inputs and record actual results. A check skipped because a browser or optional tool is unavailable is not a pass.

Use fixtures or a small, explicitly chosen browser sample before a large real collection. Do not include an authenticated Fab session in CI, ask others to paste session values, or run two collectors against one account while testing.

## Keep these contracts

- Zero-price eligible offers only; skip ambiguity.
- Quixel-first scope and an all-free scope.
- Durable local progress, pause/resume, and recovery after MV3 worker suspension.
- At least 600 seconds of backoff on rate limits, honoring longer `Retry-After` values.
- Fab-only host access, with `storage` and `alarms` permissions.
- No telemetry, external backend, runtime remote code, or account-data export.
- Explicit Chrome/Firefox differences and browser-specific manifests where required.

## Documentation and project knowledge

Update behavior in the English README and [French guide](docs/fr.md), then add a concise [changelog](CHANGELOG.md) entry.

Read `AGENTS.md` and `BRAIN.md` before working with project knowledge. Brain reads and writes go through its configured CLI; do not hand-edit `brain/`. Capture durable decisions rather than copying implementation details.

Graphify is a development aid, not a runtime dependency or security proof. With a reviewed local installation, run:

```sh
npm run ai:graph
```

If Graphify is unavailable, state that graph generation was not executed. Standard CI does not install it or need an AI-service key. Validate important relationships against the source, particularly after changing extraction tooling.

## Pull requests

Explain the concrete behavior change, verification, and untested browsers or systems. Keep generated release archives out of commits. Never attach account data, browser captures, or profile folders.

Security reports follow [SECURITY.md](SECURITY.md). Participation follows [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
