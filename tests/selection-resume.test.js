import test from 'node:test';
import assert from 'node:assert/strict';
import {harness, loadCore, QU, OTHER, uid} from './helpers/core-harness.js';

const row = (n, listingType, path, channels = [], seller = OTHER) =>
  ({uid: uid(n), title: 'Identical title', user: {uid: seller}, listingType, category: {path}, channels});

test('account mismatch invalidates both batch ownership and post confirmation across reload', async () => {
  for (const step of ['state-before', 'confirm']) for (const owned of [false, true]) {
    const h = await harness().init();
    const account = h.data.account;
    await h.runUntil(() => h.collector.meta.step === step);
    h.data.account = 'B';
    if (owned) h.data.owned.clear(); else h.data.owned.add(uid(1));
    await h.tick(); await h.tick();
    assert.equal(h.collector.status().error, 'ACCOUNT_CHANGED');
    if (owned) h.data.owned.add(uid(1)); else h.data.owned.clear();
    h.data.account = account;
    const before = h.data.calls.length;
    await h.restart(); await h.collector.resume();
    await h.runUntil(s => s.state !== 'running' || s.retryReason === 'ITEM_RETRY_WAIT');
    const reads = h.data.calls.slice(before);
    assert.equal(reads[0].path, '/i/users/me');
    assert.match(reads[1].path, /^\/i\/users\/me\/listings-states/);
    const counts = h.collector.status().counts;
    if (step === 'confirm') {
      assert.equal(counts.added, Number(owned));
      assert.equal(counts.pending, Number(!owned));
      assert.equal(h.data.posts.length, 1);
    } else {
      assert.equal(counts.alreadyOwned, Number(owned));
      assert.equal(h.data.posts.length, Number(!owned));
    }
  }
});

test('after pause, stop or automatic worker recovery a five-second-old free price is discarded', async () => {
  for (const action of ['pause', 'stop', 'reload']) {
    const h = await harness().init();
    await h.runUntil(() => h.collector.meta.step === 'write');
    if (action !== 'reload') await h.collector[action]();
    h.advance(5000); h.data.price = 29;
    await h.restart();
    if (action !== 'reload') await h.collector.resume();
    await h.runUntil(s => s.state === 'completed');
    assert.equal(h.data.posts.length, 0);
    assert.equal(h.data.calls.filter(c => c.path === '/i/listings/' + uid(1)).length, 2);
    assert.equal(h.collector.status().counts.skipped, 1);
  }
});

test('an acquisition outside the extension during a pause invalidates the remaining batch', async () => {
  const h = await harness({catalog: [1,2,3].map(n => row(n, 'material', 'organic', [], QU))}).init();
  await h.runUntil(s => s.counts.added === 1);
  await h.collector.pause(); h.advance(86400000);
  h.data.owned.add(uid(2));
  await h.collector.resume();
  await h.runUntil(s => s.state === 'completed');
  assert.equal(h.collector.status().counts.alreadyOwned, 1);
  assert.deepEqual(h.data.posts, [uid(1),uid(3)]);
});

test('channel and category filters survive pagination, pause and restart and never select other channels', async () => {
  for (const [scope, type, path] of [['metahuman','3d-model','characters-creatures'],['unreal-engine','tool-and-plugin','engine-tools'],['uefn','audio','music']]) {
    const catalog = [row(1,type,path), row(2,type,path + '/nested',[scope]), row(3,'material','variety',[scope])];
    const filters = [type + '/' + path];
    const h = await harness({catalog, pageSize: 1}).init(scope, filters);
    await h.runUntil(s => s.scans[0].pages === 1);
    await h.collector.stop(); await h.restart(); await h.collector.resume();
    const s = await h.runUntil(s => s.state === 'completed');
    assert.equal(s.scans[0].unique, 2);
    assert.deepEqual([...s.filters], filters);
    assert.equal(s.counts.total, 1);
    assert.deepEqual(h.data.posts, [uid(2)]);
    const searches = h.data.calls.filter(c => c.path.startsWith('/i/listings/search'));
    assert.equal(searches.length, 4);
    for (const r of searches) {
      const params = new URLSearchParams(r.path.split('?')[1]);
      assert.equal(params.get('channels'), scope);
      assert.equal(params.get('is_free'), '1');
      assert.equal(params.has('seller'), false);
    }
    assert.equal((await h.collector.exportReport()).records.length, 1);
  }
});

test('mixed Quixel selection filters by product and root, with a final detail check', async () => {
  const catalog = [row(1,'material','organic',[],QU),row(2,'decal','damage-grunge',[],QU),
    row(3,'brush','damage-grunge',[],QU), row(4,'3d-model','nature-plants/trees',[],QU),
    row(5,'3d-model','buildings-architecture',[],QU)];
  const h = await harness({catalog}).init('quixel', ['material','brush','3d-model/nature-plants']);
  await h.runUntil(s => s.scans[0].complete);
  h.data.catalog[2].listingType = 'decal';
  await h.runUntil(s => s.state === 'completed');
  assert.deepEqual(h.data.posts,[uid(1),uid(4)]);
  assert.equal(h.collector.status().counts.total,3);
  assert.equal((await h.collector.reviewReport()).records[0].reason,'CATEGORY_CHANGED');
  await h.collector.start('all',['decal']);
  await h.runUntil(s => s.state === 'completed');
  assert.deepEqual(h.data.posts,[uid(1),uid(4),uid(2),uid(3)]);
  assert.equal(h.collector.status().counts.total,2);
});

test('empty or invalid selections and unknown channels cannot broaden a search', async () => {
  const h = harness(); await h.collector.init();
  for (const filters of [[],['unknown'],['brush'],['3d-model/missing'],['material','material']]) {
    await assert.rejects(h.collector.start('uefn',filters),/SCOPE_INVALID/);
  }
  await assert.rejects(h.collector.start('unknown'),/SCOPE_INVALID/);
  assert.equal(h.data.calls.length,0);
  const base = '/i/listings/search?is_free=1&sort_by=-firstPublishedAt&channels=';
  for (const suffix of ['unknown','uefn&channels=metahuman','uefn&seller=Quixel+Megascans']) {
    assert.equal(h.FFC.policy.validRequest({path:base+suffix}),false);
  }
});

test('automatic worker restarts preserve the failing read budget and the final 503 deadline', async () => {
  for (const status of [500, 503]) {
    let calls = 0;
    const h = await harness({intercept: r => {
      if (r.path === '/i/listings/' + uid(1) && ++calls <= 7) return {status, retryAfter: '900'};
    }}).init();
    for (let i = 0; i < 100; i++) {
      const s = await h.tick();
      if (s.state !== 'running') break;
      if (s.retryUntil > h.now()) await h.restart();
    }
    assert.equal(h.collector.status().error, 'RETRY_EXHAUSTED_HTTP_' + status);
    assert.equal(calls, 7);
    assert.equal(h.data.posts.length, 0);
    await h.restart();
    await h.collector.resume();
    if (status === 503) {
      const before = h.data.calls.length;
      h.advance(899999);
      await h.collector.tick();
      assert.equal(h.data.calls.length, before);
    }
    await h.runUntil(s => s.state === 'completed');
    assert.equal(calls, 8);
    assert.deepEqual(h.data.posts, [uid(1)]);
  }
});

test('sparse search data is resolved before ownership, with a fresh price check before adding', async () => {
  for (const outcome of ['match', 'outside', 'unknown', 'owned']) {
    const item = row(1, 'material', 'organic/wood', [], QU);
    const h = await harness({catalog: [{...item, listingType: undefined, category: null}]}).init('quixel', ['material/organic']);
    await h.runUntil(s => s.scans[0].complete);
    if (outcome === 'owned') h.data.owned.add(item.uid);
    if (outcome === 'outside') item.category = {path: 'damage-grunge'};
    if (outcome === 'unknown') item.category = null;
    h.data.catalog[0] = item;
    await h.runUntil(() => h.collector.meta.step === 'resolve-category');
    await h.restart();
    const s = await h.runUntil(s => s.state === 'completed');
    assert.equal(s.counts.total, outcome === 'outside' ? 0 : 1);
    assert.equal(s.counts.alreadyOwned, outcome === 'owned' ? 1 : 0);
    assert.equal(h.data.calls.filter(c => c.path === '/i/listings/' + item.uid).length, outcome === 'match' ? 2 : 1);
    assert.deepEqual(h.data.posts, outcome === 'match' ? [item.uid] : []);
    const report = await h.collector.reviewReport();
    assert.equal(report.records.length, outcome === 'unknown' ? 1 : 0);
    if (outcome === 'unknown') assert.equal(report.records[0].reason, 'CATEGORY_UNVERIFIED');
  }
});

test('an uncertain acquisition remains unresolved if its category changes or disappears', async () => {
  for (const category of [null, {path: 'damage-grunge'}]) {
    let posts = 0;
    const item = row(1, 'material', 'organic', [], QU);
    const h = await harness({catalog: [item], intercept: r => {
      if (r.method === 'POST') { posts++; return {status: 500}; }
      if (posts && r.path === '/i/listings/' + item.uid) return {status: 200, json: {...item, category}};
    }}).init('quixel', ['material/organic']);
    for (let pass = 0; pass < 2; pass++) {
      const s = await h.runUntil(s => s.state !== 'running');
      assert.equal(s.error, 'UNRESOLVED_ITEMS');
      assert.equal(s.counts.failed, 1);
      assert.equal(s.counts.skipped, 0);
      assert.equal((await h.collector.reviewReport()).records[0].reason, category ? 'CATEGORY_CHANGED' : 'CATEGORY_UNVERIFIED');
      await h.restart();
      if (pass) h.data.owned.add(item.uid);
      await h.collector.resume();
    }
    await h.runUntil(s => s.state === 'completed');
    assert.equal(posts, 1);
  }
});

test('explicit channel mismatches cannot enter the queue or reach a write', async () => {
  for (const scope of ['metahuman', 'uefn', 'unreal-engine']) {
    const other = scope === 'uefn' ? 'metahuman' : 'uefn';
    for (const mode of ['search', 'detail', 'multi', 'absent']) {
      const item = row(1, '3d-model', 'characters-creatures', [scope]);
      const h = await harness({catalog: [item], intercept: r => {
        if (mode === 'search' && r.path.startsWith('/i/listings/search') && !r.path.includes('count=0')) {
          return {status: 200, json: {results: [{...item, channels: [other]}], cursors: {next: null}}};
        }
        if (r.path === '/i/listings/' + item.uid) {
          const channels = mode === 'absent' ? undefined : mode === 'multi' ? [other, {slug: scope}] : [{slug: other}];
          return {status: 200, json: {...item, channels, licenses: [{offerId: 'a'.repeat(32), priceTier: {price: 0}}]}};
        }
      }}).init(scope, mode === 'detail' ? null : ['3d-model/characters-creatures']);
      const s = await h.runUntil(s => s.state !== 'running');
      assert.equal(s.state, 'completed');
      assert.equal(s.scans[0].unique, 1);
      assert.equal(s.counts.total, mode === 'search' ? 0 : 1);
      assert.deepEqual(h.data.posts, ['multi', 'absent'].includes(mode) ? [item.uid] : []);
      if (mode === 'detail') assert.equal((await h.collector.reviewReport()).records[0].reason, 'CHANNEL_CHANGED');
    }
  }
});

test('changed offers or channels never settle an uncertain POST, including after price expiry', async () => {
  const cases = {paid: 'NO_FREE_OFFER', promotion: 'PROMOTION_REQUIRES_SITE_FLOW',
    bundle: 'BUNDLE_REQUIRES_SITE_FLOW', channel: 'CHANNEL_CHANGED'};
  for (const [mode, reason] of Object.entries(cases)) for (const refresh of [false, true]) {
    const item = row(1, '3d-model', 'characters-creatures', ['uefn']);
    let posts = 0, changed = false;
    const h = await harness({catalog: [item], intercept: r => {
      if (r.method === 'POST') { posts++; return {status: 500}; }
      if (!changed || r.path !== '/i/listings/' + item.uid) return;
      const priceTier = mode === 'paid' ? {price: 10} : mode === 'promotion' ? {price: 10, discountedPrice: 0} : {price: 0};
      return {status: 200, json: {...item, productType: '3d-model', listingType: mode === 'bundle' ? 'bundle' : '3d-model',
        channels: mode === 'channel' ? ['metahuman'] : ['uefn'], licenses: [{offerId: 'b'.repeat(32), priceTier}]}};
    }}).init('uefn', ['3d-model']);
    await h.runUntil(s => s.retryReason === 'ITEM_RETRY_WAIT');
    if (refresh) {
      await h.runUntil(() => h.collector.meta.step === 'write');
      h.advance(11000);
    }
    changed = true;
    const s = await h.runUntil(s => s.state !== 'running');
    assert.equal(s.error, 'UNRESOLVED_ITEMS');
    assert.equal(s.counts.failed, 1);
    assert.equal(s.counts.skipped, 0);
    assert.equal((await h.collector.reviewReport()).records[0].reason, reason);
    await h.restart();
    h.data.owned.add(item.uid);
    await h.collector.resume();
    await h.runUntil(s => s.state === 'completed');
    assert.equal(posts, 1);
  }
});

test('replacement clears only the old item wait and changes the run ID after account validation', async () => {
  const h = await harness({intercept: r => r.method === 'POST' ? {status: 500} : undefined}).init();
  const prior = await h.runUntil(s => s.retryReason === 'ITEM_RETRY_WAIT');
  await h.collector.stop();
  await h.restart();
  const pending = await h.collector.start('uefn', ['audio']);
  assert.equal(pending.runId, prior.runId);
  assert.equal(pending.retryUntil, 0);
  assert.ok(pending.nextRunAt < prior.retryUntil);
  const started = await h.tick();
  assert.notEqual(started.runId, prior.runId);
  assert.equal(started.scope, 'uefn');
  await h.restart();
  assert.equal(h.collector.status().runId, started.runId);
  await h.runUntil(s => s.state === 'completed');
  assert.ok(h.now() < prior.retryUntil);
});

test('every selectable type and category includes descendants and excludes unrelated types', async () => {
  const policy = loadCore().policy;
  for (const [scope, types] of Object.entries(policy.catalogs)) {
    for (const type of types) {
      for (const root of [null, ...policy.categories(scope, type)]) {
        const key = root ? type + '/' + root : type;
        const item = row(1, type, (root || 'other') + '/child', [scope], QU);
        const catalog = [item, {...item, uid: uid(2), listingType: type === 'material' ? '3d-model' : 'material'}];
        if (root) catalog.push({...item, uid: uid(3), category: {path: 'other/child'}});
        const h = await harness({catalog}).init(scope, [key]);
        const s = await h.runUntil(s => s.state !== 'running');
        assert.equal(s.state, 'completed', scope + ' ' + key);
        assert.deepEqual(h.data.posts, [item.uid], scope + ' ' + key);
      }
    }
  }
});

test('bundle markers survive restart, sparse search, partial detail and a second catalogue pass', async () => {
  for (const mode of ['search', 'detail', 'untyped', 'unknown', 'second-pass']) {
    const item = row(1, 'bundle', 'characters-creatures', [], QU);
    if (mode === 'search') item.productType = '3d-model';
    if (mode === 'detail') delete item.listingType;
    const h = await harness({catalog: [item]}).init(mode === 'second-pass' ? 'all' : 'quixel', ['3d-model']);
    await h.runUntil(s => s.scans[0].complete);
    if (mode !== 'unknown') item.productType = '3d-model';
    if (mode !== 'detail') delete item.listingType;
    else item.listingType = 'bundle';
    if (mode === 'detail') {
      await h.runUntil(() => h.collector.meta.step === 'resolve-category');
      await h.tick();
      delete item.listingType;
    }
    await h.restart();
    const s = await h.runUntil(s => s.state !== 'running');
    assert.equal(s.state, 'completed', mode);
    assert.equal(s.counts.skipped, 1, mode);
    assert.deepEqual(h.data.posts, []);
    const [record] = (await h.collector.reviewReport()).records;
    assert.equal(record.reason, mode === 'unknown' ? 'CATEGORY_UNVERIFIED' : 'BUNDLE_REQUIRES_SITE_FLOW');
    assert.equal(record.url, 'https://www.fab.com/bundles/' + item.uid);
  }
});

test('ambiguous category and channel metadata require a consistent detail before acquisition', async () => {
  const clean = row(1, '3d-model', 'characters-creatures/people', ['uefn']);
  const conflict = {path: 'characters-creatures/people', slug: 'clothing-accessories--hats'};
  for (const mode of ['category', 'channel']) for (const outcome of ['resolved', 'unknown', 'outside', 'late']) {
    const ambiguous = mode === 'category' ? {...clean, category: conflict} : {...clean, channels: [{}]};
    let details = 0;
    const h = await harness({catalog: [clean], intercept: r => {
      if (r.path.startsWith('/i/listings/search') && !r.path.includes('count=0')) {
        return {status: 200, json: {results: [outcome === 'late' ? clean : ambiguous], cursors: {next: null}}};
      }
      if (r.path !== '/i/listings/' + clean.uid) return;
      details++;
      const outside = mode === 'category' ? {...clean, category: {path: 'clothing-accessories'}} : {...clean, channels: ['metahuman']};
      const detail = outcome === 'resolved' ? clean : outcome === 'outside' ? outside : ambiguous;
      return {status: 200, json: {...detail, licenses: [{offerId: 'a'.repeat(32), priceTier: {price: 0}}]}};
    }}).init('uefn', ['3d-model/characters-creatures']);
    const s = await h.runUntil(s => s.state !== 'running');
    assert.equal(s.state, 'completed');
    assert.equal(details, outcome === 'resolved' ? 2 : 1);
    assert.deepEqual(h.data.posts, outcome === 'resolved' ? [clean.uid] : []);
    if (outcome === 'outside') assert.equal(s.counts.total, 0);
    if (outcome === 'unknown' || outcome === 'late') {
      assert.equal((await h.collector.reviewReport()).records[0].reason, mode.toUpperCase() + '_UNVERIFIED');
    }
  }
});

test('all pairs of filters match only their own type and root, for paths and slugs', () => {
  const policy = loadCore().policy;
  for (const [scope, types] of Object.entries(policy.catalogs)) {
    const roots = types.flatMap(type => policy.categories(scope, type).map(root => [type, root]));
    const keys = [...types, ...roots.map(pair => pair.join('/'))];
    for (const [i, first] of keys.entries()) for (const second of keys.slice(i + 1)) {
      const pair = [first, second];
      assert.ok(policy.validFilters(scope, pair));
      for (const [productType, root] of roots) {
        const expected = pair.includes(productType) || pair.includes(productType + '/' + root);
        for (const category of [{path: root + '/leaf'}, {slug: root + '--leaf'}]) {
          assert.equal(policy.categoryMatch({productType, category}, pair), expected);
        }
      }
    }
  }
});

test('duplicate listings require channel proof independently of order, pagination and restart', async () => {
  for (const scope of ['metahuman', 'uefn', 'unreal-engine']) {
    const item = row(1, '3d-model', 'characters-creatures', [scope]);
    const unrelated = row(2, 'material', 'variety', [scope]);
    const incompatible = {...item, channels: [scope === 'uefn' ? 'metahuman' : 'uefn']};
    const sparse = {...item, channels: undefined};
    for (const reverse of [false, true]) for (const split of [false, true]) for (const resolved of [false, true]) {
      const pair = reverse ? [sparse, incompatible] : [incompatible, sparse];
      const h = await harness({catalog: [item, unrelated], intercept: r => {
        if (r.path.startsWith('/i/listings/search') && !r.path.includes('count=0')) {
          const second = r.path.includes('cursor=');
          const results = !split ? [...pair, unrelated] : second ? [pair[1], unrelated] : [pair[0]];
          return {status: 200, json: {results, cursors: {next: split && !second ? '1' : null}}};
        }
        if (r.path === '/i/listings/' + item.uid) return {status: 200, json: {...(resolved ? item : sparse),
          licenses: [{slug: 'personal', offerId: 'a'.repeat(32), priceTier: {price: 0}}]}};
      }}).init(scope, ['3d-model/characters-creatures']);
      await h.runUntil(s => s.scans[0].pages === 1);
      await h.restart();
      const s = await h.runUntil(s => s.state !== 'running');
      assert.equal(s.state, 'completed');
      assert.equal(s.scans[0].unique, 2);
      assert.deepEqual(h.data.posts, resolved ? [item.uid] : []);
      if (!resolved) assert.equal((await h.collector.reviewReport()).records[0].reason, 'CHANNEL_UNVERIFIED');
    }
  }
});

test('two conflicting known types require a consistent detail for the selected type', async () => {
  for (const result of ['resolved', 'conflict', 'outside']) {
    const item = {...row(1, 'audio', 'characters-creatures', [], QU), productType: '3d-model'};
    const h = await harness({catalog: [item]}).init('quixel', ['3d-model']);
    await h.runUntil(s => s.scans[0].complete);
    if (result === 'resolved') item.listingType = '3d-model';
    if (result === 'outside') item.productType = 'audio';
    const s = await h.runUntil(s => s.state !== 'running');
    assert.equal(s.state, 'completed');
    assert.equal(s.counts.total, result === 'outside' ? 0 : 1);
    assert.deepEqual(h.data.posts, result === 'resolved' ? [item.uid] : []);
    if (result === 'conflict') assert.equal((await h.collector.reviewReport()).records[0].reason, 'CATEGORY_UNVERIFIED');
  }
});

test('only known bundles can omit individual licenses without blocking later products', async () => {
  for (const bundle of [true, false]) for (const licenses of [[], undefined]) {
    const item = {...row(1, bundle ? 'bundle' : '3d-model', 'characters-creatures', [], QU), productType: '3d-model'};
    const next = row(2, '3d-model', 'characters-creatures', [], QU);
    const h = await harness({catalog: [item, next], intercept: r => r.path === '/i/listings/' + item.uid
      ? {status: 200, json: {...item, listingType: undefined, licenses}} : undefined}).init('quixel', ['3d-model']);
    const s = await h.runUntil(s => s.state !== 'running');
    assert.equal(s.state, bundle ? 'completed' : 'blocked');
    assert.deepEqual(h.data.posts, bundle ? [next.uid] : []);
    if (bundle) assert.equal((await h.collector.reviewReport()).records[0].reason, 'BUNDLE_REQUIRES_SITE_FLOW');
    else assert.equal(s.error, 'DETAIL_SCHEMA');
  }
});

test('automatic waits invalidate ownership for the whole filtered batch without a worker restart', async () => {
  for (const status of [429, 503, 500]) for (const step of ['claim-auth-after', 'detail', 'write']) {
    const catalog = [1, 2].map(n => row(n, 'material', 'organic', [], QU));
    let limited = false;
    const h = await harness({catalog, intercept: r => {
      if (!limited && r.method === 'GET' && h.collector.meta.step === step) {
        limited = true;
        return {status, retryAfter: '1800'};
      }
    }}).init('quixel', ['material/organic']);
    const wait = await h.runUntil(s => s.cooldownUntil > h.now());
    assert.equal(wait.cooldownUntil - h.now(), 1800000);
    catalog.forEach(item => h.data.owned.add(item.uid));
    const offset = h.data.calls.length;
    h.advance(1799999);
    await h.collector.tick();
    assert.equal(h.data.calls.length, offset);
    const s = await h.runUntil(s => s.state !== 'running');
    assert.equal(s.state, 'completed');
    assert.equal(s.counts.alreadyOwned, 2);
    assert.equal(s.counts.added, 0);
    assert.deepEqual(h.data.posts, []);
    assert.ok(h.data.calls.slice(offset).some(r => r.path.includes('listings-states?')));
  }
});

test('a wait during confirmation reconciles the original write and rechecks the remaining batch', async () => {
  for (const step of ['write', 'confirm-auth-before', 'confirm', 'confirm-auth-after']) {
    let limited = false;
    const catalog = [1, 2].map(n => row(n, 'material', 'organic', [], QU));
    const h = await harness({catalog, intercept: r => {
      if (!limited && (step === 'write' ? r.method === 'POST' : r.method === 'GET' && h.collector.meta.step === step)) {
        limited = true;
        return {status: 503, retryAfter: '1800'};
      }
    }}).init('quixel', ['material']);
    await h.runUntil(s => s.cooldownUntil > h.now());
    catalog.forEach(item => h.data.owned.add(item.uid));
    const s = await h.runUntil(s => s.state !== 'running');
    assert.equal(s.state, 'completed');
    assert.equal(s.counts.added, 1);
    assert.equal(s.counts.alreadyOwned, 1);
    assert.equal(h.data.calls.filter(r => r.method === 'POST').length, 1);
  }
});

test('an empty filtered report survives replacement by a different account and reload', async () => {
  const h = await harness({catalog: [row(1, 'material', 'organic', [], QU)]}).init('quixel', ['brush']);
  const original = await h.runUntil(s => s.state === 'completed');
  assert.equal(original.counts.total, 0);
  const account = h.data.account;
  h.data.account = 'other';
  await h.collector.start('uefn', ['audio']);
  await h.tick();
  await h.restart();
  const report = await h.collector.exportReport();
  assert.equal(report.status.error, 'ACCOUNT_CHANGED');
  assert.equal(report.status.runId, original.runId);
  assert.equal(report.status.retainedCompleted, true);
  assert.equal(report.status.scope, 'quixel');
  assert.deepEqual([...report.status.filters], ['brush']);
  assert.equal(report.status.scans[0].unique, 1);
  assert.equal(report.records.length, 0);
  h.data.account = account;
  await h.collector.resume();
  const next = await h.runUntil(s => s.state === 'completed');
  assert.notEqual(next.runId, original.runId);
  assert.equal(next.retainedCompleted, false);
  assert.equal(next.scope, 'uefn');
  assert.deepEqual([...next.filters], ['audio']);
});

test('a paused scan with zero results is not a finished report during account verification', async () => {
  const h = await harness({catalog: [row(1, 'material', 'organic', [], QU)]}).init('quixel', ['brush']);
  await h.runUntil(() => h.collector.meta.step === 'summary');
  await h.collector.pause();
  h.data.account = 'other';
  await h.collector.start('uefn', ['audio']);
  await h.tick();
  await h.restart();
  const state = h.collector.status();
  assert.equal(state.error, 'ACCOUNT_CHANGED');
  assert.equal(state.counts.total, 0);
  assert.equal(state.retainedCompleted, false);
});

test('bundle marker and product type work in either order without broadening the filter', async () => {
  for (const inverse of [false, true]) {
    const catalog = ['3d-model', 'material'].map((type, i) => ({
      ...row(i + 1, inverse ? type : 'bundle', i ? 'organic' : 'characters-creatures', [], QU),
      productType: inverse ? 'bundle' : type
    }));
    const h = await harness({catalog}).init('quixel', ['3d-model/characters-creatures']);
    const s = await h.runUntil(s => s.state !== 'running');
    assert.equal(s.state, 'completed');
    assert.equal(s.counts.total, 1);
    assert.equal(s.counts.skipped, 1);
    const [item] = (await h.collector.reviewReport()).records;
    assert.equal(item.reason, 'BUNDLE_REQUIRES_SITE_FLOW');
    assert.equal(item.url, 'https://www.fab.com/bundles/' + uid(1));
    assert.deepEqual(h.data.posts, []);
  }
});

test('a long running batch refreshes ownership for the remaining items in every scope', async () => {
  for (const scope of ['quixel', 'metahuman', 'uefn', 'unreal-engine', 'all']) {
    const catalog = Array.from({length: 24}, (_, i) => row(i + 1, '3d-model', 'characters-creatures', [scope], QU));
    const h = await harness({catalog}).init(scope, ['3d-model/characters-creatures']);
    await h.runUntil(s => s.counts.added === 1);
    h.data.owned.add(uid(24));
    const s = await h.runUntil(s => s.state !== 'running');
    assert.equal(s.state, 'completed', scope);
    assert.equal(s.counts.added, 23);
    assert.equal(s.counts.alreadyOwned, 1);
    assert.deepEqual(h.data.posts, catalog.slice(0, 23).map(item => item.uid));
    const batches = h.data.calls.filter(c => c.path.includes('listings-states?'));
    assert.equal(batches.length, 2);
    assert.ok(batches[1].path.includes(uid(24)));
    assert.ok(!batches[1].path.includes(uid(1)));
  }
});

test('a sleeping browser refreshes stale ownership without restarting or renewing sibling timestamps', async () => {
  for (const step of ['claim-auth-after', 'detail', 'write', 'confirm-auth-after']) {
    const catalog = [1, 2].map(n => row(n, 'material', 'organic', [], QU));
    const h = await harness({catalog}).init('quixel', ['material/organic']);
    await h.runUntil(() => h.collector.meta.step === step);
    h.advance(1800000);
    catalog.forEach(item => h.data.owned.add(item.uid));
    const offset = h.data.calls.length;
    const s = await h.runUntil(s => s.state !== 'running');
    assert.equal(s.state, 'completed', step);
    assert.equal(s.counts.alreadyOwned, step === 'confirm-auth-after' ? 1 : 2);
    assert.equal(s.counts.added, step === 'confirm-auth-after' ? 1 : 0);
    assert.equal(h.data.calls.slice(offset).some(r => r.method === 'POST'), false);
  }
});

test('stale confirmation is read again before deferring an uncertain add', async () => {
  const h = await harness({intercept: r => r.method === 'POST' ? {status: 500} : undefined}).init();
  await h.runUntil(() => h.collector.meta.step === 'confirm-auth-after');
  h.advance(30000);
  h.data.owned.add(uid(1));
  const resumedAt = h.now();
  const s = await h.runUntil(s => s.state !== 'running');
  assert.equal(s.counts.added, 1);
  assert.ok(h.now() - resumedAt < 10000);
  assert.equal(h.data.calls.filter(c => c.method === 'POST').length, 1);
});

test('ownership refresh rejects account changes and invalidates outdated prices', async () => {
  for (const mode of ['account', 'paid']) {
    const h = await harness({intercept: (r, data) => {
      if (r.path === '/i/users/me/listings-states/' + uid(1)) {
        if (mode === 'account') { data.account = 'B'; data.owned.add(uid(1)); }
        else data.price = 42;
      }
    }}).init();
    await h.runUntil(() => h.collector.meta.step === 'write');
    h.advance(30000);
    const s = await h.runUntil(s => s.state !== 'running');
    assert.equal(s.error, mode === 'account' ? 'ACCOUNT_CHANGED' : null);
    assert.equal(s.counts.skipped, mode === 'paid' ? 1 : 0);
    assert.equal(s.counts.alreadyOwned, 0);
    assert.deepEqual(h.data.posts, []);
  }
});

test('a stale positive and negative batch snapshot is replaced before counting ownership in every scope', async () => {
  for (const scope of ['quixel', 'metahuman', 'uefn', 'unreal-engine', 'all']) {
    const catalog = Array.from({length: 24}, (_, i) => row(i + 1, '3d-model', 'characters-creatures', [scope], QU));
    const h = await harness({catalog}).init(scope, ['3d-model/characters-creatures']);
    h.data.owned.add(uid(1));
    await h.runUntil(() => h.collector.meta.step === 'claim-auth-after');
    h.advance(1800000);
    h.data.owned.delete(uid(1));
    h.data.owned.add(uid(2));
    const before = h.data.calls.length;
    const refreshed = await h.tick();
    assert.equal(refreshed.counts.alreadyOwned, 1);
    assert.equal((await h.store.get(uid(1))).status, 'pending');
    assert.equal((await h.store.get(uid(2))).status, 'alreadyOwned');
    assert.deepEqual(h.data.calls.slice(before).map(r => r.path.split('?')[0]),
      ['/i/users/me', '/i/users/me/listings-states', '/i/users/me']);
    const s = await h.runUntil(s => s.state !== 'running');
    assert.equal(s.state, 'completed', scope);
    assert.equal(s.counts.added, 23);
    assert.equal(s.counts.alreadyOwned, 1);
    assert.equal(h.data.owned.size, 24);
    assert.deepEqual(h.data.posts, catalog.filter(item => item.uid !== uid(2)).map(item => item.uid));
  }
});

test('batch refresh revalidates the account, response shape and age before committing any counters', async () => {
  for (const problem of ['account', 'invalid', 'expired']) {
    let batches = 0;
    const h = await harness({intercept: (request, data) => {
      if (!request.path.includes('listings-states?') || ++batches !== 2) return;
      if (problem === 'account') data.account = 'B';
      if (problem === 'invalid') return {status: 200, json: []};
      if (problem === 'expired') h.advance(31000);
    }}).init();
    h.data.owned.add(uid(1));
    await h.runUntil(() => h.collector.meta.step === 'claim-auth-after');
    h.advance(30000);
    const s = await h.tick();
    assert.equal(batches, 2);
    assert.equal(s.counts.pending, 1);
    assert.equal(s.counts.alreadyOwned, 0);
    assert.deepEqual(h.data.posts, []);
    if (problem === 'expired') assert.equal(s.retryReason, 'VALIDATION_EXPIRED');
    else assert.equal(s.error, problem === 'account' ? 'ACCOUNT_CHANGED' : 'BATCH_OWNERSHIP_SCHEMA');
  }
});
