import assert from 'node:assert/strict';
import { chromium, firefox } from 'playwright';
import { resolve } from 'node:path';

// Real IndexedDB and collector, synthetic transport and clock. No external traffic.
async function largeCatalog() {
  const size = 48408, seller = '11111111-1111-4111-a111-111111111111';
  const uid = n => '00000000-0000-4000-a000-' + String(n).padStart(12, '0');
  let now = Date.now(), summaries = 0, posts = 0, resumed = false, snapshot = false;
  const ok = json => ({status: 200, json});
  const transport = {async request({path, method}) {
    const {pathname, searchParams: params} = new URL(path, location.origin);
    if (pathname === '/i/users/me') return ok({uid: 'fixture', isAnonymous: false});
    if (pathname === '/i/listings/search') {
      const total = params.has('seller') ? 0 : size;
      if (params.has('count')) {
        const docCount = total && ++summaries === 1 ? 48388 : total;
        return ok({aggregations: {listingType: {othersCount: 0, buckets: {all: {docCount}}}}});
      }
      const offset = Number(params.get('cursor')), end = Math.min(total, offset + 24);
      return ok({results: Array.from({length: end - offset}, (_, i) =>
        ({uid: uid(offset + i + 1), user: {uid: seller}, title: 'Fixture'})),
        cursors: {next: end < total ? String(end) : null}});
    }
    const ownership = id => {
      const acquired = id !== uid(size) || posts > 0;
      return {uid: id, acquired, ownership: acquired ? [{slug: 'personal'}] : []};
    };
    if (pathname === '/i/users/me/listings-states') return ok(params.getAll('listing_ids').map(ownership));
    if (pathname === '/i/users/me/listings-states/' + uid(size)) return ok(ownership(uid(size)));
    if (pathname === '/i/listings/' + uid(size)) return ok({uid: uid(size), user: {uid: seller},
      licenses: [{slug: 'personal', offerId: '0123456789abcdef0123456789abcdef', priceTier: {price: 0, currencyCode: 'EUR'}}]});
    if (method === 'POST' && pathname === '/i/listings/' + uid(size) + '/add-to-library') { posts++; return ok(null); }
    throw Error('Unexpected request');
  }};
  let store, engine;
  async function open() {
    store = new FFC.IndexedDbStore({name: 'large-catalog'});
    engine = new FFC.Collector({store, transport, now: () => now, wait: async delay => { now += delay; }});
    await engine.init();
  }
  await open();
  let state = await engine.start('all');
  for (let tick = 0; tick < 14000 && state.state === 'running'; tick++) {
    now = Math.max(now, state.nextRunAt);
    state = await engine.tick();
    const scan = state.scans[1];
    if (scan.complete && !resumed) {
      store.close();
      await open();
      state = engine.status();
      resumed = true;
      snapshot = state.counts.total === size && state.scans[1].unique === size &&
        state.scans[1].expected === 48388 && state.scans[1].expectedAfter === size &&
        state.scans[1].restarts === 0 && posts === 0;
    }
  }
  store.close();
  return {state: state.state, error: state.error, snapshot, summaries, posts, added: state.counts.added,
    owned: state.counts.alreadyOwned, pending: state.counts.pending, pages: state.scans[1].pages};
}

async function resumeProof() {
  const results = [];
  for (const mode of ['confirm', 'state-before', 'pause', 'stop', 'manual', 'sleep', 'removed', 'sleep-before-add', 'sleep-after-add']) {
    const doubleSleep = mode === 'sleep-before-add' || mode === 'sleep-after-add';
    let interruptRead = false, interruptAccount = false;
    let now = Date.now(), account = 'A', price = 0, posts = 0, owned = mode === 'removed', engine, db;
    const uid = '00000000-0000-4000-a000-000000000001';
    const item = {uid, title: 'Fixture', user: {uid: FFC.policy.QU}, listingType: 'material', category: {path: 'organic'}};
    const ok = json => ({status: 200, json});
    const transport = {async request({path, method}) {
      if (path === '/i/users/me') {
        if (interruptAccount) {
          interruptAccount = false;
          now += 31000;
          owned = !owned;
        }
        return ok({uid: account, isAnonymous: false});
      }
      if (path.includes('count=0')) return ok({aggregations: {listingType: {othersCount: 0, buckets: {all: {docCount: 1}}}}});
      if (path.startsWith('/i/listings/search')) return ok({results: [item], cursors: {next: null}});
      if (path.includes('listings-states')) {
        if (interruptRead && path.endsWith('/' + uid)) {
          interruptRead = false;
          interruptAccount = true;
        }
        const row = {uid, acquired: owned, ownership: owned ? [{slug: 'personal'}] : []};
        return ok(path.includes('?') ? [row] : row);
      }
      if (method === 'POST') { posts++; if (mode === 'removed' || mode === 'sleep-before-add') owned = true; return ok(null); }
      if (path === '/i/listings/' + uid) return ok({...item,
        licenses: [{slug: 'personal', offerId: '0123456789abcdef0123456789abcdef', priceTier: {price}}]});
      throw Error('Unexpected request');
    }};
    async function open() {
      db = new FFC.IndexedDbStore({name: mode});
      engine = new FFC.Collector({store: db, transport, now: () => now, wait: async t => {now += t;}});
      await engine.init();
    }
    async function tick() { now = Math.max(now, engine.status().nextRunAt); return engine.tick(); }
    await open(); await engine.start('quixel', ['material/organic']);
    const swap = ['confirm', 'state-before'].includes(mode);
    const target = swap ? mode : mode === 'removed' ? 'claim-auth-after'
      : mode === 'sleep-after-add' ? 'confirm-auth-after' : 'write';
    for (let i = 0; i < 30 && engine.meta.step !== target; i++) await tick();
    if (engine.meta.step !== target) throw Error('Fixture did not reach ' + target);
    if (doubleSleep) {
      now += 60000;
      owned = mode === 'sleep-before-add';
      interruptRead = true;
      const expired = await tick();
      if (expired.retryReason !== 'VALIDATION_EXPIRED' || expired.counts.added || expired.counts.alreadyOwned ||
          expired.counts.failed || expired.counts.verifying !== posts) throw Error('Expired ownership result accepted');
      db.close();
      await open();
    } else if (swap) {
      account = 'B'; owned = true; await tick();
      if ((await tick()).error !== 'ACCOUNT_CHANGED') throw Error('Expected account interruption');
      owned = false; account = 'A'; price = 29;
    } else if (mode === 'sleep' || mode === 'removed') {
      now += 1800000;
      owned = mode === 'sleep';
    } else {
      if (mode === 'stop') await engine.stop(); else await engine.pause();
      now += 5000;
      if (mode === 'manual') owned = true; else price = 29;
    }
    if (!doubleSleep && mode !== 'sleep' && mode !== 'removed') { db.close(); await open(); await engine.resume(); }
    let state;
    for (let n = 0; n < 20; n++) {
      state = await tick();
      if (state.state !== 'running' || state.retryReason === 'ITEM_RETRY_WAIT') break;
    }
    results.push([mode, posts, state.counts.added, state.counts.alreadyOwned, state.counts.skipped, state.counts.pending]);
    db.close();
  }
  return results;
}

async function filterRecoveryProof() {
  const results = [];
  for (const mode of ['reload', 'continuous', 'missing', 'changed', 'unknown', 'external']) {
    let db, engine, now = Date.now(), details = 0, posts = 0;
    const uid = '00000000-0000-4000-a000-000000000001';
    const row = {uid, user: {uid: FFC.policy.QU}, title: 'fixture', productType: 'material', category: {path: 'organic'}};
    const ok = json => ({status: 200, json});
    const transport = {async request({path, method}) {
      if (path === '/i/users/me') return ok({uid: 'A', isAnonymous: false});
      if (path.includes('count=0')) return ok({aggregations: {listingType: {othersCount: 0, buckets: {all: {docCount: 1}}}}});
      if (path.startsWith('/i/listings/search')) {
        const partial = mode === 'missing' || mode === 'unknown';
        return ok({results: [partial ? {...row, category: null} : row], cursors: {next: null}});
      }
      if (path.includes('listings-states')) {
        const acquired = (mode === 'missing' && posts > 0) || (mode === 'external' && details > 0);
        const state = {uid, acquired, ownership: acquired ? [{slug: 'personal'}] : []};
        return ok(path.includes('?') ? [state] : state);
      }
      if (method === 'POST') { posts++; return {status: mode === 'missing' ? 200 : 500, json: null}; }
      if (path === '/i/listings/' + uid) {
        details++;
        if (mode === 'external' && details === 1) return {status: 429, retryAfter: '1800'};
        if (mode === 'reload' || mode === 'continuous') return {status: 503, retryAfter: '600'};
        return ok({...row, productType: posts ? 'audio' : 'material', category: mode === 'unknown' ? null : row.category,
          licenses: [{slug: 'personal', offerId: 'a'.repeat(32), priceTier: {price: 0}}]});
      }
      throw Error('unexpected request');
    }};
    async function open() {
      db = new FFC.IndexedDbStore({name: 'filter-' + mode});
      engine = new FFC.Collector({store: db, transport, now: () => now, wait: async t => { now += t; }});
      await engine.init();
    }
    await open();
    await engine.start('quixel', ['material/organic']);
    for (let i = 0; i < 100 && details < 10; i++) {
      now = Math.max(now, engine.status().nextRunAt);
      const s = await engine.tick();
      if (s.state !== 'running') break;
      if (mode === 'reload' && s.cooldownUntil > now) { db.close(); await open(); }
    }
    const s = engine.status();
    if (mode === 'external' && s.counts.alreadyOwned !== 1) throw Error('Stale ownership after cooldown');
    results.push([mode, details, posts, s.state, s.retryAttempts, s.error, s.counts.failed, s.counts.added, s.counts.skipped]);
    db.close();
  }
  return results;
}

await Promise.all([chromium, firefox].map(async type => {
  const browser = await type.launch({headless: true});
  try {
    const page = await browser.newPage();
    await page.route('**/*', route => route.fulfill({contentType: 'text/html', body: '<title>Fixture</title>'}));
    await page.goto('https://fixture.invalid/');
    for (const file of ['policy', 'store', 'collector']) await page.addScriptTag({path: resolve('extension/core', file + '.js')});
    assert.deepEqual(await page.evaluate(resumeProof), [
      ['confirm', 1, 0, 0, 0, 1], ['state-before', 0, 0, 0, 1, 0],
      ['pause', 0, 0, 0, 1, 0], ['stop', 0, 0, 0, 1, 0], ['manual', 0, 0, 1, 0, 0], ['sleep', 0, 0, 1, 0, 0], ['removed', 1, 1, 0, 0, 0],
      ['sleep-before-add', 1, 1, 0, 0, 0], ['sleep-after-add', 1, 1, 0, 0, 0]
    ]);
    console.log(type.name(), 'PASS: resumed identity, price and ownership checks in IndexedDB');
    assert.deepEqual(await page.evaluate(filterRecoveryProof), [
      ['reload', 7, 0, 'blocked', 6, 'RETRY_EXHAUSTED_HTTP_503', 0, 0, 0],
      ['continuous', 7, 0, 'blocked', 6, 'RETRY_EXHAUSTED_HTTP_503', 0, 0, 0],
      ['missing', 2, 1, 'completed', 0, null, 0, 1, 0],
      ['changed', 2, 1, 'blocked', 0, 'UNRESOLVED_ITEMS', 1, 0, 0],
      ['unknown', 1, 0, 'completed', 0, null, 0, 0, 1],
      ['external', 1, 0, 'completed', 0, null, 0, 0, 0]
    ]);
    console.log(type.name(), 'PASS: filter recovery and bounded retries in IndexedDB');
    const result = await page.evaluate(largeCatalog);
    console.log(type.name(), result);
    assert.deepEqual(result, {state: 'completed', error: null, snapshot: true, summaries: 2, posts: 1, added: 1, owned: 48407, pending: 0, pages: 2017});
  } finally { await browser.close(); }
}));
