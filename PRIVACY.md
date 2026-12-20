# Privacy policy

Effective December 2, 2026, for Fab Free Collector 0.2.1 and later until this policy is updated.

Fab Free Collector runs in your browser and contacts Fab to find resources, check ownership and add eligible free resources to your library. The project has no backend, telemetry, analytics, advertising service or AI provider. The maintainer receives no account data, collection progress or authentication values from the extension. Data is not sold or used for advertising.

## Data handled

| Data | Purpose and location |
| --- | --- |
| Fab user ID | Received during the account check, hashed locally with SHA-256 and retained only as a local account guard to prevent an unnoticed account switch. The hash is pseudonymous, not a claim of anonymity. |
| Product IDs, titles, seller information, available offers and ownership responses | Select and verify resources; product and ownership metadata is saved in browser-local IndexedDB. |
| Scan cursors, queue entries, result reasons, counters and timestamps | Resume work, respect waiting periods and display the recap; saved locally. |
| Scope, selected product types and categories, interface language and status summary | Keep preferences and display progress; browser-local storage. |
| Existing Fab session and request-verification information | Authenticate requests directly to Fab; never saved in collection progress or exported. |

Sign in on Fab's own pages. The extension does not request or read your Epic password. The browser attaches existing Fab session cookies to authenticated requests to Fab. For a library-add request, the content script accesses document.cookie to extract fab_csrftoken and sends it directly to Fab in the x-csrftoken header. The token is not returned to the background controller, saved in progress or exported. Other cookie values are not parsed, saved or exported by the extension.

Account, catalogue and library API requests are restricted to https://www.fab.com. Fab receives authenticated requests, selected resource or offer IDs and normal browser request metadata. Fab and Epic apply their own privacy policies to these interactions. The extension does not access unrelated browsing history or other websites. Private/incognito browsing is disabled.

## Controls and permissions

Collection starts when you select **Start**. **Resume** is explicit. While a run remains active, bounded recovery can continue without an AI service or further supervision. **Pause** and **Stop** prevent automatic continuation until you explicitly resume. An already dispatched request may finish; an uncertain result must be checked before another addition.

- **storage**: store a small local progress summary and state.
- **alarms**: schedule later continuation, including server-requested waits.
- Host access to **https://www.fab.com/**: communicate through your signed-in Fab page session.

The extension does not request cookies, debugger, broad tabs or all-sites permissions. Its API protocol is narrower than its single-host permission.

Firefox desktop 140 or later displays the required websiteContent, websiteActivity and authenticationInfo categories at installation. These describe the authenticated Fab request flow and library actions, not telemetry sent to the maintainer. The authentication category is a conservative classification of session/request-verification use; it does not mean passwords are read. Declining required data permissions prevents installation. Mobile operation is not claimed as validated.

Fab Free Collector complies with the Chrome Web Store User Data Policy, including its Limited Use requirements. User data is used only to provide the collection features described in this policy.

## Retention and deletion

Progress stays in the current browser profile until extension data is cleared or removed. A new search replaces an existing report only after the same account has been verified. The account guard remains until extension data is cleared. If a critical IndexedDB write fails, extension-local storage can retain a recovery marker containing only the run state, wait deadline and request interval. The extension removes it after successful persistence. Uninstalling the extension or removing its browser profile can remove saved state. Clearing local progress does not remove resources already acquired in your Fab account.

CSV and JSON exports are created only when you choose to export. The browser saves them to a location you control. Reports contain collection results and resource links, not session cookies, CSRF values or the account guard. Product selections and activity can be personal: keep reports private. Uninstalling the extension does not delete exported files; remove those copies yourself when no longer needed.

## Distribution and donations

Downloading or installing through GitHub or a browser store contacts that distribution service and is governed by its policies. These interactions are separate from the extension's collection requests.

The optional **Support the project** link in the dashboard and documentation opens PayPal only when clicked. No PayPal script, tracking iframe or payment page is embedded. PayPal handles any donation under its own policies. The extension does not process payments, and no feature requires a donation.

## Contact

For privacy questions, use the project's [support page](https://github.com/ussmarines/Fab-Free-Collector/issues). Do not post personal account information publicly. Report sensitive vulnerabilities through [private security reporting](https://github.com/ussmarines/Fab-Free-Collector/security/advisories/new); see [SECURITY.md](SECURITY.md). Never attach cookies, authentication headers, CSRF values, HAR files, account pages or browser-profile folders to public requests.

Fab Free Collector is independent and is not affiliated with Fab, Epic Games or Quixel.
