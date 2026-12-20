import assert from 'node:assert/strict';
import { chromium, firefox } from 'playwright';
import { readFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { resolve, join, relative } from 'node:path';
import { createServer } from 'node:http';

const root = resolve(import.meta.dirname, '..');
const scratch = join(root, '.local/browser-smoke');
await mkdir(scratch, { recursive: true });
const profile = await mkdtemp(join(scratch, 'profile-'));
const uid = 'c6f6bf49-5311-4cbf-a2e4-db3f63b1256e', seller = '45ea3429-f62c-4f17-aa15-5bb9dfcd0079';
const bundleUid = 'c6f6bf49-5311-4cbf-a2e4-db3f63b1256f';
const promotionUid = 'c6f6bf49-5311-4cbf-a2e4-db3f63b12570';
const hostileBundleTitle = '<img src=x onerror=alert(1)> Synthetic free bundle';
const offerId = 'e6efacc62f0944aabbaaee03df960d78';
let uefnSearches = 0;
let fixtureAccount = 'synthetic-smoke-account';
let owned = false, writes = 0, bundleWrites = 0, promotionWrites = 0, catalogChecks = 0;
const html = '<!doctype html><meta charset="utf-8"><title>Local Fab fixture — no real account</title><p>Isolated test fixture</p>';
const json = value => ({ status: 200, contentType: 'application/json', body: JSON.stringify(value) });

async function checkFilters(page) {
  await page.locator('#filter-picker summary').click();
  for (const [channel, count] of [['quixel', 4], ['metahuman', 4], ['unreal-engine', 13], ['uefn', 10], ['all', 14]]) {
    await page.locator('input[name=scope][value="' + channel + '"]').check();
    assert.equal(await page.locator('.filter-row').count(), count);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  }
  await page.locator('input[name=scope][value="quixel"]').check();
  await page.locator('[aria-controls="categories-brush"]').click();
  const brushes = page.locator('input[value="brush"]');
  await page.locator('input[value="brush/art-traditional"]').check();
  assert.equal(await brushes.evaluate(input => input.indeterminate), true);
  await page.locator('input[value="brush/damage-grunge"]').check();
  assert.equal(await brushes.isChecked(), true);
  assert.equal(await brushes.evaluate(input => input.indeterminate), false);
  assert.equal(await page.locator('#filter-count').textContent(), '2');
  await brushes.uncheck();
  assert.equal(await page.locator('#categories-brush input:checked').count(), 0);
  await page.locator('input[value="*"]').check();
  await page.locator('input[value="metahuman"]').check();
  await page.locator('[aria-controls="categories-3d-model"]').click();
  await page.locator('input[value="3d-model/characters-creatures"]').check();
  await page.locator('input[value="animation"]').check();
  assert.match(await page.locator('#filter-summary').textContent(), /Characters|Personnages/);
  assert.equal(await page.locator('input[value="*"]').isChecked(), false);
  await page.locator('input[value="*"]').check();
  await page.locator('input[value="uefn"]').check();
  await page.locator('input[value="audio"]').check();
  await page.locator('input[value="vfx"]').check();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await page.locator('#filter-picker summary').click();
}

async function checkScanWait(page) {
  const proof = await page.evaluate(async () => {
    const {render} = await import('./app.js');
    const scan = {scope: 'all', unique: 24000, expected: 48388, pages: 1000, restarts: 0};
    const values = [];
    for (const phase of ['scanning', 'waiting', 'paused', 'stopped', 'error']) {
      render({phase, scan, total: 48388, pending: 48388, scope: 'all',
        cooldownUntil: phase === 'waiting' ? Date.now() + 600000 : 0,
        retryReason: phase === 'waiting' ? 'HTTP_503' : null, retryAttempts: phase === 'waiting' ? 2 : 0});
      values.push({detail: document.querySelector('#progress-detail').textContent,
        percent: document.querySelector('#progress').value, overflow: document.documentElement.scrollWidth > innerWidth});
    }
    return values;
  });
  assert.match(proof[0].detail.replace(/[^0-9]/g, ''), /^24000483881000$/);
  for (const value of proof) {
    assert.equal(value.detail, proof[0].detail);
    assert.equal(value.percent, 49);
    assert.equal(value.overflow, false);
  }
}

// Serialized into each isolated browser. This creates only a named synthetic fixture DB.
async function nativeStoreV2Proof({seller}) {
  const name = 'ffc-v1-to-v2-native-smoke';
  const now = Date.parse('2026-12-02T10:00:00Z'), deadline = now + 600000;
  const id = value => `00000000-0000-0000-0000-${String(value).padStart(12, '0')}`;
  const make = (value, status, priority, extra = {}) => ({uid:id(value), seller, title:`Synthetic ${status} ${value}`, status, priority, ...extra});
  const rows = [
    ...Array.from({length:51}, (_, index) => make(index + 1, 'skipped', index % 2, {reason:'NO_FREE_OFFER'})),
    ...Array.from({length:3}, (_, index) => make(index + 101, 'failed', index % 2, {reason:'ACQUISITION_UNCONFIRMED'})),
    make(1001, 'pending', 0), make(1002, 'pending', 1),
    make(1003, 'pending', 0, {retryAt:now - 1}), make(1004, 'pending', 1, {retryAt:now}),
    make(1005, 'pending', 0, {retryAt:deadline}), make(1006, 'pending', 1, {retryAt:deadline + 100}),
    make(1101, 'verifying', 0), make(1102, 'verifying', 1),
    ...Array.from({length:100}, (_, index) => make(index + 2000, 'added', index % 2, {verifiedAt:'2026-12-01T10:00:00.000Z'})),
    ...Array.from({length:100}, (_, index) => make(index + 3000, 'alreadyOwned', index % 2))
  ];
  const legacyMeta = {version:1, revision:17, state:'paused', cooldownUntil:now + 7200000,
    retryUntil:now + 60000, nextRequestAt:now + 300, counts:{total:262, added:100, alreadyOwned:100, skipped:51, failed:3, pending:6, verifying:2}};
  await new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('meta');
      request.result.createObjectStore('assets', {keyPath:'uid'}).createIndex('work', ['status','priority']);
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result, tx = db.transaction(['meta','assets'], 'readwrite');
      tx.objectStore('meta').put(legacyMeta, 'run');
      for (const row of rows) tx.objectStore('assets').put(row);
      tx.oncomplete = () => {db.close();resolve();};
      tx.onabort = tx.onerror = () => {db.close();reject(tx.error);};
    };
  });
  const store = new FFC.IndexedDbStore({name}); await store.init();
  const memory = new FFC.MemoryStore(); await memory.init(); await memory.commit(legacyMeta, rows, {expectedRevision:0});
  const check = (condition, message) => {if (!condition) throw Error(`Native IDB v2: ${message}`);};
  const equalIds = (left, right) => left.map(row => row.uid).join(',') === right.map(row => row.uid).join(',');
  const meta = await store.loadMeta();
  check(JSON.stringify(meta) === JSON.stringify(legacyMeta), 'migration changed checkpoint/revision/deadlines');
  const legacyPending = await store.get(id(1001)), confirmed = await store.get(id(2000));
  check(legacyPending.retryAt === 0 && confirmed.retryAt === 0, 'legacy rows missing retryAt were not normalized to zero');
  check(JSON.stringify(confirmed) === JSON.stringify({...rows.find(row => row.uid === id(2000)),retryAt:0}), 'migration changed a confirmed record');
  check((await store.get(id(1005))).retryAt === deadline, 'migration changed a scheduled item deadline');

  // Querying unfinished work must not materialize the owned library. An indexed
  // implementation may vary; bounded index reads that exclude owned rows are allowed.
  const original = {getAll:IDBObjectStore.prototype.getAll, openCursor:IDBObjectStore.prototype.openCursor,
    indexGetAll:IDBIndex.prototype.getAll, indexOpenCursor:IDBIndex.prototype.openCursor};
  let ownedScans = 0, indexReads = 0;
  const blockOwnedScan = () => {ownedScans++;throw Error('Owned library full scan attempted');};
  const checkedRange = range => {
    if (!range || typeof range.includes !== 'function') blockOwnedScan();
    for (const status of ['added','alreadyOwned']) for (const priority of [0,1]) {
      if (range.includes([status,priority]) || range.includes([status,priority,0])) blockOwnedScan();
    }
    indexReads++;
  };
  IDBObjectStore.prototype.getAll = function(...args) {if (this.name === 'assets') blockOwnedScan();return Reflect.apply(original.getAll,this,args);};
  IDBObjectStore.prototype.openCursor = function(...args) {if (this.name === 'assets') blockOwnedScan();return Reflect.apply(original.openCursor,this,args);};
  IDBIndex.prototype.getAll = function(...args) {if (this.objectStore.name === 'assets') checkedRange(args[0]);return Reflect.apply(original.indexGetAll,this,args);};
  IDBIndex.prototype.openCursor = function(...args) {if (this.objectStore.name === 'assets') checkedRange(args[0]);return Reflect.apply(original.indexOpenCursor,this,args);};
  try {
    const ready = await store.pendingBatch(24, now);
    check(equalIds(ready, await memory.pendingBatch(24, now)), 'ready work differs from memory semantics');
    check(ready.length === 4 && ready.map(row => row.priority).join(',') === '0,0,1,1', 'ready work lost priority order');
    check(!ready.some(row => row.uid === id(1005) || row.uid === id(1006)), 'future pending item became eligible early');
    const boundary = await store.pendingBatch(24, deadline);
    check(boundary.length === 5 && boundary.some(row => row.uid === id(1005)) && !boundary.some(row => row.uid === id(1006)), 'item deadline boundary is incorrect');
    check((await store.pendingBatch(2, now)).every(row => row.priority === 0), 'priority-zero items were bypassed');
    check((await store.nextPendingAt()) === 0, 'earliest pending deadline is incorrect');
    check(equalIds(await store.failedBatch(24), await memory.failedBatch(24)), 'failed work differs from memory semantics');
    const first = await store.reviewBatch(0, 50), second = await store.reviewBatch(50, 50);
    check(first.length === 51 && second.length === 12, 'review pagination lost its look-ahead row or final page');
    check(equalIds(first, await memory.reviewBatch(0,50)) && equalIds(second, await memory.reviewBatch(50,50)), 'review pages differ from memory semantics');
    const all = [...first.slice(0,50),...second.slice(0,50)];
    check(all.length === 62 && new Set(all.map(row => row.uid)).size === 62, 'review pages omitted or duplicated unfinished records');
    check(all.every(row => ['skipped','failed','pending','verifying'].includes(row.status)), 'owned records leaked into the review');
    const cross = await store.reviewBatch(49,4), tail = await store.reviewBatch(59,4);
    check(equalIds(cross,await memory.reviewBatch(49,4)) && equalIds(tail,await memory.reviewBatch(59,4)), 'pagination across status groups differs from memory semantics');
    check(cross.map(row => row.status).join(',') === 'skipped,skipped,failed,failed,failed', 'review did not cross skipped/failed groups');
    check(tail.map(row => row.status).join(',') === 'pending,verifying,verifying', 'review did not cross pending/verifying groups');
    check((await store.reviewBatch(62,50)).length === 0, 'review past the final page is not empty');
    return {dbVersion:store.db.version, revision:meta.revision, cooldownUntil:meta.cooldownUntil,
      confirmedPreserved:true, legacyRetryAt:legacyPending.retryAt, ready:ready.length, dueAtDeadline:boundary.length,
      review:all.length, ownedScans, boundedIndexReads:indexReads > 0};
  } finally {
    IDBObjectStore.prototype.getAll = original.getAll; IDBObjectStore.prototype.openCursor = original.openCursor;
    IDBIndex.prototype.getAll = original.indexGetAll; IDBIndex.prototype.openCursor = original.indexOpenCursor;
    store.close();memory.close();
  }
}

const expectedStoreV2 = {dbVersion:2,revision:17,cooldownUntil:Date.parse('2026-12-02T12:00:00Z'),
  confirmedPreserved:true,legacyRetryAt:0,ready:4,dueAtDeadline:5,review:62,ownedScans:0,boundedIndexReads:true};
let context;
try {
  context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium', headless: true, locale: 'en-US', colorScheme: 'dark',
    args: [`--disable-extensions-except=${join(root, 'dist/chromium')}`, `--load-extension=${join(root, 'dist/chromium')}`]
  });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.protocol === 'chrome-extension:') return route.continue();
    if (url.origin !== 'https://www.fab.com') return route.abort();
    if (!url.pathname.startsWith('/i/')) return route.fulfill({ status: 200, contentType: 'text/html', body: html });
    if (url.pathname === '/i/users/me') return route.fulfill(json({uid: fixtureAccount, isAnonymous: false}));
    if (url.pathname === '/i/listings/search') {
      if (url.searchParams.get('channels') === 'uefn') {
        assert.equal(url.searchParams.get('is_free'), '1');
        assert.equal(url.searchParams.has('seller'), false);
        uefnSearches++;
      }
      if (url.searchParams.get('count') === '0') {
        catalogChecks++;
        return route.fulfill(json({aggregations: {listingType: {othersCount: 0, buckets: {'3d-model': {docCount: catalogChecks === 2 ? 3 : 2}, bundle: {docCount: 1}}}}, results: [], cursors: {next: null}}));
      }
      return route.fulfill(json({results: [
        {uid, title: 'Synthetic free test asset', listingType: '3d-model', user: {uid: seller}, startingPrice: {price: 0}},
        {uid: bundleUid, title: hostileBundleTitle, listingType: 'bundle', user: {uid: seller}, startingPrice: {price: 0}},
        {uid: promotionUid, title: 'Synthetic temporarily free promotion', listingType: '3d-model', user: {uid: seller}, startingPrice: {price: 49.99, discountedPrice: 0}}
      ], cursors: {next: null}}));
    }
    if (url.pathname === '/i/users/me/listings-states' || [uid, bundleUid, promotionUid].some(id => url.pathname === '/i/users/me/listings-states/'+id)) {
      const state = id => ({uid: id, acquired: id === uid && owned, ownership: id === uid && owned ? [{slug: 'personal'}] : null});
      return route.fulfill(json(url.search ? url.searchParams.getAll('listing_ids').map(state) : state(url.pathname.split('/').at(-1))));
    }
    if (url.pathname === '/i/listings/'+uid) return route.fulfill(json({uid, listingType: '3d-model', user: {uid: seller}, licenses: [{slug: 'personal', offerId, priceTier: {price: 0, discountedPrice: null, currencyCode: 'EUR'}}]}));
    if (url.pathname === '/i/listings/'+bundleUid) return route.fulfill(json({uid: bundleUid, productType: '3d-model', user: {uid: seller}, licenses: uefnSearches ? [] : [{slug: 'personal', offerId: 'f'.repeat(32), priceTier: {price: 0, discountedPrice: null, currencyCode: 'EUR'}}]}));
    if (url.pathname === '/i/listings/'+promotionUid) return route.fulfill(json({uid: promotionUid, listingType: '3d-model', user: {uid: seller}, licenses: [{slug: 'personal', offerId: 'd'.repeat(32), priceTier: {price: 49.99, discountedPrice: 0, currencyCode: 'EUR'}}]}));
    if (url.pathname === '/i/listings/'+bundleUid+'/add-to-library') {
      bundleWrites++;
      return route.fulfill({status: 400, contentType: 'application/json', body: '{}'});
    }
    if (url.pathname === '/i/listings/'+promotionUid+'/add-to-library') {
      promotionWrites++;
      return route.fulfill({status: 400, contentType: 'application/json', body: '{}'});
    }
    if (url.pathname === '/i/listings/'+uid+'/add-to-library') {
      assert.equal(catalogChecks, 2, 'The same scope must be counted before and after the complete scan before any POST');
      assert.equal(route.request().method(), 'POST');
      assert.equal(route.request().headers()['x-csrftoken'], 'synthetic-browser-only');
      assert.ok(route.request().postData().includes(offerId));
      owned = true; writes++; return route.fulfill(json({}));
    }
    throw Error('Unmocked fixture request: '+url.pathname);
  });
  await context.addCookies([{name: 'fab_csrftoken', value: 'synthetic-browser-only', domain: 'www.fab.com', path: '/', secure: true, sameSite: 'Lax'}]);
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker', {timeout: 20000});
  const extensionId = new URL(worker.url()).host;
  const dashboard = await context.newPage();
  await dashboard.goto(`chrome-extension://${extensionId}/dashboard/index.html`);
  const errors = []; dashboard.on('pageerror', error => errors.push(error.message));
  const send = async message => dashboard.evaluate(message => chrome.runtime.sendMessage(message), message);
  async function waitForStatus(predicate) {
    const until = Date.now() + 30000;
    let state;
    do {
      const result = await send({type: 'FFC_STATUS'});
      assert.equal(result.ok, true);
      state = result.state;
      if (predicate(state)) return state;
      await new Promise(resolve => setTimeout(resolve, 100));
    } while (Date.now() < until);
    assert.fail('Unexpected final fixture state ' + JSON.stringify(state));
  }
  assert.equal((await send({type: 'FFC_STATUS'})).state.phase, 'idle');
  await dashboard.locator('#primary-action').waitFor({state: 'visible'});
  await dashboard.waitForFunction(() => !document.getElementById('primary-action').disabled);
  assert.equal(await dashboard.locator('html').getAttribute('lang'), 'en');
  assert.equal(await dashboard.locator('#primary-label').textContent(), 'Start collecting');
  assert.equal(await dashboard.locator('#preview').isVisible(), false, 'Screenshot must show the loaded extension, not the standalone preview');
  assert.equal(await dashboard.locator('.data-disclosure').isVisible(), true);
  assert.match(await dashboard.locator('.data-disclosure').textContent(), /Cookies and Fab’s CSRF token go only to Fab/);
  assert.equal(await dashboard.locator('#privacy-link').getAttribute('href'), 'privacy.html');
  assert.equal(await dashboard.locator('#privacy-link').getAttribute('target'), '_blank');
  assert.equal(await dashboard.locator('#privacy-link').getAttribute('rel'), 'noopener noreferrer');
  assert.equal(await dashboard.evaluate(() => Boolean(document.querySelector('.data-disclosure').compareDocumentPosition(document.getElementById('primary-action')) & Node.DOCUMENT_POSITION_FOLLOWING)), true);
  const privacyPage = await context.newPage();
  await privacyPage.goto(`chrome-extension://${extensionId}/dashboard/privacy.html`);
  assert.equal(await privacyPage.locator('h1').textContent(), 'Privacy policy');
  const policyText = await privacyPage.locator('main').textContent();
  for (const detail of ['SHA-256', 'document.cookie', 'fab_csrftoken', 'x-csrftoken', 'authenticationInfo', 'PayPal']) assert.ok(policyText.includes(detail), detail);
  assert.equal(await privacyPage.locator('script').count(), 0);
  assert.equal(await privacyPage.evaluate(() => getComputedStyle(document.documentElement).colorScheme), 'dark');
  await privacyPage.close();
  await dashboard.bringToFront();
  assert.equal(await dashboard.locator('[data-i18n="supportProject"]').textContent(), 'Support the project');
  assert.equal(await dashboard.locator('[data-i18n="supportProject"]').getAttribute('href'), 'https://www.paypal.com/paypalme/ussmarinesdot');
  assert.equal(await dashboard.locator('[data-i18n="supportProject"]').getAttribute('target'), '_blank');
  assert.equal(await dashboard.locator('[data-i18n="supportProject"]').getAttribute('rel'), 'noopener noreferrer');
  // Both locale choices survive a page reload; a fresh profile starts in English.
  await dashboard.locator('#locale').selectOption('fr');
  await dashboard.reload();
  assert.equal(await dashboard.locator('html').getAttribute('lang'), 'fr');
  assert.equal(await dashboard.locator('#primary-label').textContent(), 'Démarrer la collecte');
  assert.match(await dashboard.locator('.data-disclosure').textContent(), /uniquement à Fab.*rien n’est envoyé au mainteneur/);
  assert.equal(await dashboard.locator('#privacy-link').textContent(), 'Politique de confidentialité (anglais)');
  await dashboard.locator('#locale').selectOption('en');
  await dashboard.reload();
  await dashboard.waitForFunction(() => !document.getElementById('primary-action').disabled);
  assert.equal(await dashboard.locator('html').getAttribute('lang'), 'en');
  assert.equal(await dashboard.locator('#primary-label').textContent(), 'Start collecting');
  const themeProof = await dashboard.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const rgb = color => color.match(/[\d.]+/g).slice(0, 3).map(Number);
    const luminance = color => rgb(color).map(channel => channel / 255).map(channel => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4).reduce((sum, channel, index) => sum + channel * [.2126, .7152, .0722][index], 0);
    const checks = ['.intro p', '.choice-description', '.data-disclosure p', '#privacy-link', '.button-primary', '.badge', '.phase', '.stat dt', '.support-link'].map(selector => {
      const element = document.querySelector(selector), style = getComputedStyle(element);
      let background = element;
      while (background.parentElement && getComputedStyle(background).backgroundColor === 'rgba(0, 0, 0, 0)') background = background.parentElement;
      const light = luminance(style.color), dark = luminance(getComputedStyle(background).backgroundColor);
      return { selector, ratio: (Math.max(light, dark) + .05) / (Math.min(light, dark) + .05) };
    });
    return { scheme: root.colorScheme, background: root.backgroundColor, checks, overflow: document.documentElement.scrollWidth > innerWidth };
  });
  assert.equal(themeProof.scheme, 'dark');
  assert.equal(themeProof.background, 'rgb(16, 23, 21)');
  assert.equal(themeProof.overflow, false);
  for (const check of themeProof.checks) assert.ok(check.ratio >= 4.5, `${check.selector}: text contrast ${check.ratio.toFixed(2)} must be >=4.5`);
  await mkdir(join(root, 'docs/images'), {recursive: true});
  await dashboard.setViewportSize({width: 1365, height: 980});
  await dashboard.screenshot({path: join(root, 'docs/images/dashboard.png'), fullPage: true});
  await dashboard.setViewportSize({width: 390, height: 844});
  assert.equal(await dashboard.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await dashboard.screenshot({path: join(root, 'docs/images/dashboard-mobile.png'), fullPage: true});
  await dashboard.setViewportSize({width: 1365, height: 980});
  const fab = await context.newPage(); await fab.goto('https://www.fab.com/sellers/Quixel%20Megascans');
  await fab.waitForLoadState('domcontentloaded');
  assert.equal((await send({type: 'FFC_START', scope: 'quixel'})).ok, true);
  const end = Date.now()+60000; let state;
  while (Date.now()<end) {
    state = (await send({type: 'FFC_STATUS'})).state;
    if (state.phase === 'complete' || state.phase === 'error') break;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert.equal(state.phase, 'complete', JSON.stringify(state));
  assert.equal(state.catalogChanged, true);
  assert.equal(state.confirmed, 1); assert.equal(state.skipped, 2); assert.equal(state.total, 3);
  assert.equal(writes, 1); assert.equal(bundleWrites, 0); assert.equal(promotionWrites, 0); assert.equal(catalogChecks, 2);
  await dashboard.bringToFront();
  await dashboard.waitForFunction(() => document.getElementById('phase').textContent === 'Complete'
    && document.getElementById('skipped').textContent === '2');
  await dashboard.locator('#catalog-change').waitFor({state: 'visible'});
  assert.match(await dashboard.locator('#catalog-change').textContent(), /catalog changed/);
  assert.equal(await dashboard.locator('#status-title').textContent(), 'Run finished with skipped resources.');
  assert.match(await dashboard.locator('#skipped-note').textContent(), /Skipped resources were not added.*Export the report.*Bundles and temporarily free promotions require Fab/);
  await dashboard.waitForFunction(() => document.getElementById('review-section').getAttribute('aria-busy') === 'false'
    && document.querySelectorAll('#review-list .review-row').length === 2);
  assert.equal(await dashboard.locator('#review-added').textContent(), '1');
  assert.equal(await dashboard.locator('#review-skipped').textContent(), '2');
  assert.ok((await dashboard.locator('#review-list').textContent()).includes(hostileBundleTitle));
  assert.equal(await dashboard.locator('#review-list img').count(), 0, 'Product markup must remain text');
  assert.equal(await dashboard.locator('#review-previous').isDisabled(), true);
  assert.equal(await dashboard.locator('#review-next').isDisabled(), true);
  const reviewLinks = await dashboard.locator('#review-list a').evaluateAll(links => links.map(link => ({href:link.href,target:link.target,rel:link.rel})));
  assert.deepEqual(reviewLinks.map(link => link.href).sort(), [`https://www.fab.com/bundles/${bundleUid}`, `https://www.fab.com/listings/${promotionUid}`].sort());
  assert.ok(reviewLinks.every(link => link.target === '_blank' && link.rel === 'noopener noreferrer'));
  const recap = (await send({type: 'FFC_REVIEW', offset: 0, limit: 50})).report;
  assert.equal(recap.records.length, 2);
  assert.equal(recap.hasMore, false);
  assert.ok(recap.records.every(record => record.status === 'skipped'));
  await dashboard.locator('#locale').selectOption('fr');
  assert.match(await dashboard.locator('#status-title').textContent(), /ressources ignorées/);
  assert.match(await dashboard.locator('#skipped-note').textContent(), /packs.*promotions temporairement gratuites.*Fab/);
  await dashboard.waitForFunction(() => document.getElementById('review-section').getAttribute('aria-busy') === 'false'
    && document.getElementById('review-list').textContent.includes('directement sur Fab'));
  assert.equal(await dashboard.locator('#review-title').textContent(), 'Récapitulatif de la collecte');
  assert.match(await dashboard.locator('#catalog-change').textContent(), /catalogue Fab a changé/);
  await dashboard.locator('#locale').selectOption('en');
  const report = (await send({type: 'FFC_EXPORT'})).report;
  assert.equal(report.status.catalogChanged, true);
  assert.equal(report.records.length, 3);
  assert.equal(report.records.find(record => record.uid === uid).status, 'added');
  assert.equal(report.records.find(record => record.uid === bundleUid).status, 'skipped');
  assert.equal(report.records.find(record => record.uid === bundleUid).reason, 'BUNDLE_REQUIRES_SITE_FLOW');
  assert.equal(report.records.find(record => record.uid === bundleUid).url, `https://www.fab.com/bundles/${bundleUid}`);
  assert.equal(report.records.find(record => record.uid === uid).url, `https://www.fab.com/listings/${uid}`);
  assert.equal(report.records.find(record => record.uid === promotionUid).status, 'skipped');
  assert.equal(report.records.find(record => record.uid === promotionUid).reason, 'PROMOTION_REQUIRES_SITE_FLOW');
  assert.equal(report.records.find(record => record.uid === promotionUid).url, `https://www.fab.com/listings/${promotionUid}`);
  assert.ok(!JSON.stringify(report).includes('synthetic-smoke-account'));
  assert.ok(!JSON.stringify(report).includes('synthetic-browser-only'));
  assert.equal((await send({type: 'UNRECOGNIZED'})).ok, false);
  assert.deepEqual(errors, []);
  // Reload the worker's IndexedDB through another connection and exercise real CAS/indices.
  const dbProof = await dashboard.evaluate(async ({uid, seller}) => {
    for (const path of ['core/policy.js', 'core/store.js']) {
      const script = document.createElement('script'); script.src = chrome.runtime.getURL(path);
      await new Promise((resolve,reject) => {script.onload=resolve;script.onerror=reject;document.head.append(script);});
    }
    const store = new FFC.IndexedDbStore({name: 'ffc-idb-smoke'}); await store.init();
    const meta = await store.commit({version: 1}, [{uid,seller,title:'Fixture',status:'pending',priority:0}], {expectedRevision:0});
    store.close(); const reopened = new FFC.IndexedDbStore({name: 'ffc-idb-smoke'}); await reopened.init();
    const pending = await reopened.nextPending(); let conflict = false;
    try {await reopened.commit(meta, [], {expectedRevision:0});} catch(error){conflict=error.code==='STORAGE_CONFLICT';}
    const result = {uid:pending.uid,revision:(await reopened.loadMeta()).revision,conflict}; reopened.close(); return result;
  }, {uid,seller});
  assert.deepEqual(dbProof, {uid,revision:1,conflict:true});
  assert.deepEqual(await dashboard.evaluate(nativeStoreV2Proof,{seller}), expectedStoreV2);
  fixtureAccount = 'different-fixture-account';
  assert.equal((await send({type: 'FFC_START', scope: 'uefn', filters: ['audio']})).ok, true);
  await waitForStatus(state => state.lastError === 'ACCOUNT_CHANGED');
  await dashboard.reload();
  await dashboard.locator('#replacement-summary').waitFor();
  assert.equal(await dashboard.locator('#run-scope').textContent(), 'Quixel');
  assert.equal(await dashboard.locator('#run-filters').textContent(), 'All products');
  assert.equal(await dashboard.locator('#replacement-scope').textContent(), 'UEFN');
  assert.equal(await dashboard.locator('#replacement-filters').textContent(), 'Audio');
  assert.equal(await dashboard.locator('#progress-detail').textContent(), 'Saved report · 3 / 3 processed');
  assert.equal(await dashboard.locator('#percentage').isVisible(), false);
  const retained = (await send({type: 'FFC_EXPORT'})).report;
  assert.equal(retained.status.scope, 'quixel');
  assert.equal(retained.status.phase, 'complete');
  assert.equal(retained.status.lastError, null);
  assert.equal(retained.status.scanned, 3);
  assert.equal(retained.pendingSearch.scope, 'uefn');
  assert.deepEqual(retained.pendingSearch.filters, ['audio']);
  assert.equal(retained.pendingSearch.lastError, 'ACCOUNT_CHANGED');
  assert.equal(retained.status.filters, null);
  assert.equal(retained.status.catalogChanged, true);
  assert.equal(retained.status.confirmed, 1);
  assert.equal(await dashboard.locator('#confirmed').textContent(), String(retained.status.confirmed));
  assert.equal(await dashboard.locator('#skipped').textContent(), String(retained.status.skipped));
  assert.deepEqual(retained.records, report.records);
  assert.equal(writes, 1);
  fixtureAccount = 'synthetic-smoke-account';
  assert.equal((await send({type: 'FFC_RESUME'})).ok, true);
  await waitForStatus(state => state.phase === 'complete' && state.scope === 'uefn');
  await dashboard.locator('#catalog-change').waitFor({state: 'hidden'});
  await dashboard.waitForFunction(() => document.querySelector('#run-scope').textContent === 'UEFN');
  assert.equal(await dashboard.locator('#replacement-summary').isVisible(), false);
  assert.equal(await dashboard.locator('#run-filters').textContent(), 'Audio');
  assert.equal(await dashboard.locator('#confirmed').textContent(), '0');
  assert.equal(writes, 1);
  console.log('PASS: Chromium keeps the original report when the Fab account changes');
  // A fresh search may change scope. Resume must keep the original checkpoint.
  assert.equal((await send({type: 'FFC_START', scope: 'all'})).ok, true);
  assert.equal((await send({type: 'FFC_STOP'})).ok, true);
  await dashboard.waitForFunction(() => !document.getElementById('new-search').hidden);
  const quixel = dashboard.locator('input[name="scope"][value="quixel"]');
  assert.equal(await quixel.isEnabled(), true);
  await quixel.check();
  await dashboard.evaluate(async () => {
    const {render} = await import('./app.js');
    render((await chrome.runtime.sendMessage({type: 'FFC_STATUS'})).state);
  });
  assert.equal(await quixel.isChecked(), true);
  await dashboard.locator('#primary-action').click();
  await dashboard.waitForFunction(() => document.getElementById('scope-fieldset').disabled && !document.getElementById('stop').hidden);
  assert.equal((await send({type: 'FFC_STATUS'})).state.scope, 'all');
  await dashboard.locator('#stop').click();
  await dashboard.waitForFunction(() => !document.getElementById('new-search').hidden);
  await quixel.check();
  dashboard.once('dialog', dialog => dialog.accept());
  await dashboard.locator('#new-search').click();
  await waitForStatus(state => state.scope === 'quixel');
  assert.equal((await send({type: 'FFC_STOP'})).ok, true);
  assert.deepEqual(errors, []);
  await dashboard.waitForFunction(() => !document.getElementById('new-search').hidden);
  await checkFilters(dashboard);
  dashboard.once('dialog', dialog => dialog.accept());
  await dashboard.locator('#new-search').click();
  await waitForStatus(state => state.scope === 'uefn');
  const filtered = await send({type: 'FFC_STOP'});
  assert.deepEqual(filtered.state.filters, ['audio', 'vfx']);
  await dashboard.reload();
  await dashboard.waitForFunction(() => document.querySelector('input[value="audio"]')?.checked);
  assert.equal(await dashboard.locator('input[value="vfx"]').isChecked(), true);
  await dashboard.locator('#primary-action').click();
  const empty = await waitForStatus(state => state.scope === 'uefn' && state.phase === 'complete');
  assert.equal(empty.total, 0);
  await dashboard.waitForFunction(() => document.getElementById('progress-detail').textContent === 'No resources to process');
  assert.equal(await dashboard.locator('#progress').evaluate(el => el.value), 100);
  assert.ok(uefnSearches >= 3);
  fixtureAccount = 'different-fixture-account';
  assert.equal((await send({type: 'FFC_START', scope: 'quixel', filters: ['decal']})).ok, true);
  await waitForStatus(state => state.lastError === 'ACCOUNT_CHANGED');
  await dashboard.reload();
  await dashboard.locator('#replacement-summary').waitFor();
  assert.equal(await dashboard.locator('#run-scope').textContent(), 'UEFN');
  assert.equal(await dashboard.locator('#run-filters').textContent(), 'Audio · VFX');
  assert.equal(await dashboard.locator('#replacement-scope').textContent(), 'Quixel');
  assert.equal(await dashboard.locator('#replacement-filters').textContent(), 'Decals');
  assert.equal(await dashboard.locator('#progress').evaluate(el => el.value), 100);
  assert.equal(await dashboard.locator('#progress-detail').textContent(), 'Saved report · 100 % · No resources to process');
  const savedEmpty = (await send({type: 'FFC_EXPORT'})).report;
  assert.equal(savedEmpty.status.phase, 'complete');
  assert.equal(savedEmpty.status.scanned, 3);
  assert.equal(savedEmpty.status.total, 0);
  assert.equal(savedEmpty.records.length, 0);
  assert.equal(savedEmpty.status.lastError, null);
  assert.equal(savedEmpty.pendingSearch.scope, 'quixel');
  assert.equal(savedEmpty.pendingSearch.lastError, 'ACCOUNT_CHANGED');
  assert.equal(await dashboard.locator('#percentage').isVisible(), false);
  assert.equal(writes, 1);
  fixtureAccount = 'synthetic-smoke-account';
  console.log('PASS: completed empty report retains 100% after account mismatch and reload');
  assert.equal((await send({type: 'FFC_START', scope: 'uefn', filters: ['3d-model']})).ok, true);
  const included = await waitForStatus(state => state.phase === 'complete' && state.filters?.[0] === '3d-model');
  assert.equal(included.total, 3);
  assert.equal(included.alreadyOwned, 1);
  assert.equal(included.skipped, 2);
  assert.equal(bundleWrites, 0);
  const filteredReport = (await send({type: 'FFC_EXPORT'})).report;
  assert.equal(filteredReport.pendingSearch, undefined);
  assert.equal(filteredReport.records.find(row => row.uid === bundleUid).reason, 'BUNDLE_REQUIRES_SITE_FLOW');
  assert.equal(writes, 1);
  assert.deepEqual(errors, []);
  console.log('PASS: channel and product selection, subcategories, persistence and exclusion');
  await checkScanWait(dashboard);
  console.log('PASS: Chromium scope selection survives polling and only applies to a new search');
  console.log('PASS: native Chromium IndexedDB v1→v2 migration, preserved checkpoint/confirmed records, due-work priorities, paginated nonowned review without owned full scans');
  console.log('PASS: real Chromium MV3 extension, English dark screenshots, persisted FR/EN, contrast, mobile layout, mock-only ordinary acquisition + skipped bundle/promotion with report/manual guidance, privacy, IndexedDB reload/index/CAS');
} finally {
  await context?.close();
  if (!relative(scratch, profile).startsWith('..')) await rm(profile, {recursive:true,force:true});
}

// Firefox page smoke covers the shared dashboard and real IndexedDB, not unsigned AMO installation.
const server = createServer(async (request,response) => {
  const name = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname).replace(/^\//,'');
  const file = resolve(root, 'extension', name || 'dashboard/index.html');
  if (relative(resolve(root,'extension'),file).startsWith('..')) {response.writeHead(403);response.end();return;}
  try {const data=await readFile(file);response.writeHead(200,{'Content-Type':file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.svg')?'image/svg+xml':'text/html'});response.end(data);}
  catch {response.writeHead(404);response.end();}
});
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
let browser;
try {
  // The dashboard may miss a complete run while hidden. Equal counters must not mask a new report.
  for (const type of [chromium, firefox]) {
    const instance = await type.launch({headless: true});
    try {
      const view = await instance.newPage({locale: 'en-US'});
      await view.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
      await view.addInitScript(() => {
        window.fixturePhase = location.hash.slice(1);
        window.run = 1;
        window.reviews = 0;
        window.starts = [];
        window.browser = {runtime: {async sendMessage(message) {
          if (message.type === 'FFC_STATUS' && window.summaryState) return {ok: true, state: window.summaryState};
          if (message.type === 'FFC_STATUS' && window.fixturePhase === 'slow') {
            await new Promise(resolve => { window.releaseStatus = resolve; });
            window.fixturePhase = 'idle';
          }
          if (message.type === 'FFC_START') {
            window.starts.push([message.scope, message.filters]);
            return {ok: true};
          }
          if (message.type === 'FFC_RESUME') window.fixturePhase = 'collecting';
          if (message.type === 'FFC_PAUSE') window.fixturePhase = 'paused';
          if (window.fixturePhase && ['FFC_STATUS', 'FFC_RESUME', 'FFC_PAUSE'].includes(message.type)) {
            return {ok: true, state: {phase: window.fixturePhase, scope: 'quixel', runId: window.fixturePhase === 'idle' ? null : 5, filters: null, total: 1, pending: 1}};
          }
          if (message.type === 'FFC_STATUS') return {ok: true, state: {phase: 'complete', scope: 'quixel',
            runId: window.run, filters: [window.run === 1 ? 'material' : 'decal'], total: 1, skipped: 1}};
          if (message.type === 'FFC_REVIEW') {
            window.reviews++;
            return {ok: true, report: {records: [{title: 'Fixture ' + window.run, status: 'skipped', reason: 'NO_FREE_OFFER'}]}};
          }
          throw Error('Unexpected dashboard command');
        }}};
      });
      await view.goto('http://127.0.0.1:' + server.address().port + '/dashboard/index.html');
      for (const run of [1, 2, 3]) {
        await view.evaluate(id => {
          window.run = id;
          document.dispatchEvent(new Event('visibilitychange'));
        }, run);
        await view.waitForFunction(id => document.querySelector('#review-list').textContent.includes('Fixture ' + id), run);
        assert.equal(await view.locator('#filter-summary').textContent(), run === 1 ? 'Material & Textures' : 'Decals');
      }
      await view.evaluate(async () => {
        const {render} = await import('/dashboard/app.js');
        document.querySelector('input[value="brush"]').click();
        render({phase: 'complete', scope: 'quixel', runId: 3, filters: ['decal'], total: 1, skipped: 1});
      });
      assert.equal(await view.locator('input[value="brush"]').isChecked(), true);
      assert.equal(await view.evaluate(() => window.reviews), 3);
      await view.locator('#filter-picker summary').click();
      const choose = scope => view.locator('input[name=scope][value="' + scope + '"]').check();
      const product = value => view.locator('input[name=product][value="' + value + '"]');
      const start = () => view.locator('#primary-action').click();
      await product('decal').uncheck();
      await view.locator('[aria-controls="categories-3d-model"]').click();
      const characters = '3d-model/characters-creatures';
      await product(characters).check();
      await choose('metahuman');
      assert.equal(await product(characters).isChecked(), true);
      assert.equal(await product('brush').count(), 0);
      await start();
      await product('animation').check();
      await choose('quixel');
      await start();
      await choose('metahuman');
      await start();
      await choose('quixel');
      await view.locator('[aria-controls="categories-3d-model"]').click();
      await product(characters).uncheck();
      await choose('uefn');
      assert.equal(await product('*').isChecked(), false);
      assert.equal(await view.locator('#primary-action').isDisabled(), true);
      await product('*').check();
      await choose('quixel');
      await start();
      await choose('uefn');
      await start();
      assert.deepEqual(await view.evaluate(() => window.starts), [
        ['metahuman', [characters]], ['quixel', ['brush', characters]],
        ['metahuman', [characters, 'animation']], ['quixel', ['brush']], ['uefn', null]
      ]);
      console.log(type.name(), 'PASS: compatible first selection, independent drafts and no automatic widening');
      const emptyDisplay = await view.evaluate(async () => {
        const {render} = await import('/dashboard/app.js');
        render({phase: 'complete', runId: 4, scope: 'uefn', filters: ['audio'], total: 0});
        return [document.querySelector('#progress').value, document.querySelector('#progress-detail').textContent];
      });
      assert.deepEqual(emptyDisplay, [100, 'No resources to process']);
      await view.evaluate(() => {
        window.starts = [];
        window.fixturePhase = 'paused';
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await view.locator('#new-search').waitFor({state: 'visible'});
      const expected = [];
      for (const [scope, key] of [['uefn', 'audio'], ['metahuman', 'animation'], ['unreal-engine', 'ui'], ['all', 'brush'], ['quixel', 'decal']]) {
        await choose(scope);
        await product('*').check();
        await product(key).check();
        await start(); // Resume must always display the original Quixel checkpoint.
        assert.equal(await view.locator('input[value="quixel"]').isChecked(), true);
        assert.equal(await product('*').isChecked(), true);
        await start(); // Pause, then return to the prepared selection.
        assert.equal(await view.locator('input[value="' + scope + '"]').isChecked(), true);
        assert.equal(await product(key).isChecked(), true);
        assert.equal(await product('*').isChecked(), false);
        view.once('dialog', dialog => dialog.accept());
        await view.locator('#new-search').click();
        expected.push([scope, [key]]);
      }
      assert.deepEqual(await view.evaluate(() => window.starts), expected);
      console.log(type.name(), 'PASS: prepared filter payloads survive resume and pause in all five scopes');
      console.log(type.name(), 'PASS: new reports with identical counts, stable draft during polling');
      const reload = async phase => {
        await view.evaluate(value => { location.hash = value; }, phase);
        await view.reload();
        await view.waitForFunction(() => !document.querySelector('#primary-action').disabled ||
          document.querySelector('#filter-count').textContent === '0');
        await view.evaluate(() => { document.querySelector('#filter-picker').open = true; });
      };
      await view.evaluate(() => sessionStorage.clear());
      await reload('idle');
      assert.equal(await view.locator('#run-summary').isVisible(), false);
      await product('brush').check();
      await choose('uefn');
      await reload('idle');
      assert.equal(await view.locator('input[value="uefn"]').isChecked(), true);
      assert.equal(await view.locator('#primary-action').isDisabled(), true);
      await product('audio').check();
      await reload('idle');
      assert.equal(await product('audio').isChecked(), true);
      await start();
      await choose('quixel');
      assert.equal(await product('brush').isChecked(), true);
      await start();
      assert.deepEqual(await view.evaluate(() => window.starts), [['uefn', ['audio']], ['quixel', ['brush']]]);
      await choose('uefn');
      await view.evaluate(() => { location.hash = 'slow'; });
      await view.reload();
      await view.waitForFunction(() => Boolean(window.releaseStatus));
      assert.equal(await view.locator('input[value="metahuman"]').isDisabled(), true);
      assert.equal(await product('*').isDisabled(), true);
      await view.evaluate(() => {
        document.querySelector('input[value="metahuman"]').click();
        window.releaseStatus();
      });
      await view.waitForFunction(() => !document.querySelector('#scope-fieldset').disabled);
      assert.equal(await product('audio').isChecked(), true);
      console.log(type.name(), 'PASS: slow initial status protects saved choices');
      await reload('paused');
      assert.equal(await product('*').isChecked(), true); // New run replaces the original Quixel draft.
      await reload('paused');
      await choose('uefn');
      assert.equal(await product('audio').isChecked(), true);
      await choose('quixel');
      await choose('metahuman');
      await view.locator('[aria-controls="categories-3d-model"]').click();
      await product(characters).check();
      await reload('paused');
      assert.equal(await product(characters).isChecked(), true);
      assert.equal(await view.locator('#run-scope').textContent(), 'Quixel');
      assert.equal(await view.locator('#run-filters').textContent(), 'All products');
      await start();
      assert.equal(await view.locator('input[value="quixel"]').isChecked(), true);
      assert.equal(await product('*').isChecked(), true);
      await reload('collecting');
      assert.equal(await view.locator('input[value="quixel"]').isChecked(), true);
      assert.equal(await product('*').isChecked(), true);
      await start();
      assert.equal(await product(characters).isChecked(), true);
      await view.evaluate(() => {
        window.fixturePhase = '';
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await view.waitForFunction(() => document.querySelector('#review-list').textContent.includes('Fixture 1'));
      await reload('');
      assert.equal(await product('material').isChecked(), true);
      await choose('uefn');
      assert.equal(await product('audio').isChecked(), true);
      console.log(type.name(), 'PASS: new runs preserve other catalogues across reloads');
      await product('*').check();
      await reload('');
      assert.equal(await view.locator('input[value="uefn"]').isChecked(), true);
      assert.equal(await product('*').isChecked(), true);
      await view.evaluate(() => {
        const key = 'ffc.filterDrafts.v1';
        const draft = JSON.parse(sessionStorage.getItem(key));
        draft.choices.uefn = ['removed-product'];
        sessionStorage.setItem(key, JSON.stringify(draft));
      });
      await reload('');
      assert.equal(await product('*').isChecked(), false);
      assert.equal(await view.locator('#primary-action').isDisabled(), true);
      console.log(type.name(), 'PASS: reload preserves empty and multi-catalogue drafts without overriding resume');
      const showRun = async state => view.evaluate(async state => {
        window.summaryState = state;
        (await import('/dashboard/app.js')).render(state);
      }, state);
      const paused = {phase: 'paused', scope: 'quixel', filters: ['decal'], runId: 12, pending: 1, total: 1};
      await showRun(paused);
      await choose('uefn');
      await product('*').check();
      await product('audio').check();
      assert.equal(await view.locator('#filter-summary').textContent(), 'Audio');
      assert.equal(await view.locator('#run-summary').isVisible(), true);
      assert.equal(await view.locator('#run-scope').textContent(), 'Quixel');
      assert.equal(await view.locator('#run-filters').textContent(), 'Decals');
      await view.locator('#locale').selectOption('fr');
      assert.equal(await view.locator('#run-filters').textContent(), 'Décalcomanies');
      await view.setViewportSize({width: 360, height: 800});
      for (const phase of ['scanning', 'waiting', 'collecting', 'paused', 'stopped', 'error', 'complete']) {
        await showRun({...paused, phase, runId: 13, scope: 'metahuman', filters: [characters, 'animation']});
        assert.equal(await view.locator('#run-summary').isVisible(), true);
        assert.equal(await view.locator('#run-scope').textContent(), 'MetaHuman');
        assert.match(await view.locator('#run-filters').textContent(), /3D › Personnages et créatures · Animations/);
        assert.equal(await view.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      }
      for (const phase of ['scanning', 'waiting', 'paused', 'stopped', 'error']) {
        await showRun({...paused, phase, checkingReplacement: true, scope: 'all', filters: null,
          retainedSelection: {scope: 'quixel', filters: ['decal']}, total: 3, confirmed: 1, skipped: 1});
        assert.equal(await view.locator('#run-scope-label').textContent(), 'Bilan conservé');
        assert.equal(await view.locator('#run-scope').textContent(), 'Quixel');
        assert.equal(await view.locator('#run-filters').textContent(), 'Décalcomanies');
        assert.equal(await view.locator('#replacement-scope').textContent(), 'Tous les gratuits');
        assert.equal(await view.locator('#replacement-filters').textContent(), 'Tous les produits');
        assert.match(await view.locator('#progress-detail').textContent(), /^Bilan conservé · 2 \/ 3/);
        assert.equal(await view.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      }
      for (const completed of [true, false]) {
        await showRun({...paused, phase: 'error', lastError: 'ACCOUNT_CHANGED', checkingReplacement: true,
          retainedSelection: {scope: 'uefn', filters: ['audio'], completed}, total: 0, pending: 0});
        assert.equal(await view.locator('#progress').evaluate(el => el.value), completed ? 100 : 0);
        assert.equal(await view.locator('#progress-detail').textContent(),
          completed ? 'Bilan conservé · 100 % · Aucune ressource à traiter' : 'Bilan conservé · 0 / 0 traitées');
        assert.equal(await view.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      }
      await showRun({...paused, runId: 14, phase: 'collecting', scope: 'all', filters: null});
      assert.equal(await view.locator('#replacement-summary').isVisible(), false);
      assert.equal(await view.locator('#run-scope').textContent(), 'Tous les gratuits');
      assert.equal(await view.locator('#percentage').isVisible(), true);
      console.log(type.name(), 'PASS: collection summary follows the checkpoint across phases, locale changes and draft edits');
    } finally { await instance.close(); }
  }
  browser=await firefox.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844},locale:'en-US',colorScheme:'dark'});
  await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  await page.goto(`http://127.0.0.1:${server.address().port}/dashboard/index.html`);
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  assert.equal(await page.locator('#primary-label').textContent(), 'Start collecting');
  const proof=await page.evaluate(async()=>{
    await import('/core/policy.js');await import('/core/store.js');
    const store=new FFC.IndexedDbStore({name:'ffc-firefox-smoke'});await store.init();
    await store.commit({version:1},[],{expectedRevision:0});const revision=(await store.loadMeta()).revision;store.close();
    return {revision,overflow:document.documentElement.scrollWidth>innerWidth,scheme:getComputedStyle(document.documentElement).colorScheme};
  });
  assert.deepEqual(proof,{revision:1,overflow:false,scheme:'dark'});
  assert.deepEqual(await page.evaluate(nativeStoreV2Proof,{seller}), expectedStoreV2);
  console.log('PASS: native Firefox IndexedDB v1→v2 migration, due-work priorities, paginated nonowned review without owned full scans');
  await page.screenshot({path:join(scratch,'firefox-mobile.png'),fullPage:true});
  await checkFilters(page);
  await checkScanWait(page);
  const progress = await page.evaluate(async () => {
    const {render} = await import('/dashboard/app.js');
    const state = {phase: 'scanning', scope: 'all', scanned: 48388, pending: 48388,
      scan: {scope: 'all', expected: 48408, unique: 24000, pages: 1000, restarts: 1, restartReason: 'SCAN_TOTAL_CHANGED'}};
    render(state);
    const detail = document.querySelector('#progress-detail').textContent;
    const percent = document.querySelector('#progress').value;
    const reason = document.querySelector('#status-description').textContent;
    const overflow = document.documentElement.scrollWidth > innerWidth;
    render({...state, lastUpdated: Date.now() - 121000});
    return {detail, percent, reason, overflow, warning: document.querySelector('#status-title').textContent};
  });
  assert.match(progress.detail, /24,000 \/ 48,408/);
  assert.match(progress.reason, /1\/3.*size changed/);
  assert.match(progress.warning, /No activity/);
  assert.equal(progress.percent, 49);
  assert.equal(progress.overflow, false);
  console.log('PASS: real Firefox dashboard responsive layout, scan retry, inactivity and native IndexedDB');
} finally {await browser?.close();await new Promise(resolve=>server.close(resolve));}
