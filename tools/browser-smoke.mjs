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
const offerId = 'e6efacc62f0944aabbaaee03df960d78';
let owned = false, writes = 0;
const html = '<!doctype html><meta charset="utf-8"><title>Local Fab fixture — no real account</title><p>Isolated test fixture</p>';
const json = value => ({ status: 200, contentType: 'application/json', body: JSON.stringify(value) });
let context;
try {
  context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium', headless: true,
    args: [`--disable-extensions-except=${join(root, 'dist/chromium')}`, `--load-extension=${join(root, 'dist/chromium')}`]
  });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.protocol === 'chrome-extension:') return route.continue();
    if (url.origin !== 'https://www.fab.com') return route.abort();
    if (!url.pathname.startsWith('/i/')) return route.fulfill({ status: 200, contentType: 'text/html', body: html });
    if (url.pathname === '/i/users/me') return route.fulfill(json({uid: 'synthetic-smoke-account', isAnonymous: false}));
    if (url.pathname === '/i/listings/search') {
      if (url.searchParams.get('count') === '0') return route.fulfill(json({aggregations: {listingType: {othersCount: 0, buckets: {'3d-model': {docCount: 1}}}}, results: [], cursors: {next: null}}));
      return route.fulfill(json({results: [{uid, title: 'Synthetic free test asset', user: {uid: seller}, startingPrice: {price: 0}}], cursors: {next: null}}));
    }
    if (url.pathname === '/i/users/me/listings-states' || url.pathname === '/i/users/me/listings-states/'+uid) {
      const state = {uid, acquired: owned, ownership: owned ? [{slug: 'personal'}] : null};
      return route.fulfill(json(url.search ? [state] : state));
    }
    if (url.pathname === '/i/listings/'+uid) return route.fulfill(json({uid, user: {uid: seller}, licenses: [{slug: 'personal', offerId, priceTier: {price: 0, discountedPrice: null, currencyCode: 'EUR'}}]}));
    if (url.pathname === '/i/listings/'+uid+'/add-to-library') {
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
  assert.equal((await send({type: 'FFC_STATUS'})).state.phase, 'idle');
  await mkdir(join(root, 'docs/images'), {recursive: true});
  await dashboard.setViewportSize({width: 1365, height: 980});
  await dashboard.screenshot({path: join(root, 'docs/images/dashboard.png'), fullPage: true});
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
  assert.equal(state.confirmed, 1); assert.equal(writes, 1);
  const report = (await send({type: 'FFC_EXPORT'})).report;
  assert.equal(report.records.length, 1);
  assert.equal(report.records[0].status, 'added');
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
  console.log('PASS: real Chromium MV3 extension, mock-only complete acquisition, privacy, IndexedDB reload/index/CAS');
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
  browser=await firefox.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.goto(`http://127.0.0.1:${server.address().port}/dashboard/index.html`);
  const proof=await page.evaluate(async()=>{
    await import('/core/policy.js');await import('/core/store.js');
    const store=new FFC.IndexedDbStore({name:'ffc-firefox-smoke'});await store.init();
    await store.commit({version:1},[],{expectedRevision:0});const revision=(await store.loadMeta()).revision;store.close();
    return {revision,overflow:document.documentElement.scrollWidth>innerWidth};
  });
  assert.deepEqual(proof,{revision:1,overflow:false});
  await page.screenshot({path:join(scratch,'firefox-mobile.png'),fullPage:true});
  console.log('PASS: real Firefox dashboard responsive layout and native IndexedDB');
} finally {await browser?.close();await new Promise(resolve=>server.close(resolve));}
