# Compatibility

Version 0.1.0 targets current desktop Chromium browsers and Firefox. Packaging and automated checks do not replace browser testing on each physical operating system.

| Environment | Distribution | Validation boundary |
| --- | --- | --- |
| Chrome / Chromium on Windows, Linux, macOS | Chromium ZIP, extracted and loaded in developer mode | Exercise in the actual browser before treating it as verified. |
| Edge / Brave on Windows, Linux, macOS | Chromium development archive | Browser policies and behavior can differ. |
| Firefox desktop 140+ on Windows, Linux, macOS | Firefox ZIP for temporary loading | Permanent standard-Firefox installation requires Mozilla signing. |
| Safari | No release package | Not supported by this release. |
| Mobile browsers | No validated installation path | Not claimed as supported. |

CI runs Node tests and static checks on Ubuntu, Windows, and macOS, plus browser fixture checks on Ubuntu. Fixtures exercise Chromium/Firefox with synthetic responses. They do not sign in to a real Fab account or certify live collection on those systems.

## Chromium installation limits

Developer mode can load an extracted extension locally. Normal public Chrome distribution requires Chrome Web Store; Windows/macOS self-hosted installation is limited to enterprise policy scenarios. A ZIP on GitHub is not a store listing. [Chrome documentation](https://developer.chrome.com/docs/extensions/how-to/distribute).

## Firefox installation limits

The minimum desktop version is Firefox 140 so the browser can display the declared `websiteContent` and `websiteActivity` data-transmission categories. Android metadata requires 142, but mobile installation and collection are not claimed as supported or validated.

Temporary `about:debugging` installation ends when Firefox closes. Mozilla signatures are required for normal persistent installation in release/beta Firefox, including a self-distributed XPI. Do not disable browser signature protections as an installation procedure. [Mozilla documentation](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/).

## Account and service requirements

Use your own signed-in Fab account and keep a Fab tab available. Session expiry, licence prompts, account checks, catalogue changes, and rate limits can interrupt collection. Browser storage eviction or removing the extension can remove saved progress.
