# Firefox AMO submission — Fab Free Collector 0.3.0

Prepared December 2, 2026. This is a submission draft and evidence record. Submission status is recorded below from the publisher’s report. This document does not establish a Mozilla signature, approval or full live Fab acceptance test.

## Submission status

The publisher reported submission of **0.2.1 on December 2, 2026**. Planned public listing: [Fab Free Collector](https://addons.mozilla.org/fr/firefox/addon/fab-free-collector/). A public page request returned a client challenge, so this check did not confirm availability, signing or approval. Keep the existing addon ID and update this listing for later versions. The checklist below is retained as submission/review guidance.

## Official requirements and project decisions

The following sources were checked before preparing the copy below.

| Topic | Verified requirement or evidence | Project action |
| --- | --- | --- |
| Account and distribution | [Submitting an add-on](https://extensionworkshop.com/documentation/publish/submitting-an-add-on/) describes Mozilla account registration, Developer Hub, **On this site** for an AMO listing, ZIP/XPI upload and validation. | The publisher signs in and accepts the current distribution agreement. Upload the Firefox archive, with `manifest.json` at its root, rather than the combined Chromium/Firefox archive. |
| Signing and review | [Signing and distribution](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/) requires Mozilla signing for normal Firefox release/beta installation. Validation and signing do not prevent later review or rejection. | Do not describe the GitHub ZIP or a successful local lint as a signed or approved addon. |
| Data declaration | [Built-in data consent](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/) is mandatory for new submissions since November 3, 2025. Firefox desktop 140 supports this consent experience. | Keep the minimum at 140 and declare the actual Fab data flow. No additional in-extension consent checkbox is introduced. |
| Consent scope | [Add-on Policies §6.2](https://extensionworkshop.com/documentation/publish/add-on-policies/#user-consent-and-control) requires accurate manifest declarations when using built-in consent. Background transmission and cookies do not satisfy the single-use implicit-consent conditions. | The installation consent and visible Fab-only disclosure explain the flow; Start/Resume are explicit functional actions. Do not claim that necessary or first-party requests are automatically exempt. |
| Testing access | [Submission Guidelines](https://extensionworkshop.com/documentation/publish/add-on-policies/#submission-guidelines) require testing information and testing credentials when an account is needed. | The publisher must supply a dedicated Fab review account privately through AMO. No credentials, session cookies or example passwords belong in this repository or public listing. |
| Source package | [Source code submission](https://extensionworkshop.com/documentation/publish/source-code-submission/) covers minifiers, bundlers and custom preprocessing/generation, with reproducible instructions. | Runtime JavaScript is plain and readable. Packaging still transforms the manifest and generates PNG icons, so provide matching source and build instructions rather than claiming that there is no build step. |
| Private browsing | [Privacy protocols](https://extensionworkshop.com/documentation/publish/add-on-policies/#additional-privacy-protocols) prohibit retaining private-session data. [MDN incognito](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/incognito) documents `not_allowed`. | This release does not support private browsing. |
| Optional donations | [Make money from browser extensions](https://extensionworkshop.com/documentation/publish/make-money-from-browser-extensions/) permits donation links, including PayPal, in the addon and AMO Contributions URL. | Donations are optional and unlock no feature. No embedded payment flow or payment-required claim. |

### Data categories: classification and limits of the evidence

`websiteContent` is directly supported by Mozilla’s taxonomy: it includes cookies, page headers and request/response information. `websiteActivity` describes the actions sent to Fab to add library resources. The extension sends these requests only to Fab; having no maintainer telemetry does not make the declaration `none` accurate.

`authenticationInfo` is included conservatively because the request flow uses Fab session authentication and extracts a CSRF verification value for authenticated writes. Mozilla’s published examples do not expressly settle the boundary between existing browser-attached session cookies, anti-CSRF values and this category. This is a prudent project classification, not a claim that Mozilla explicitly mandates this category for every cookie-bearing request. It does not mean that the extension reads an Epic password or sends credentials to the maintainer.

The Fab user ID is received for an account check and hashed locally. Its SHA-256 guard is persisted locally and is not transmitted to the maintainer. No separate telemetry, general browsing-history collection or AI processing is implemented.

### Listing fields and media

The [current Mozilla AMO server model](https://github.com/mozilla/addons-server/blob/master/src/olympia/addons/models.py) defines these limits: name 50 characters, summary 250, description 15,000 and developer comments 3,000. The summary does not accept URLs. The live form remains authoritative if these limits change.

[Create an appealing listing](https://extensionworkshop.com/documentation/develop/create-an-appealing-listing/) recommends concise copy, PNG/JPEG listing icons at 32×32 and 64×64, and screenshots at 1280×800 or a 1.6:1 ratio. These screenshot dimensions are recommendations, not the Chrome Web Store’s mandatory format rules. The consulted AMO submission documentation does not make an uploaded screenshot a blocking requirement. Use genuine addon renders with accurate captions; label any synthetic test state and avoid implying real acquisitions from it.

Select at most two available Firefox categories. **Other** alone is appropriate if no category fits; it cannot be combined with a second category. Choose **MIT** to match the shipped license. Supply a working public support contact and privacy policy in the listing. English is the default interface language, with a saved French option.

No Mozilla source consulted established an AMO-specific DSA trader-status form. Do not copy a Chrome Web Store or Apple requirement into this guide as an established AMO step. If the live portal requests a trader declaration, the publisher must assess and declare their own status; free distribution or optional donations alone do not establish it.

## Official release status

For version 0.3.0, use the Firefox ZIP and the matching source linked in the [submission kit](README.md). Leave **This add-on is experimental** unchecked. Mozilla review and signing are separate from the GitHub release.

## English listing draft

### Name

Fab Free Collector

### Summary

Collect eligible free Fab assets with local progress, automatic recovery and a clear recap of resources that still need your attention.

### Description

Fab Free Collector helps you add eligible free resources to your Fab library using your existing Fab session.

- Start with Quixel, or search all free resources with Quixel first.
- Keep collection progress in your browser and pause, stop or resume explicitly.
- Recover from eligible temporary failures and respect Fab’s waiting periods.
- Count additions only after ownership is confirmed.
- Review resources that were not added, with reasons and direct Fab links.
- Export a CSV or JSON report when you choose.

Only a verified zero-price offer can be considered for automatic addition. Bundles and temporarily free promotions that require Fab’s own site flow are left for you to complete on Fab. Skipped or unresolved resources are not counted as acquired.

The extension contacts Fab for account, catalogue and library requests. Your browser supplies its existing session cookies; Fab’s CSRF verification token is extracted locally for library-add requests and sent only to Fab. Progress and the hashed account guard remain local. The maintainer receives no account data or collection progress. There is no telemetry, advertising service or AI provider.

Use the English interface or switch to French. Private browsing is not supported. Donations are optional. This independent project is not affiliated with Fab, Epic Games or Quixel.

## Reviewer notes and private account access

Do not submit until the publisher has arranged dedicated Fab test credentials privately. Reviewers’ ability to create or use their own account is not a guaranteed substitute for the policy requirement. Do not include an actual username, password, cookie, token or authenticated profile in a public source ZIP, issue or screenshot.

Suggested reviewer notes, with account access supplied separately through the private AMO form:

> This addon requires a Fab account for its authenticated library workflow. The publisher must provide dedicated test credentials privately before submission; no credentials are included in the addon or source archive. Sign in on Fab’s own page. The addon never asks for the Epic password.
>
> Open the addon dashboard and review the Fab-only data disclosure and bundled Privacy policy. Choose Quixel, MetaHuman, Unreal Engine, UEFN or all free resources, optionally select product types and categories, then start collection. The addon checks the account, counts and verifies the catalogue, reads ownership and considers only proven zero-price offers. Ordinary eligible assets use Fab’s library-add endpoint. Bundles and temporary free promotions requiring the site flow are skipped with a reason and a direct link in the recap. No checkout or payment automation is implemented.
>
> Pause and Stop require an explicit Resume before continuation. Server waits are persisted. Eligible temporary failures have bounded retries, while authentication, account changes and invalid response schemas require attention. Only confirmed ownership increments additions. The recap pages through nonacquired resources, and CSV/JSON export is user initiated.
>
> Data categories declare the Fab request flow, not maintainer analytics. The content script extracts `fab_csrftoken` from `document.cookie` and sends it directly to Fab as `x-csrftoken`. The browser attaches existing Fab session cookies. The Fab UID is hashed locally as an account guard. `authenticationInfo` is a conservative classification for this authenticated flow; the published taxonomy does not explicitly mandate it for every existing session cookie. No Epic password is read, and no credentials, account guard or progress are transmitted to a project server.
>
> Source is native JavaScript with no production dependency or JavaScript bundler. The packaging script normalizes line endings, creates browser-specific manifests and generates PNG icons. Matching source and build instructions are supplied so these outputs can be reproduced.

The local preparation environment is Windows, Node.js 26.8.1 and npm 11.19.0. Record the matching release commit in the private source-submission notes. Reproduce the package with:

```text
npm ci --ignore-scripts
npm run build
```

The Firefox package is generated under `dist/firefox`. No Playwright browser download is needed just to build it. Include the source manifest, extension files, packaging tools, license, required packaging documentation and package/lock files. Exclude credentials, local checkpoints, `.local`, browser profiles, exported user reports and `node_modules`.

## Remaining owner actions before submission

1. Register or sign in to the Mozilla developer account, set its display name and accept the current agreement.
2. Provide dedicated reviewer access privately and a working support contact.
3. Local 0.2.1 validation now includes a real temporary Firefox 161 installation, dashboard/runtime/background messages, IndexedDB, one synthetic acquisition and two site-flow exclusions with safe export. The tab/content transport is mocked, so this does not prove a live Fab transaction, installation consent in every Firefox version, signing or AMO acceptance. Review those remaining behaviors in your dedicated test account; do not claim that isolated fixture results are live acquisitions.
4. Upload the exact Firefox archive and matching source/build instructions. Fill the listing, MIT license, categories and privacy policy. Keep Android distribution disabled unless it is separately validated.
5. Inspect the live validation results and address reviewer requests. Local lint, signing and publication are distinct outcomes; none is claimed by this document.

## Ready-to-upload files and screenshots

Use the [submission kit](README.md) for direct release/source links, store-sized images and sample-data captions. Matching source: https://github.com/ussmarines/Fab-Free-Collector/archive/refs/tags/v0.3.0.zip (available after the release tag is published). Upload this source archive only in the source field, never as the addon package. Its top-level project folder contains the build instructions and lockfile.
