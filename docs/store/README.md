# Store submission kit — 0.2.1

Prepared December 2, 2026. These files guide the owner through submission and updates. Publisher-reported submission and publication statuses are recorded below; local technical checks do not establish store approval, signing or legal certification.

Version **0.2.1 is an official release**. Leave Firefox's **This add-on is experimental** option unchecked. Store review and signing remain separate.

## Firefox submission status

On **December 2, 2026**, the publisher reported that version **0.2.1 was submitted to Mozilla**. Planned listing: [Fab Free Collector on Firefox Add-ons](https://addons.mozilla.org/fr/firefox/addon/fab-free-collector/). Public availability, signing and approval have not been independently confirmed. The public page check returned a client challenge, which does not establish a publication status.

Keep this listing URL for future updates. The current developer-loading instructions remain available until store installation is verified.

## Chrome publication status

On **December 10, 2026**, the publisher confirmed that **Fab Free Collector is available on the Chrome Web Store**: [install Fab Free Collector](https://chromewebstore.google.com/detail/lpidpkgmpdfhjbiaogpfmgggimbjhlgg). Chrome item ID: `lpidpkgmpdfhjbiaogpfmgggimbjhlgg`. This follows the reported December 9 submission of version 0.2.1. The listing could not be independently retrieved during this documentation update; the served version and store installation were not tested. Reuse this item for Chrome updates.

## Upload the right files

| Destination | Upload | Procedure and English fields |
| --- | --- | --- |
| [Firefox Developer Hub](https://addons.mozilla.org/developers/addon/submit/distribution) | [fab-free-collector-0.2.1-firefox.zip](https://github.com/ussmarines/Fab-Free-Collector/releases/download/v0.2.1/fab-free-collector-0.2.1-firefox.zip) | [Firefox worksheet](FIREFOX.md) |
| [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) | [fab-free-collector-0.2.1-chromium.zip](https://github.com/ussmarines/Fab-Free-Collector/releases/download/v0.2.1/fab-free-collector-0.2.1-chromium.zip) | [Chrome worksheet](CHROME.md) |
| Mozilla source attachment, if requested | [Matching v0.2.1 source ZIP](https://github.com/ussmarines/Fab-Free-Collector/archive/refs/tags/v0.2.1.zip) | Extract its project folder; run npm ci --ignore-scripts and npm run build with Node 24+. |

Release links become available after the matching GitHub release finishes. **Never upload the combined download or the source ZIP as the addon package.** Both store packages have manifest.json at their root. Neither GitHub package is a Mozilla-signed XPI or a Chrome Web Store installation.

## Shared fields

| Field | Value |
| --- | --- |
| Name | Fab Free Collector |
| Default listing language | English |
| License | MIT |
| Homepage | https://github.com/ussmarines/Fab-Free-Collector |
| Support | https://github.com/ussmarines/Fab-Free-Collector/issues |
| Privacy policy | https://github.com/ussmarines/Fab-Free-Collector/blob/main/PRIVACY.md |
| Optional contributions | https://www.paypal.com/paypalme/ussmarinesdot |

Use the public privacy URL only after the current policy is on main. Copy the full listing description, exact permission justifications, privacy choices and private reviewer instructions from the appropriate worksheet. Do not select “no user data”: local account/session/website processing also needs disclosure. Neither maintainer telemetry nor remote executable code is present.

## Images

Use [the 128 × 128 icon](assets/icon128.png) and the genuine English screenshots below. Each screenshot is JPEG, 1280 × 800, dark mode. They show the actual Chromium extension with **synthetic sample data**, not the owner's Fab account. The same shared dashboard is used in Firefox; these images do not constitute a Firefox installation test.

| Image | English store caption |
| --- | --- |
| [Overview](assets/chrome-01-overview.jpg) | Sample data: the dashboard and Fab-only data-handling notice before collection. |
| [Recap](assets/chrome-02-recap.jpg) | Sample data: one free asset added; a bundle and a temporary free promotion need manual action on Fab. |
| [Waiting](assets/chrome-03-rate-limit.jpg) | Sample data: automatic recovery after a rate limit, respecting a minimum ten-minute wait. |

[Capture procedure and evidence](assets/README.md). Google requires at least one screenshot; Mozilla recommends clear screenshots. Optional Chrome promotional artwork is also provided: [small tile, 440 × 280](assets/promo-small-440x280.jpg) and [marquee, 1400 × 560](assets/promo-marquee-1400x560.jpg), both JPEG RGB without alpha. These brand illustrations are separate from the real dashboard screenshots. Do not stretch screenshots or replace them with a mockup. [Google image rules](https://developer.chrome.com/docs/webstore/images), [Mozilla listing guidance](https://extensionworkshop.com/documentation/develop/create-an-appealing-listing/).

## Owner procedure

1. Download the matching release packages and source. Inspect the release checksums and [validation record](../VALIDATION.md).
2. Open the appropriate developer portal. Complete registration, account security and the agreements yourself. Google requires a one-time registration fee and two-step verification. Declare the actual trader/non-trader status requested by Google; this kit does not determine your legal status.
3. For an existing listing, open its developer-dashboard entry; reuse Chrome item `lpidpkgmpdfhjbiaogpfmgggimbjhlgg` for updates. For a first submission only, create a listed addon: **On this site** in Mozilla's distribution choice, or **New item** in Chrome. Upload only its browser-specific ZIP.
4. Copy the English fields from the worksheet. Add the public privacy URL, support URL and images. Choose desktop distribution; mobile operation is not validated.
5. Supply a usable dedicated Fab review account through the portal's **private reviewer fields**. Arrange access under the service's rules. Never publish your own account, password, cookies, tokens or browser profile. Mozilla explicitly requires testing credentials for account-dependent functionality. If access cannot be supplied, resolve that with the review team before certifying a complete submission. [Mozilla submission policy](https://extensionworkshop.com/documentation/publish/add-on-policies/#submission-guidelines).
6. Read the actual privacy certifications and current validation messages before submitting. Necessary Fab-only requests still process user data. Start/Resume follow a visible disclosure; Pause/Stop preserve user control.
7. Submit for review when the owner-only fields are complete. Record each resulting public store URL after approval. Keep the existing Firefox addon ID and Chrome item ID for updates.

## What the checks establish

The 0.2.1 local checks include 91 Node tests, source/permission/secret-pattern checks, reproducible allowlisted packages, Chromium/Firefox browser fixtures and Mozilla lint with zero findings. A native temporary Firefox 161 addon also passed dashboard/runtime/background/IndexedDB acquisition/report tests using a mocked tab transport. These fixtures neither sign in to a real Fab account nor qualify a signed store installation. Dependencies have no pending npm updates and npm audit reports no known vulnerabilities in the locked tree as checked on December 2, 2026.

Store review remains a separate decision. This preparation does not establish that Fab authorizes automated collection: respect Fab's current terms and service responses. The code does not bypass login, CAPTCHA, checkout, legal agreements or server waits. See [Fab legal information](https://www.fab.com/legal).
