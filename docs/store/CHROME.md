# Chrome Web Store submission — 0.3.0

Prepared on **2 December 2026**; the publishing, privacy and image documentation was rechecked on **9 December 2026** using the official sources linked below. Submission status below is publisher-reported; this worksheet is not independent proof of store approval or publication. Check the final 0.3.0 package and current dashboard before certifying any statement.

## Publication status

On **December 10, 2026**, the publisher confirmed that **Fab Free Collector is available on the Chrome Web Store**: [public listing](https://chromewebstore.google.com/detail/lpidpkgmpdfhjbiaogpfmgggimbjhlgg). Chrome item ID: `lpidpkgmpdfhjbiaogpfmgggimbjhlgg`. This follows the reported December 9 submission of version 0.2.1. On December 15, the public listing displayed Fab Free Collector and the **Add to Chrome** button. Keep this item ID for future updates. The procedure and English fields below remain reference material for review requests and future updates.

## Owner procedure

1. Register in the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole). Registration has a one-time **USD 5** fee; enable two-step verification. Complete the required Trader/Non-Trader declaration using your actual circumstances and any requested verification. Do not copy a legal identity or trader status from this guide. [Registration](https://developer.chrome.com/docs/webstore/register), [official fee confirmation](https://developer.chrome.com/blog/cws-role-expansion-developer-dashboard), [two-step verification](https://developer.chrome.com/docs/webstore/program-policies/two-step-verification), [trader declaration](https://developer.chrome.com/docs/webstore/program-policies/trader-disclosure).
2. Upload **`fab-free-collector-0.3.0-chromium.zip`**. Its `manifest.json` must be at the ZIP root. Do not upload the combined Chrome/Firefox archive or the Firefox package. Confirm that the uploaded manifest shows version 0.3.0, the intended name/summary and Chromium's service worker. [Package preparation](https://developer.chrome.com/docs/webstore/prepare).
3. Fill in Store listing, Privacy practices, Distribution and Test instructions using the fields below. Choose **English** for this copy. Suggested category: **Shopping**, reflecting the acquisition of resources on Fab. Match the label in the current dashboard; **Productivity** is an old category grouping, not a current specific category. [Listing fields](https://developer.chrome.com/docs/webstore/cws-dashboard-listing), [current categories](https://developer.chrome.com/docs/webstore/best-practices).
4. Supply a public privacy policy URL, project/support links and the required images. Verify that every URL works while signed out. Supply reviewer access privately if required; never place credentials in the public listing or repository.
5. Check the submitted package, screenshots, first-start disclosure and public privacy policy for consistency. Submit for review only after those checks. Use deferred publishing if you want to inspect the approved listing before releasing it. The owner performs submission and publication. [Publishing procedure](https://developer.chrome.com/docs/webstore/publish).

The name and short summary come from the uploaded manifest. Changing those fields requires editing the manifest, increasing its version and uploading a new ZIP; the dashboard cannot correct them independently. [Manifest preparation](https://developer.chrome.com/docs/webstore/prepare).

## Store listing — English copy

### Name

**Fab Free Collector**

18 characters; current official limit: 75. [Name field](https://developer.chrome.com/docs/extensions/reference/manifest/name).

### Short summary

Use the existing manifest description:

> Collect free Fab assets with local progress, resumable runs and respectful request limits.

90 characters; maximum 132. [Description requirement](https://developer.chrome.com/docs/webstore/prepare).

### Detailed description

Copy the following text into the detailed description field:

```text
Fab Free Collector helps you add eligible free individual assets to your existing Fab library using your normal signed-in browser session.

Choose Quixel, MetaHuman, Unreal Engine, UEFN or all free resources. Select product types or categories, then start collection. The dashboard keeps progress locally and lets you pause, stop or resume. Bounded automatic retries handle temporary problems and respect server-requested waits. Uncertain additions are checked against your library before another attempt.

The final or partial report shows added, already owned and unacquired items. Browse direct Fab links and explanations in pages of 50 items. CSV and JSON exports are optional.

Bundles and temporary 100%-discount promotions require Fab's normal website flow. These items are reported for manual action and are not counted as acquired. The extension does not automate checkout or download asset files.

Recovery runs in your browser and needs no AI service. An active run can use an inactive Fab work tab when needed. It cannot work while your browser is closed or asleep, and it cannot bypass sign-in, account checks or your pause/stop choice. Persistent problems can require manual intervention.

Progress stays in your browser. The extension processes Fab account, session, listing and library information to perform the requested collection. Authenticated requests go only to Fab; data is not sent to the project maintainer. There is no project server, telemetry, advertising or remote executable code.

Fab Free Collector is an independent community project, not affiliated with or endorsed by Epic Games, Fab or Quixel.

Optional support is available through the project's PayPal link. All features remain free.
```

Keep the description factual and free from keyword repetition, unearned awards or claims of guaranteed acquisition. This guide does not assert an unverified numeric limit for the long description; follow current dashboard validation. [Listing requirements](https://developer.chrome.com/docs/webstore/program-policies/listing-requirements).

### Public links

| Field | Value |
| --- | --- |
| Project website | `https://github.com/ussmarines/Fab-Free-Collector` |
| Support | `https://github.com/ussmarines/Fab-Free-Collector/issues` |
| Privacy policy | `https://github.com/ussmarines/Fab-Free-Collector/blob/main/PRIVACY.md` |
| Optional donation | `https://www.paypal.com/paypalme/ussmarinesdot` |

Only use the privacy URL after the final policy is present on the public main branch. Optional donations do not unlock functionality. A public PayPal navigation link is not a payment SDK in the extension and must not be described as one.

## Privacy practices — English copy

Chrome requires a narrow single purpose, minimum permissions, a remote-code declaration and accurate data-use certifications. [Privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy).

### Single purpose

```text
Help users add eligible, normally free individual assets from Fab to their existing Fab library, with local progress tracking and bounded recovery.
```

### Permission justifications

**storage**

```text
Stores the collection summary locally so the dashboard can display saved progress across background-worker restarts. Detailed collection records use IndexedDB. No collection state is synchronized to a project server.
```

The `storage` justification concerns the actual `storage.local` summary write. IndexedDB itself does not require this permission.

**alarms**

```text
Schedules local recovery and rate-limit wakeups for an active collection, honoring saved deadlines and explicit user pause or stop actions. Browser scheduling may delay a wakeup; the extension never shortens a server-requested wait.
```

**https://www.fab.com/***

```text
Runs bundled code only on https://www.fab.com to read signed-in account, listing, price and ownership information and submit verified zero-price library additions requested by the user. Authentication stays within the normal Fab browser session. No other website host permission is requested.
```

### Remote code

Select **No, I am not using remote code** after checking the final uploaded package.

```text
All executable JavaScript is included in the uploaded extension package. Fab responses are processed as data, not executed as code. The extension does not download executable scripts or use a remote code service.
```

Google distinguishes remotely executed JavaScript/WASM from data such as JSON. [Remote hosted code policy](https://developer.chrome.com/docs/extensions/develop/migrate/remote-hosted-code).

### Data types

Use the following conservative mapping for the audited Fab-only flow. Match the labels in the current dashboard. These selections disclose processing, not just transmission to a maintainer: Google explicitly requires disclosure of local handling too. [User Data FAQ, questions 2–4](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq).

| Dashboard category | Selection and exact scope |
| --- | --- |
| Personally identifiable information | **Select.** Reads the Fab account identifier; persists only its SHA-256 account guard locally, excluded from public reports. No name or email is requested. |
| Authentication information | **Select.** Fab session cookies accompany authenticated requests; the content script reads the Fab CSRF cookie for the Fab request header. No credentials are exported or sent to the maintainer. |
| Website content | **Select.** Fab titles, listings, prices, license offers, ownership and HTTP response data. |
| Web history | **Select conservatively.** Fab domain/listing URLs used for requests, work-tab selection and report links; no general browsing-history collection. |
| User activity | **Select conservatively.** Fab collection actions, results, counters and timestamps; no keystroke or mouse tracking. |
| Financial and payment information | **Do not select for this build.** No checkout, billing details or PayPal payment capture. Numeric public asset prices are listing data. |
| Health information, personal communications, location | **Do not select for this build.** No corresponding feature or data handling. Reassess if the code changes. |

The last two conservative selections reflect the concrete website interactions in this extension, not a Google ruling on this particular package. Verify the final flow and dashboard wording before submission. Never select “no user data” solely because the extension has no telemetry or backend.

### Data-use certifications

For the final audited build, certify the dashboard statements only while all of these remain true:

- User data is not sold or transferred to third parties outside the policy's permitted uses. Necessary authenticated collection requests go to Fab, the service explicitly selected by the user.
- Data is used only for the stated collection purpose: account binding, eligibility/ownership checks, library additions, recovery and local reports. No advertising or unrelated profiling is performed.
- Data is not used to determine creditworthiness or for lending purposes.

Use the exact certifications shown by the dashboard. The public policy must explain the data handled, Fab as recipient, local retention/deletion, optional exports and the Limited Use commitment. Review the first-start notice and linked bundled policy before certifying this section. [Privacy certifications](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy), [User Data and Limited Use policies](https://developer.chrome.com/docs/webstore/program-policies/policies).

Suggested Limited Use statement for the public policy:

> Fab Free Collector complies with the Chrome Web Store User Data Policy, including its Limited Use requirements. User data is used only to provide the collection features described in this policy.

## Images and branding

| Asset | Submission requirement |
| --- | --- |
| Store icon | PNG, 128 × 128; also included in the package |
| Screenshots | At least one, up to five; 1280 × 800 preferred or 640 × 400 |
| Small promotional tile | Optional; PNG/JPEG, 440 × 280 |
| Marquee promotional tile | Optional; PNG/JPEG, 1400 × 560 |

Prepared optional artwork: [small promotional image, 440 × 280](assets/promo-small-440x280.jpg) and [marquee, 1400 × 560](assets/promo-marquee-1400x560.jpg). Both are dark, English-branded JPEG RGB images without alpha. These conceptual promotional illustrations do not replace the real dashboard screenshots.

Use real English dashboard screenshots with synthetic fixture data and no account identifiers, session material or private exports. Include the start/privacy notice and report/recovery views if available. Capture at an accepted size rather than stretching an arbitrary screenshot; use full-bleed images without added padding. Do not claim fixture data came from a live Fab acquisition. [Official listing assets](https://developer.chrome.com/docs/webstore/cws-dashboard-listing), [image guidance](https://developer.chrome.com/docs/webstore/images).

Use the project's own icon. Do not imply that the extension is an official Fab, Quixel, Epic Games or Google product. The independence sentence does not grant trademark/logo rights. Preserve project/license credits without adding endorsement claims. [Impersonation and intellectual property](https://developer.chrome.com/docs/webstore/program-policies/impersonation-and-intellectual-property).

## Reviewer access and test instructions

The public copy below contains no credentials. If Google requires account access to review the signed-in flow, the owner must arrange an authorized **dedicated Fab test account** and provide access details only through the dashboard's private reviewer fields or the official support channel requested by Google. Do not put credentials in this file, a ZIP, an issue, a screenshot or a public release. Do not provide the owner's production account or export session cookies/tokens.

A review account must be usable by the reviewer with the normal Fab sign-in flow and any required verification. Do not promise shared access is available until the owner has arranged it, and do not bypass authentication or account requirements. If access cannot be supplied, explain the restriction honestly to the reviewer. Chrome test instructions do not replace Mozilla's separate reviewer-access requirements.

Copy these steps into the private Test instructions field, adapting only the dedicated-account access instructions there:

```text
1. Install the submitted Chrome extension package. Use a regular browser window; private/incognito use is not supported by this submission.
2. Visit https://www.fab.com and sign in using the dedicated review account supplied privately. Do not use a production account. The extension does not ask you to type a password or paste a session token; it uses the signed-in Fab session, including Fab cookies and the CSRF request header.
3. Open Fab Free Collector from the extension action. Read the data-handling notice and linked privacy policy before starting.
4. Choose a catalogue and optional product categories. Start begins the catalog scan and then eligible library additions without a second acquisition-confirmation step. This changes the test account's library. If any real library changes are unsuitable for your review, inspect the initial dashboard and contact the publisher through the review channel before starting.
5. Observe scan progress, then collection progress. Only verified numeric zero-price, normally free individual offers can be added. Bundles and temporary 100%-discount offers are reported for manual Fab action; checkout and legal agreements are not automated.
6. Pause and confirm that new collection writes stop. Resume explicitly. Stop also requires an explicit user resume; neither action is automatically undone.
7. Inspect the partial/final report: added, already owned and unacquired counts, reasons and direct Fab links. Unacquired results are paginated in groups of 50. CSV/JSON exports are optional and exclude the private account guard and session tokens.
8. For an active run, temporary failures trigger bounded local retries. Server waits are honored, with a ten-minute minimum for rate-limit recovery. Browser scheduling can wake later. Persistent errors can block the run and require manual intervention; unresolved items are never presented as successful completion.
9. The extension can open an inactive Fab work tab when no usable content-script connection is available. It does not reload or navigate an existing user page. Closing/sleeping the browser stops work until the browser and a usable Fab session are available again. Pause/stop must not open work tabs or resume collection automatically.
10. Do not attempt to induce rate limits against a real Fab account. Synthetic browser checks and local validation evidence are described in the repository's docs/VALIDATION.md; they do not substitute for store review.
```

The reviewer section intentionally distinguishes ordinary use from account-mutating review steps. Private instructions must remain consistent with the final package and actual access arrangements. [Publishing and test instructions](https://developer.chrome.com/docs/webstore/publish).

## Before the owner submits

- Confirm 0.3.0 package/version alignment, reviewed file list and final checksums; upload the Chromium-only ZIP.
- Confirm that the final build disables incognito use, shows the pre-start disclosure and links the bundled/public privacy policy. These are preparation checks, not claims that this worksheet tested them.
- Check the final package for remote executable code and undeclared data handling; keep manifest, listing, privacy policy and dashboard selections aligned.
- Supply correctly sized real screenshots, a working public privacy URL and usable private reviewer access if requested.
- Complete registration, two-step verification and the truthful trader declaration yourself; review any contact details that will become public.
- Recheck official requirements if the submission happens after the date above. Local tests, lint, checksums and provenance do not prove store approval or absence of all vulnerabilities.
