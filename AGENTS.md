<!-- BEGIN brain.md -->
## Project Brain

This project keeps a **Project Brain**: a persistent memory layer of its durable decisions, requirements, and constraints. Read `./BRAIN.md` for the full read/write contract.

The `brain` CLI is not guaranteed to be on `PATH`. From the project root, invoke it as `node <brain-page-skill-dir>/bin/brain.mjs <subcommand> [flags]`, resolving `<brain-page-skill-dir>` to the installed `brain-page` skill directory.

Maintain the brain as part of normal coding work — not as a separate task. While discussing or implementing features:
- **Start of a task:** load relevant context with the `brain` CLI (`list-pages`, `read-page`, `read-root`). Prefer a narrow read over scanning everything.
- **When a decision, requirement, constraint, or durable insight settles** (in chat or while coding): capture it immediately via the `brain` CLI. Do not wait to be asked and do not batch it for later.
- **Language:** write compiled_truth, root pages, and timeline summaries in the user's working language, and pass `--summary` in that language on `create-page` and `update-truth`.
- **Pure implementation with no new decision:** do not write to the brain.
- **When overturning a prior conclusion:** update the page (`update-truth` and/or `append-timeline` with `kind: reversal`, or `archive-page`).
- Only store what will still matter in six months and is hard to reconstruct from the code alone.
- Never hand-edit brain files. If a brain MCP server is connected and authenticated, prefer it; otherwise use the `brain` CLI.

The brain skills (`brain-setup`, `brain-page`, `brain-ingest`, `brain-bootstrap`) are installed in your global skills directory. To scaffold a new project, run `node <brain-page-skill-dir>/bin/brain.mjs init` from its root.

If native notes/history are available, keep relevant brain page IDs and unresolved task state in notes; search history for earlier task evidence. After context rollover, re-read relevant pages through the CLI for current project facts. Do not copy task history into the brain.
<!-- END brain.md -->

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `npm run ai:graph` to rebuild the local code-only graph and its source fingerprints. The wrapper uses a fresh Graphify output directory, skips clustering and makes no LLM API calls. CI verifies the committed fingerprints with `npm run ai:check`.
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.

## Repository contract

- Superpowers is not enabled for this repository. Do not invoke its workflows automatically.
- Runtime: native Manifest V3 JavaScript, no framework or production dependency. Keep Chromium and Firefox packages small and compatible.
- Credentials stay in the browser. Never copy cookies, tokens, HAR files, browser profiles, account exports, local run checkpoints or signing keys into Git or release archives.
- All requests are restricted to `https://www.fab.com` and the explicit protocol allowlist. Only a proven numeric effective zero price may reach the library-write operation. Do not add checkout/payment, CAPTCHA bypass, proxy rotation or quota evasion.
- Respect the complete server `Retry-After`, persist its deadline and never lose it on stop, browser restart or a new search. Revalidate account and price after waits. Treat an interrupted POST as uncertain until ownership is read again.
- Never announce completion with an incomplete scan or unresolved items. A user stop revokes new writes until an explicit resume.
- Tests use synthetic responses and isolated browser profiles. Do not connect test fixtures to a real Fab account or start a second collector on an account already being processed.
- Run `npm ci --ignore-scripts`, `npm test`, `npm run check`, `npm run build`, `npm run test:browser`, `npm run brain:check` and `npm run ai:check` as relevant. Browser fixtures require Playwright's Chromium and Firefox builds; record unavailable checks honestly.
- Keep README, privacy/security documentation, compatibility and release notes consistent with behavior. A GitHub ZIP is not a signed store installation. Never promise that signatures, checksums or scans eliminate all warnings or vulnerabilities.
- Release archives use an explicit reviewed file list. Update package and manifest versions together. Keep GitHub Actions pinned to verified commit SHAs, with minimum per-job permissions.
