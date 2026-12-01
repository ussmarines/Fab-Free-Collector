# Compatibility

Version 0.1.2 targets current desktop Chromium browsers and Firefox. Packaging and automated checks do not replace browser testing on each physical operating system.

| Environment | Distribution | Validation boundary |
| --- | --- | --- |
| Chrome / Chromium on Windows, Linux, macOS | Combined ZIP: load `chromium/` in developer mode | Exercise in the actual browser before treating it as verified. |
| Edge / Brave on Windows, Linux, macOS | Same `chromium/` folder | Browser policies and behavior can differ. |
| Firefox desktop 140+ on Windows, Linux, macOS | Combined ZIP: temporarily load `firefox/manifest.json` | Permanent standard-Firefox installation requires Mozilla signing. |
| Safari | No release package | Not supported by this release. |
| Mobile browsers | No validated installation path | Not claimed as supported. |

CI runs Node tests and static checks on Ubuntu, Windows, and macOS, plus browser fixture checks on Ubuntu. Fixtures exercise Chromium/Firefox with synthetic responses. They do not sign in to a real Fab account or certify live collection on those systems.

The combined `fab-free-collector-0.1.2.zip` is a single download containing two browser builds and an installation guide. It does not turn them into one universal manifest or automatic installer. Browser-only ZIPs remain available; their extracted root is already the extension folder. See [installation](INSTALL.md).

## Chromium installation limits

Developer mode can load an extracted extension locally. Normal public Chrome distribution requires Chrome Web Store; Windows/macOS self-hosted installation is limited to enterprise policy scenarios. A ZIP on GitHub is not a store listing. [Chrome documentation](https://developer.chrome.com/docs/extensions/how-to/distribute).

## Firefox installation limits

The minimum desktop version is Firefox 140 so the browser can display the declared `websiteContent` and `websiteActivity` data-transmission categories. Android metadata requires 142, but mobile installation and collection are not claimed as supported or validated.

Temporary `about:debugging` installation ends when Firefox closes. Mozilla signatures are required for normal persistent installation in release/beta Firefox, including a self-distributed XPI. Do not disable browser signature protections as an installation procedure. [Mozilla documentation](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/).

## Account and service requirements

Fab bundles use a separate site acquisition flow. Version 0.1.2 skips known bundles with `BUNDLE_REQUIRES_SITE_FLOW`, even if priced at zero, and continues eligible free individual products. Complete bundle acquisition manually on Fab. Skipped products are not confirmed acquisitions, and this release does not provide automated bundle checkout.

Normally paid products temporarily discounted by 100% also require Fab's site flow. They are skipped with `PROMOTION_REQUIRES_SITE_FLOW`, on the initial offer inspection or refresh before acquisition. Use their Fab links in the CSV/JSON report and follow the site's normal steps manually. Normally zero-priced eligible individual assets remain automatic; queue completion does not mean skipped promotions were acquired.

Use your own signed-in Fab account and keep a Fab tab available. Session expiry, licence prompts, account checks, catalogue changes, and rate limits can interrupt collection. Browser storage eviction or removing the extension can remove saved progress.
