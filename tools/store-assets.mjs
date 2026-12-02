import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';

// Reproduce with: node tools/store-assets.mjs
// Requires an already reviewed dist/chromium build and Playwright's Chromium.
// This script never builds, contacts real Fab, changes dashboard markup or uses
// an existing browser profile. Only synthetic route fixtures drive the extension.
const root = resolve(import.meta.dirname, '..');
const extensionPath = join(root, 'dist/chromium');
const output = join(root, 'docs/store/assets');
const viewport = { width: 1280, height: 800 };
const manifest = JSON.parse(await readFile(join(extensionPath, 'manifest.json'), 'utf8'));
assert.equal(manifest.version, '0.2.1', 'Capture the reviewed 0.2.1 build; this script does not build it');
const uid = 'c6f6bf49-5311-4cbf-a2e4-db3f63b1256e';
const bundleUid = 'c6f6bf49-5311-4cbf-a2e4-db3f63b1256f';
const promotionUid = 'c6f6bf49-5311-4cbf-a2e4-db3f63b12570';
const seller = '45ea3429-f62c-4f17-aa15-5bb9dfcd0079';
const offerId = 'e6efacc62f0944aabbaaee03df960d78';
const fixtureHtml = '<!doctype html><meta charset="utf-8"><title>Sample data — isolated Fab fixture</title><p>Synthetic responses only. No real Fab account or network.</p>';
const json = value => ({ status: 200, contentType: 'application/json', body: JSON.stringify(value) });
const evidence = { version: manifest.version, capturedAt: new Date().toISOString(), browser: '', syntheticData: true,
  realFabRequests: 0, viewport, format: 'jpeg', quality: 93, captures: [], scenarios: [] };

function jpegDimensions(bytes) {
  assert.equal(bytes.readUInt16BE(0), 0xffd8);
  let offset = 2;
  while (offset < bytes.length) {
    assert.equal(bytes[offset++], 0xff);
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    assert.notEqual(marker, 0xda, 'JPEG must include size before scan data');
    const size = bytes.readUInt16BE(offset);
    if ([0xc0, 0xc1, 0xc2].includes(marker)) return { width: bytes.readUInt16BE(offset + 5), height: bytes.readUInt16BE(offset + 3) };
    offset += size;
  }
  throw Error('JPEG size marker missing');
}

async function capture(page, name, caption) {
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  assert.equal(await page.locator('#preview').isVisible(), false, 'Use the real extension, not standalone preview');
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), 'dark');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  const path = join(output, name);
  const bytes = await page.screenshot({ path, type: 'jpeg', quality: 93, fullPage: false, scale: 'css' });
  const dimensions = jpegDimensions(bytes);
  assert.deepEqual(dimensions, viewport);
  evidence.captures.push({ file: name, ...dimensions, bytes: bytes.length, caption });
}

async function scenario(rateLimited) {
  const tempBase = resolve(tmpdir());
  const profile = await mkdtemp(join(tempBase, 'ffc-store-assets-'));
  let context;
  let owned = false, writes = 0, catalogChecks = 0, rateResponses = 0;
  const unexpected = [], pageErrors = [];
  try {
    context = await chromium.launchPersistentContext(profile, {
      channel: 'chromium', headless: true, locale: 'en-US', timezoneId: 'UTC', colorScheme: 'dark',
      viewport, deviceScaleFactor: 1,
      args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`]
    });
    evidence.browser = context.browser().version();
    await context.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if (url.protocol === 'chrome-extension:') return route.continue();
      if (url.origin !== 'https://www.fab.com') return route.abort();
      if (!url.pathname.startsWith('/i/')) return route.fulfill({ status: 200, contentType: 'text/html', body: fixtureHtml });
      if (url.pathname === '/i/users/me') return route.fulfill(json({ uid: 'synthetic-store-review-account', isAnonymous: false }));
      if (url.pathname === '/i/listings/search') {
        if (url.searchParams.get('count') === '0') {
          catalogChecks++;
          return route.fulfill(json({ aggregations: { listingType: { othersCount: 0, buckets: { '3d-model': { docCount: 2 }, bundle: { docCount: 1 } } } }, results: [], cursors: { next: null } }));
        }
        return route.fulfill(json({ results: [
          { uid, title: 'Sample free individual asset', listingType: '3d-model', user: { uid: seller }, startingPrice: { price: 0 } },
          { uid: bundleUid, title: 'Sample free bundle', listingType: 'bundle', user: { uid: seller }, startingPrice: { price: 0 } },
          { uid: promotionUid, title: 'Sample 100%-discount promotion', listingType: '3d-model', user: { uid: seller }, startingPrice: { price: 49.99, discountedPrice: 0 } }
        ], cursors: { next: null } }));
      }
      if (url.pathname === '/i/users/me/listings-states' || [uid, bundleUid, promotionUid].some(id => url.pathname === '/i/users/me/listings-states/' + id)) {
        const state = id => ({ uid: id, acquired: id === uid && owned, ownership: id === uid && owned ? [{ slug: 'personal' }] : null });
        return route.fulfill(json(url.search ? url.searchParams.getAll('listing_ids').map(state) : state(url.pathname.split('/').at(-1))));
      }
      if (url.pathname === '/i/listings/' + uid) {
        if (rateLimited) {
          rateResponses++;
          return route.fulfill({ status: 429, headers: { 'Retry-After': '600' }, contentType: 'application/json', body: '{}' });
        }
        return route.fulfill(json({ uid, listingType: '3d-model', user: { uid: seller }, licenses: [{ slug: 'personal', offerId, priceTier: { price: 0, discountedPrice: null, currencyCode: 'EUR' } }] }));
      }
      if (url.pathname === '/i/listings/' + bundleUid) return route.fulfill(json({ uid: bundleUid, listingType: 'bundle', user: { uid: seller }, licenses: [{ slug: 'personal', offerId: 'f'.repeat(32), priceTier: { price: 0, discountedPrice: null, currencyCode: 'EUR' } }] }));
      if (url.pathname === '/i/listings/' + promotionUid) return route.fulfill(json({ uid: promotionUid, listingType: '3d-model', user: { uid: seller }, licenses: [{ slug: 'personal', offerId: 'd'.repeat(32), priceTier: { price: 49.99, discountedPrice: 0, currencyCode: 'EUR' } }] }));
      if (url.pathname === '/i/listings/' + uid + '/add-to-library') {
        assert.equal(rateLimited, false);
        assert.equal(catalogChecks, 2);
        assert.equal(request.method(), 'POST');
        assert.equal(request.headers()['x-csrftoken'], 'synthetic-store-fixture');
        assert.ok(request.postData().includes(offerId));
        owned = true; writes++;
        return route.fulfill(json({}));
      }
      unexpected.push({ pathname: url.pathname, method: request.method() });
      return route.abort();
    });
    await context.addCookies([{ name: 'fab_csrftoken', value: 'synthetic-store-fixture', domain: 'www.fab.com', path: '/', secure: true, sameSite: 'Lax' }]);
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker', { timeout: 20000 });
    const extensionId = new URL(worker.url()).host;
    const fab = await context.newPage();
    await fab.goto('https://www.fab.com/sellers/Quixel%20Megascans');
    const page = await context.newPage();
    page.on('pageerror', error => pageErrors.push(error.message));
    await page.goto(`chrome-extension://${extensionId}/dashboard/index.html`);
    const send = message => page.evaluate(message => chrome.runtime.sendMessage(message), message);
    await page.getByRole('button', { name: 'Start collecting', exact: true }).waitFor({ state: 'visible' });
    await page.waitForFunction(() => !document.getElementById('primary-action').disabled);
    assert.equal((await send({ type: 'FFC_STATUS' })).state.phase, 'idle');
    assert.equal(await page.locator('.data-disclosure').isVisible(), true);
    if (!rateLimited) await capture(page, 'chrome-01-overview.jpg', 'Sample data: the real English dashboard before collection, including its data-handling notice.');
    await page.getByRole('button', { name: 'Start collecting', exact: true }).click();
    const deadline = Date.now() + 60000;
    let state;
    while (Date.now() < deadline) {
      state = (await send({ type: 'FFC_STATUS' })).state;
      if (rateLimited ? state.phase === 'waiting' && state.cooldownUntil > Date.now() : state.phase === 'complete') break;
      if (state.phase === 'error') throw Error(`Synthetic scenario blocked: ${state.lastError?.code ?? state.lastError}`);
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    if (rateLimited) {
      assert.equal(state.phase, 'waiting');
      assert.ok(state.cooldownUntil > Date.now() + 590000, 'A real mocked HTTP 429 must produce the persisted ten-minute wait');
      assert.equal(rateResponses, 1);
      assert.equal(writes, 0);
      await page.waitForFunction(() => !document.getElementById('countdown-panel').hidden
        && document.getElementById('countdown-panel').dataset.kind === 'server');
      await page.locator('#countdown-panel').scrollIntoViewIfNeeded();
      await capture(page, 'chrome-03-rate-limit.jpg', 'Sample data: an intercepted HTTP 429 with Retry-After: 600 produces the real automatic rate-limit pause.');
    } else {
      assert.equal(state.phase, 'complete');
      assert.equal(state.confirmed, 1); assert.equal(state.skipped, 2); assert.equal(state.total, 3);
      assert.equal(writes, 1);
      await page.waitForFunction(() => document.getElementById('review-section').getAttribute('aria-busy') === 'false'
        && document.querySelectorAll('#review-list .review-row').length === 2);
      const report = (await send({ type: 'FFC_EXPORT' })).report;
      assert.equal(report.records.find(record => record.uid === uid).status, 'added');
      assert.equal(report.records.find(record => record.uid === bundleUid).reason, 'BUNDLE_REQUIRES_SITE_FLOW');
      assert.equal(report.records.find(record => record.uid === promotionUid).reason, 'PROMOTION_REQUIRES_SITE_FLOW');
      await page.locator('#review-section').scrollIntoViewIfNeeded();
      await page.getByText('Your progress stays in this browser. No credentials to enter here.', { exact: true }).scrollIntoViewIfNeeded();
      await capture(page, 'chrome-02-recap.jpg', 'Sample data: one free individual asset added; one bundle and one 100%-discount promotion require manual Fab action.');
    }
    assert.deepEqual(unexpected, [], 'Every Fab request must be fulfilled by a known synthetic fixture');
    assert.deepEqual(pageErrors, []);
    evidence.scenarios.push({ scenario: rateLimited ? 'http-429-retry-after-600' : 'one-added-two-manual', phase: state.phase,
      confirmed: state.confirmed, skipped: state.skipped, total: state.total, writes, catalogChecks, rateResponses, unexpectedRequests: unexpected.length });
  } finally {
    if (context) await context.close();
    // Validate the resolved absolute target before recursive cleanup on Windows.
    const target = resolve(profile);
    assert.equal(dirname(target), tempBase);
    assert.ok(basename(target).startsWith('ffc-store-assets-'));
    await rm(target, { recursive: true, force: true });
  }
}

await mkdir(output, { recursive: true });
await scenario(false);
await scenario(true);
const iconPath = resolve(extensionPath, manifest.icons['128']);
assert.ok(relative(extensionPath, iconPath) && !relative(extensionPath, iconPath).startsWith('..'));
const icon = await readFile(iconPath);
assert.equal(icon.readUInt32BE(16), 128); assert.equal(icon.readUInt32BE(20), 128);
await copyFile(iconPath, join(output, 'icon128.png'));
await writeFile(join(output, 'capture-evidence.json'), JSON.stringify(evidence, null, 2) + '\n');
console.log(JSON.stringify({ result: 'PASS', ...evidence }, null, 2));
