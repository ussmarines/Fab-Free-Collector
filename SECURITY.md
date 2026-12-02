# Security policy

## Supported versions

Only the latest published release receives security fixes. Update to it before reporting a problem that may already be fixed.

## Report a vulnerability privately

Use **Security → Report a vulnerability** on the GitHub repository when private reporting is available. Describe the affected version, the security boundary crossed, and a minimal reproduction with synthetic or redacted data.

If private reporting is unavailable, open an issue asking the maintainer to enable private reporting, without publishing exploit details or sensitive information. Never post credentials, cookies, CSRF tokens, authorization headers, browser profiles, or unredacted HAR files.

## Boundaries

- Add requests require an eligible zero-price offer. Paid and ambiguous offers must be skipped.
- Fab is the only allowed runtime host: `https://www.fab.com/*`.
- Browser permissions are limited to `storage` and `alarms`, plus Fab host access.
- Private/incognito browsing is disabled; collection state belongs to a normal browser profile.
- The Fab session stays in the browser. The extension must not export authentication material, include it in diagnostic messages, or write it into logs or progress files.
- A rate limit pauses collection for at least 600 seconds and honors a longer `Retry-After`.
- Session expiry, account challenges, and licence prompts require normal interaction with Fab. The collector does not bypass them.
- Persisted or imported state is untrusted input. Validate identifiers, cursors, and configuration before requests.

## Source and release integrity

Release archives contain an explicit selection of extension files, not a copy of the maintainer's working folder. Browser profiles, progress databases, `.env` files, keys, private certificates, and local captures must never enter source history or release assets.

CI checks help detect mistakes; they do not prove the absence of vulnerabilities or secrets. GitHub scanning recognizes supported patterns, and local checks add another layer. If a credential is exposed, revoke it at its provider; deleting visible text alone does not invalidate it.

Use `SHA256SUMS` to detect changed archive bytes. GitHub artifact attestations establish build provenance. Neither is an operating-system code signature or a Mozilla add-on signature. See [release verification](docs/releases.md).
