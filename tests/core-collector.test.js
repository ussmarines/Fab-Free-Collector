'use strict';
import test from 'node:test';
import assert from 'node:assert/strict';
import {harness, QU, OTHER, uid} from './helpers/core-harness.js';
test('all scans are counted and deduplicated before writes; Quixel is claimed first', async () => {
  const h = await harness({pageSize: 1, catalog: [{uid: uid(1), title: 'Other', user: {uid: OTHER}}, {uid: uid(2), title: 'Quixel', user: {uid: QU}}]}).init('all');
  await h.runUntil(s => s.state === 'completed');
  assert.deepEqual(h.data.posts, [uid(2), uid(1)]);
  assert.equal(h.collector.status().counts.total, 2);
  assert.equal(h.collector.status().counts.added, 2);
  assert.ok(h.collector.status().scans.every(s => s.complete && s.expected === s.unique));
  for (let i = 1; i < h.data.calls.length; i++) assert.ok(h.data.calls[i].at - h.data.calls[i - 1].at >= 350);
  const report = await h.collector.exportReport();
  assert.equal(JSON.stringify(report).includes('test-account'), false);
  assert.equal(JSON.stringify(report).includes('accountGuard'), false);
});
test('600 second 429 persists across worker restart, then reconciles ownership instead of blind retry', async () => {
  let limited = false;
  const h = await harness({intercept: request => {if (request.method === 'POST' && !limited) {limited = true; return {status: 429, json: {}, retryAfter: '600'};}}}).init();
  await h.runUntil(s => s.rateLimits === 1);
  const until = h.collector.status().cooldownUntil, requests = h.data.calls.length;
  await h.restart(); await h.collector.tick(); assert.equal(h.data.calls.length, requests);
  assert.equal(h.collector.status().cooldownUntil, until);
  assert.equal(h.collector.status().counts.verifying, 1);
  await h.runUntil(s => s.state === 'completed');
  assert.equal(h.data.posts.length, 1);
  assert.equal(h.collector.status().counts.added, 1);
});
test('a write accepted before transport loss is counted once after restart and ownership confirmation', async () => {
  let lost = false;
  const h = await harness({intercept: (request, data) => {
    if (request.method === 'POST' && !lost) {lost = true; data.posts.push(uid(1)); data.owned.add(uid(1)); throw Error('Private response must not be exposed');}
  }}).init();
  await h.runUntil(s => s.counts.verifying === 1); await h.restart();
  await h.runUntil(s => s.state === 'completed');
  assert.equal(h.data.posts.length, 1); assert.equal(h.collector.status().counts.added, 1);
});
test('changed account that already owns the item cannot mask ACCOUNT_CHANGED', async () => {
  let switched = false;
  const h = await harness({intercept: (request, data) => {
    if (request.method === 'POST' && !switched) {switched = true; data.account = 'other-account'; data.owned.add(uid(1)); return {status: 429, json: {}, retryAfter: '600'};}
  }}).init();
  await h.runUntil(s => s.state === 'blocked');
  assert.equal(h.collector.status().error, 'ACCOUNT_CHANGED'); assert.equal(h.collector.status().counts.added, 0);
  assert.equal(h.collector.status().counts.verifying, 1);
});
test('an offer repriced while the worker is suspended is never posted', async () => {
  const h = await harness().init();
  await h.runUntil(s => h.collector.meta.step === 'write');
  h.advance(60000); h.data.price = 12;
  await h.runUntil(s => s.state === 'completed');
  assert.equal(h.data.posts.length, 0); assert.equal(h.collector.status().counts.skipped, 1);
});
test('minute-alarm cadence still performs fresh critical validations and makes progress', async () => {
  const h = await harness().init();
  for (let i = 0; i < 40 && h.collector.status().state === 'running'; i++) {h.advance(60000); await h.collector.tick();}
  assert.equal(h.collector.status().state, 'completed'); assert.equal(h.data.posts.length, 1);
});

test('sleep during pre-write account validation retries fresh validation without an early POST', async () => {
  let slept = false;
  const h = await harness({intercept: request => {
    if (!slept && request.path === '/i/users/me' && h.collector.meta.step === 'write') {slept = true; h.advance(20000);}
  }}).init();
  await h.runUntil(s => s.retryReason === 'VALIDATION_EXPIRED');
  assert.equal(h.data.posts.length, 0);
  assert.equal(h.collector.status().state, 'running');
  await h.restart();
  await h.runUntil(s => s.state === 'completed');
  assert.equal(h.data.posts.length, 1);
  assert.equal(h.collector.status().counts.added, 1);
});
test('catalog count mismatch blocks before any claim and never marks scan complete', async () => {
  const h = await harness({intercept: request => request.path.includes('count=0') ? {status: 200, json: {aggregations: {listingType: {othersCount: 0, buckets: {all: {docCount: 2}}}}}} : undefined}).init();
  await h.runUntil(s => s.state === 'blocked');
  assert.equal(h.collector.status().error, 'SCAN_RETRY_EXHAUSTED_INCOMPLETE_SCAN'); assert.equal(h.collector.status().scans[0].complete, false); assert.equal(h.data.posts.length, 0);
  assert.equal(h.collector.status().counts.total, 1, 'The final incomplete page is preserved without claiming it');
});
test('stop survives alarms and worker reload until explicit resume', async () => {
  const h = await harness().init(); await h.collector.stop(); await h.restart();
  for (let i = 0; i < 5; i++) await h.tick();
  assert.equal(h.data.calls.length, 0); assert.equal(h.collector.status().state, 'stopped');
  await h.collector.resume(); await h.runUntil(s => s.state === 'completed');
});
test('guard survives restart and cannot be rebound to a different account', async () => {
  const h = await harness().init(); await h.tick(); await h.collector.pause(); await h.restart();
  h.data.account = 'new-account'; await h.collector.resume();
  await h.runUntil(s => s.state === 'blocked');
  assert.equal(h.collector.status().error, 'ACCOUNT_CHANGED'); assert.equal(h.data.posts.length, 0);
});
test('failed transactional persistence before the POST prevents the write', async () => {
  const h = await harness().init(); await h.runUntil(() => h.collector.meta.step === 'write');
  const commit = h.store.commit.bind(h.store);
  h.store.commit = async (meta, records, options) => {if (records.some(r => r.status === 'verifying')) throw Object.assign(Error('quota'), {code: 'STORAGE_QUOTA'}); return commit(meta, records, options);};
  await h.tick(); assert.equal(h.collector.status().state, 'blocked'); assert.equal(h.data.posts.length, 0);
});
test('batch ownership skips 24 existing assets using a single batch GET and no POST', async () => {
  const catalog = Array.from({length: 24}, (_, index) => ({uid: uid(index + 1), title: 'Asset ' + index, user: {uid: QU}}));
  const h = await harness({catalog}).init();
  catalog.forEach(r => h.data.owned.add(r.uid));
  await h.runUntil(s => s.state === 'completed');
  assert.equal(h.collector.status().counts.alreadyOwned, 24);
  assert.equal(h.data.calls.filter(r => r.path.startsWith('/i/users/me/listings-states?')).length, 1);
  assert.equal(h.data.posts.length, 0);
});
test('duplicate or missing ownership rows cannot silently skip catalog items', async () => {
  const h = await harness({intercept: request => request.path.startsWith('/i/users/me/listings-states?') ? {status: 200, json: []} : undefined}).init();
  await h.runUntil(s => s.state === 'blocked');
  assert.equal(h.collector.status().error, 'BATCH_OWNERSHIP_SCHEMA'); assert.equal(h.data.posts.length, 0);
});
test('an anonymous UID without an explicit anonymous flag cannot bind a checkpoint', async () => {
  const h = await harness({intercept: request => request.path === '/i/users/me' ? {status: 200, json: {uid: 'anonymous'}} : undefined}).init();
  await h.tick(); assert.equal(h.collector.status().state, 'blocked'); assert.equal(h.collector.status().error, 'ACCOUNT_SCHEMA');
  assert.equal(h.store.meta.accountGuard, null);
});
test('new search preserves both the rate-limit deadline and increased request interval', async () => {
  const h = await harness({intercept: request => request.path === '/i/users/me' ? {status: 429, json: {}, retryAfter: '7200'} : undefined}).init();
  await h.tick(); const deadline = h.collector.status().cooldownUntil;
  assert.equal(deadline - h.now(), 7200000); assert.equal(h.store.meta.intervalMs, 700);
  await h.collector.stop(); await h.collector.start('all');
  assert.equal(h.collector.status().cooldownUntil, deadline); assert.equal(h.store.meta.intervalMs, 700);
  const calls = h.data.calls.length; await h.collector.tick(); assert.equal(h.data.calls.length, calls);
});
test('a 429 without Retry-After requests at least ten minutes without sleeping inside tick', async () => {
  const h = await harness({intercept: () => ({status: 429, json: {}})}).init();
  const before = h.now(); await h.collector.tick();
  assert.equal(h.now(), before); assert.equal(h.collector.status().cooldownUntil, before + 600000);
});
test('401 and 403 are visible stable failures without exposing a server response', async () => {
  for (const status of [401, 403]) {
    const h = await harness({intercept: () => ({status, json: {secret: 'DO_NOT_EXPORT'}})}).init();
    await h.tick(); assert.equal(h.collector.status().error, 'AUTH_OR_ACCESS_' + status);
    assert.equal(JSON.stringify(await h.collector.exportReport()).includes('DO_NOT_EXPORT'), false);
  }
});
test('account changes between ownership read and confirmation never count an addition', async () => {
  let confirms = 0;
  const h = await harness({intercept: (request, data) => {
    if (request.path.startsWith('/i/users/me/listings-states/')) {
      confirms++; data.account = 'another-account'; return {status: 200, json: {uid: uid(1), acquired: true, ownership: [{slug: 'personal'}]}};
    }
  }}).init();
  await h.runUntil(s => s.state === 'blocked');
  assert.equal(confirms, 1); assert.equal(h.collector.status().error, 'ACCOUNT_CHANGED'); assert.equal(h.collector.status().counts.added, 0);
});
test('CAS conflict prevents two collectors from issuing work from the same checkpoint', async () => {
  const h = harness(); await h.collector.init();
  const other = new h.FFC.Collector({transport: {request: async () => {throw Error('Must not request');}}, store: h.store, now: h.now});
  await other.init(); await h.collector.start();
  await assert.rejects(other.start(), /STORAGE_CONFLICT/); assert.equal(h.data.calls.length, 0);
});
test('catalog pages that repeat all assets with fresh cursors are bounded by no-progress detection', async () => {
  const h = await harness({intercept: (request, data) => {
    if (request.path.includes('count=0')) return {status: 200, json: {aggregations: {listingType: {othersCount: 0, buckets: {all: {docCount: 2}}}}}};
    if (request.path.startsWith('/i/listings/search?')) return {status: 200, json: {results: data.catalog, cursors: {next: 'fresh-' + data.calls.length}}};
  }}).init();
  await h.runUntil(s => s.state === 'blocked');
  assert.equal(h.collector.status().error, 'SCAN_RETRY_EXHAUSTED_CATALOG_NO_PROGRESS'); assert.equal(h.data.posts.length, 0);
});
test('loops and empty nonterminal pages exhaust exactly three scan restarts without adding', async () => {
  for (const reason of ['CURSOR_LOOP', 'CATALOG_NO_PROGRESS']) {
    const h = await harness({intercept: (r, data) => {
      if (r.path.startsWith('/i/listings/search?') && !r.path.includes('count=0')) {
        return {status: 200, json: {results: reason === 'CURSOR_LOOP' ? data.catalog : [], cursors: {next: 'same'}}};
      }
    }}).init();
    const result = await h.runUntil(s => s.state === 'blocked');
    assert.equal(result.error, 'SCAN_RETRY_EXHAUSTED_' + reason);
    assert.equal(result.scans[0].restarts, 3);
    assert.equal(h.data.posts.length, 0);
  }
});
const aggregate = count => ({aggregations: {listingType: {othersCount: 0, buckets: {all: {docCount: count}}}}});
test('a growing or shrinking catalogue keeps the finished pass across pause and reload', async () => {
  for (const [before, after] of [[1, 2], [2, 1], [1, 0], [0, 1], [5, 1]]) {
    let reads = 0;
    const h = await harness({intercept: request => request.path.includes('count=0') ? {status: 200, json: aggregate(++reads === 1 ? before : after)} : undefined}).init();
    await h.runUntil(s => s.scans[0].complete);
    assert.equal(h.data.posts.length, 0);
    await h.collector.pause();
    h.data.catalog.push({uid: uid(9), title: 'New after scan', user: {uid: QU}});
    await h.restart(); await h.collector.resume();
    const result = await h.runUntil(s => s.state === 'completed');
    assert.equal(reads, 2);
    assert.equal(result.scans[0].restarts, 0);
    assert.deepEqual(h.data.posts, [uid(1)]);
    await h.restart();
    assert.equal(h.collector.status().state, 'completed');
  }
});
test('a change cannot conceal a short or oversized pass, even after three retries', async () => {
  for (const [before, after] of [[2, 4], [4, 2], [0, 0]]) {
    let reads = 0;
    const h = await harness({intercept: r => r.path.includes('count=0') ? {status: 200, json: aggregate(++reads % 2 ? before : after)} : undefined}).init();
    const result = await h.runUntil(s => s.state === 'blocked');
    assert.equal(result.error, 'SCAN_RETRY_EXHAUSTED_INCOMPLETE_SCAN');
    assert.equal(result.scans[0].restarts, 3);
    assert.equal(reads, 8);
    assert.equal(h.data.posts.length, 0);
  }
});
test('a saved list still checks price and availability before adding', async () => {
  const catalog = [1, 2, 3].map(n => ({uid: uid(n), title: 'Asset ' + n, user: {uid: QU}}));
  let reads = 0;
  const h = await harness({catalog, pageSize: 1, intercept: r => {
    if (r.path.includes('count=0')) return {status: 200, json: aggregate(++reads === 1 ? 2 : 4)};
    if (r.path === '/i/listings/' + uid(2)) return {status: 404};
  }}).init();
  await h.runUntil(s => s.scans[0].complete);
  h.data.price = 12;
  await h.restart();
  await h.runUntil(s => s.state === 'completed');
  assert.equal((await h.store.get(uid(2))).reason, 'LISTING_NOT_FOUND');
  assert.equal((await h.store.get(uid(1))).reason, 'NO_FREE_OFFER');
  assert.equal(h.data.posts.length, 0);
  assert.equal(reads, 2);
});
test('an unavailable final aggregate leaves the scan incomplete and prevents claiming', async () => {
  let reads = 0;
  const h = await harness({intercept: request => request.path.includes('count=0') && ++reads === 2 ? {status: 200, json: {}} : undefined}).init();
  await h.runUntil(s => s.state === 'blocked');
  assert.equal(h.collector.status().error, 'CATALOG_TOTAL_UNAVAILABLE');
  assert.equal(h.collector.status().scans[0].complete, false); assert.equal(h.data.posts.length, 0);
});
test('worker suspension before the final aggregate preserves the unverified state', async () => {
  const h = await harness().init();
  await h.runUntil(() => h.collector.meta.step === 'summary-after');
  assert.equal(h.collector.status().phase, 'scan');
  assert.equal(h.collector.status().scans[0].complete, false);
  assert.equal(h.data.calls.filter(r => r.path.includes('count=0')).length, 1);
  await h.restart(); await h.tick();
  assert.equal(h.collector.meta.step, 'scan-final-auth');
  assert.equal(h.collector.status().scans[0].expectedAfter, 1);
  assert.equal(h.collector.status().scans[0].complete, false);
  assert.equal(h.data.posts.length, 0);
  await h.runUntil(s => s.state === 'completed');
  assert.equal(h.data.calls.filter(r => r.path.includes('count=0')).length, 2);
});
test('the account is checked after the final aggregate even across worker suspension', async () => {
  const h = await harness().init(); await h.runUntil(() => h.collector.meta.step === 'scan-final-auth');
  await h.restart(); h.data.account = 'changed-after-aggregate'; await h.tick();
  assert.equal(h.collector.status().error, 'ACCOUNT_CHANGED'); assert.equal(h.collector.status().scans[0].complete, false);
  assert.equal(h.data.posts.length, 0);
});
test('explicit resume restarts an incomplete scan with fresh membership and no stale acquisitions', async () => {
  let reads = 0, drift = true;
  const first = {uid: uid(1), title: 'Removed before rescan', user: {uid: QU}};
  const h = await harness({catalog: [first], intercept: request => drift && request.path.includes('count=0') ? {status: 200, json: aggregate(++reads % 2 ? 3 : 2)} : undefined}).init();
  await h.runUntil(s => s.state === 'blocked');
  assert.equal(h.collector.status().error, 'SCAN_RETRY_EXHAUSTED_INCOMPLETE_SCAN');
  const guard = h.store.meta.accountGuard, previousGeneration = h.store.meta.scans[0].generation;
  h.data.catalog = [{uid: uid(3), title: 'Current asset', user: {uid: QU}}];
  drift = false;
  await h.collector.resume();
  assert.equal(h.collector.meta.step, 'scan-auth'); assert.equal(h.store.meta.scans[0].generation, previousGeneration + 1);
  await h.runUntil(s => s.state === 'completed');
  assert.deepEqual(h.data.posts, [uid(3)]); assert.equal(h.store.meta.accountGuard, guard);
  assert.equal(h.collector.status().counts.added, 1); assert.equal(h.collector.status().counts.skipped, 1);
  const old = await h.store.get(uid(1)); assert.equal(old.reason, 'NOT_IN_VERIFIED_CATALOG');
  assert.equal(h.collector.status().scans[0].unique, 1);
});
test('scan restart preserves cooldown, increased pacing and account guard', async () => {
  const h = await harness({intercept: request => request.path.includes('count=0') ? {status: 200, json: aggregate(2)} : undefined}).init();
  await h.runUntil(s => s.state === 'blocked');
  const meta = structuredClone(h.store.meta), guard = meta.accountGuard;
  meta.cooldownUntil = h.now() + 600000; meta.intervalMs = 1400;
  await h.store.commit(meta, [], {expectedRevision: meta.revision}); await h.restart();
  await h.collector.resume();
  assert.equal(h.store.meta.cooldownUntil, meta.cooldownUntil); assert.equal(h.store.meta.intervalMs, 1400); assert.equal(h.store.meta.accountGuard, guard);
  const calls = h.data.calls.length; await h.collector.tick(); assert.equal(h.data.calls.length, calls);
});
test('legacy completed scans without a final proof are not silently accepted after reload', async () => {
  const h = await harness().init(); await h.runUntil(s => s.state === 'completed');
  const legacy = structuredClone(h.store.meta); delete legacy.scans[0].expectedAfter;
  await h.store.commit(legacy, [], {expectedRevision: legacy.revision}); await h.restart();
  assert.equal(h.collector.status().state, 'blocked'); assert.equal(h.collector.status().error, 'SCAN_REVALIDATION_REQUIRED');
  assert.equal(h.collector.status().scans[0].complete, false); assert.equal(h.collector.status().counts.added, 1);
  await h.collector.stop(); assert.equal(h.collector.status().state, 'stopped');
  await h.collector.resume(); await h.runUntil(s => s.state === 'completed');
  assert.equal(h.data.posts.length, 1); assert.equal(h.collector.status().counts.added, 1);
});
test('migration reconciles an uncertain prior POST before restarting unproved scans', async () => {
  const h = await harness().init(); await h.runUntil(s => s.counts.verifying === 1);
  const legacy = structuredClone(h.store.meta); delete legacy.scans[0].expectedAfter;
  await h.store.commit(legacy, [], {expectedRevision: legacy.revision}); await h.restart();
  assert.equal(h.collector.status().error, 'SCAN_REVALIDATION_REQUIRED');
  await h.collector.resume(); assert.equal(h.collector.meta.step, 'confirm-auth-before');
  await h.runUntil(s => s.counts.added === 1);
  assert.equal(h.data.posts.length, 1); assert.equal(h.collector.status().counts.verifying, 0);
  await h.runUntil(s => s.state === 'completed');
  assert.equal(h.data.posts.length, 1); assert.ok(h.collector.status().scans[0].complete);
});
test('ordinary paused pagination resumes its saved cursor without unnecessarily restarting', async () => {
  const catalog = Array.from({length: 3}, (_, index) => ({uid: uid(index + 1), title: 'Asset ' + index, user: {uid: QU}}));
  const h = await harness({catalog, pageSize: 1}).init();
  await h.runUntil(s => s.scans[0].pages === 1);
  const generation = h.store.meta.scans[0].generation;
  await h.collector.pause(); await h.restart(); await h.collector.resume(); await h.runUntil(s => s.state === 'completed');
  assert.equal(h.store.meta.scans[0].generation, generation);
  assert.equal(h.data.calls.filter(r => r.path.startsWith('/i/listings/search?') && !r.path.includes('count=0')).length, 3);
  assert.equal(h.collector.status().counts.added, 3);
});
function bundleDetail(record, price = 0, listingType = 'bundle') {
  return {uid: record.uid, user: record.user, listingType, licenses: ['personal', 'professional'].map((slug, index) => ({slug, offerId: String(index).repeat(32), priceTier: {price, currencyCode: 'EUR'}}))};
}
test('free bundle is excluded before POST while the following ordinary free asset is acquired', async () => {
  const bundle = {uid: uid(1), title: 'Synthetic free bundle', user: {uid: OTHER}}, ordinary = {uid: uid(2), title: 'Synthetic ordinary item', user: {uid: OTHER}};
  const h = await harness({catalog: [bundle, ordinary], intercept: request => request.path === '/i/listings/' + bundle.uid ? {status: 200, json: bundleDetail(bundle)} : undefined}).init('all');
  await h.runUntil(s => s.state === 'completed');
  assert.deepEqual(h.data.posts, [ordinary.uid]); assert.equal(h.collector.status().counts.skipped, 1); assert.equal(h.collector.status().counts.added, 1);
  const exported = (await h.collector.exportReport()).records.find(r => r.uid === bundle.uid);
  assert.equal(exported.reason, 'BUNDLE_REQUIRES_SITE_FLOW'); assert.equal(exported.status, 'skipped');
  assert.equal(exported.url, 'https://www.fab.com/bundles/' + bundle.uid);
});
test('already-owned bundle stays already owned and does not require detail or a POST', async () => {
  const bundle = {uid: uid(1), title: 'Owned bundle', user: {uid: OTHER}};
  const h = await harness({catalog: [bundle]}).init('all'); h.data.owned.add(bundle.uid);
  await h.runUntil(s => s.state === 'completed');
  assert.equal(h.collector.status().counts.alreadyOwned, 1); assert.equal(h.collector.status().counts.skipped, 0);
  assert.equal(h.data.posts.length, 0); assert.equal(h.data.calls.some(r => r.path === '/i/listings/' + bundle.uid), false);
});
test('a fresh detail changing to bundle after suspension is excluded before the write', async () => {
  const bundle = {uid: uid(1), title: 'Initially ordinary listing', user: {uid: QU}};
  let detailReads = 0;
  const h = await harness({catalog: [bundle], intercept: request => request.path === '/i/listings/' + bundle.uid ? {status: 200, json: bundleDetail(bundle, 0, ++detailReads === 1 ? '3d-model' : 'bundle')} : undefined}).init();
  await h.runUntil(() => h.collector.meta.step === 'write'); h.advance(60000);
  await h.runUntil(s => s.state === 'completed');
  assert.equal(h.data.posts.length, 0); assert.equal((await h.collector.exportReport()).records[0].reason, 'BUNDLE_REQUIRES_SITE_FLOW');
});
test('bundle handling never bypasses seller or price validation and never treats generic HTTP 400 as an exclusion', async () => {
  const row = {uid: uid(1), title: 'Synthetic item', user: {uid: QU}};
  const changed = await harness({catalog: [row], intercept: request => request.path === '/i/listings/' + row.uid ? {status: 200, json: {...bundleDetail(row), user: {uid: OTHER}}} : undefined}).init();
  await changed.runUntil(s => s.state === 'blocked'); assert.equal(changed.collector.status().error, 'DETAIL_SCHEMA'); assert.equal(changed.collector.status().counts.skipped, 0);
  const paid = await harness({catalog: [row], intercept: request => request.path === '/i/listings/' + row.uid ? {status: 200, json: bundleDetail(row, 12)} : undefined}).init();
  await paid.runUntil(s => s.state === 'completed'); assert.equal(paid.data.posts.length, 0); assert.equal((await paid.collector.exportReport()).records[0].reason, 'NO_FREE_OFFER');
  const refused = await harness({intercept: request => request.method === 'POST' ? {status: 400, json: {}} : undefined}).init();
  await refused.runUntil(s => s.state === 'blocked'); assert.equal(refused.collector.status().error, 'HTTP_400'); assert.equal(refused.collector.status().counts.skipped, 0);
});
function promotionalDetail(record, price = 36.74, discountedPrice = 0) {
  return {uid: record.uid, user: record.user, listingType: '3d-model', licenses: ['personal', 'professional'].map((slug, index) => ({slug, offerId: String(index).repeat(32), priceTier: {price: price * (index + 1), discountedPrice, currencyCode: 'EUR'}}))};
}
test('zero promotion uses an explicit site-flow exclusion and ordinary permanently free assets continue', async () => {
  const promo = {uid: uid(1), title: 'Synthetic temporary promotion', user: {uid: OTHER}}, ordinary = {uid: uid(2), title: 'Ordinary free asset', user: {uid: OTHER}};
  const h = await harness({catalog: [promo, ordinary], intercept: request => request.path === '/i/listings/' + promo.uid ? {status: 200, json: promotionalDetail(promo)} : undefined}).init('all');
  await h.runUntil(s => s.state === 'completed');
  assert.deepEqual(h.data.posts, [ordinary.uid]); assert.equal(h.collector.status().counts.skipped, 1); assert.equal(h.collector.status().counts.added, 1);
  const exported = (await h.collector.exportReport()).records.find(r => r.uid === promo.uid);
  assert.equal(exported.status, 'skipped'); assert.equal(exported.reason, 'PROMOTION_REQUIRES_SITE_FLOW');
  assert.equal(exported.url, 'https://www.fab.com/listings/' + promo.uid);
});
test('owned promotional assets remain already owned without a detail or write request', async () => {
  const promo = {uid: uid(1), title: 'Owned promotional asset', user: {uid: OTHER}};
  const h = await harness({catalog: [promo]}).init('all'); h.data.owned.add(promo.uid);
  await h.runUntil(s => s.state === 'completed');
  assert.equal(h.collector.status().counts.alreadyOwned, 1); assert.equal(h.collector.status().counts.skipped, 0);
  assert.equal(h.data.posts.length, 0); assert.equal(h.data.calls.some(r => r.path === '/i/listings/' + promo.uid), false);
});
test('base-zero permanent offer with explicit zero discounted price stays supported', async () => {
  const record = {uid: uid(1), title: 'Permanently free', user: {uid: QU}};
  const h = await harness({catalog: [record], intercept: request => request.path === '/i/listings/' + record.uid ? {status: 200, json: promotionalDetail(record, 0, 0)} : undefined}).init();
  await h.runUntil(s => s.state === 'completed');
  assert.deepEqual(h.data.posts, [record.uid]); assert.equal(h.collector.status().counts.added, 1); assert.equal(h.collector.status().counts.skipped, 0);
});
test('a stale permanent offer refreshed into a zero promotion is excluded before its first POST', async () => {
  const record = {uid: uid(1), title: 'Changed offer', user: {uid: QU}};
  let detailReads = 0;
  const h = await harness({catalog: [record], intercept: request => request.path === '/i/listings/' + record.uid ? {status: 200, json: promotionalDetail(record, ++detailReads === 1 ? 0 : 36.74, 0)} : undefined}).init();
  await h.runUntil(() => h.collector.meta.step === 'write'); h.advance(60000);
  await h.runUntil(s => s.state === 'completed');
  assert.equal(h.data.posts.length, 0); assert.equal(detailReads, 2);
  assert.equal((await h.collector.exportReport()).records[0].reason, 'PROMOTION_REQUIRES_SITE_FLOW');
});
test('a fresh promotional offer queued by an older checkpoint is excluded without a POST', async () => {
  const h = await harness().init(); await h.runUntil(() => h.collector.meta.step === 'write');
  const legacy = structuredClone(h.store.meta);
  legacy.current.offer.priceTier.price = 36.74; legacy.current.offer.priceTier.discountedPrice = 0;
  await h.store.commit(legacy, [legacy.current], {expectedRevision: legacy.revision}); await h.restart();
  await h.runUntil(s => s.state === 'completed');
  assert.equal(h.data.posts.length, 0); assert.equal((await h.collector.exportReport()).records[0].reason, 'PROMOTION_REQUIRES_SITE_FLOW');
});
test('nonzero and invalid discount values cannot be written or confused with zero promotions', async () => {
  const record = {uid: uid(1), title: 'Discounted asset', user: {uid: QU}};
  const paid = await harness({catalog: [record], intercept: request => request.path === '/i/listings/' + record.uid ? {status: 200, json: promotionalDetail(record, 36.74, 0.01)} : undefined}).init();
  await paid.runUntil(s => s.state === 'completed'); assert.equal(paid.data.posts.length, 0); assert.equal((await paid.collector.exportReport()).records[0].reason, 'NO_FREE_OFFER');
  const invalid = await harness({catalog: [record], intercept: request => request.path === '/i/listings/' + record.uid ? {status: 200, json: promotionalDetail(record, 36.74, '0')} : undefined}).init();
  await invalid.runUntil(s => s.state === 'blocked'); assert.equal(invalid.data.posts.length, 0); assert.equal(invalid.collector.status().error, 'PRICE_SCHEMA'); assert.equal(invalid.collector.status().counts.skipped, 0);
});
test('promotion classification does not bypass seller validation or absorb ordinary HTTP 400 failures', async () => {
  const record = {uid: uid(1), title: 'Synthetic asset', user: {uid: QU}};
  const changed = await harness({catalog: [record], intercept: request => request.path === '/i/listings/' + record.uid ? {status: 200, json: {...promotionalDetail(record), user: {uid: OTHER}}} : undefined}).init();
  await changed.runUntil(s => s.state === 'blocked'); assert.equal(changed.collector.status().error, 'DETAIL_SCHEMA'); assert.equal(changed.collector.status().counts.skipped, 0);
  const ordinary = await harness({intercept: request => request.method === 'POST' ? {status: 400, json: {}} : undefined}).init();
  await ordinary.runUntil(s => s.state === 'blocked'); assert.equal(ordinary.collector.status().error, 'HTTP_400'); assert.equal(ordinary.collector.status().counts.skipped, 0);
});
test('transient GET recovery persists its deadline and attempt count across worker restart', async () => {
  let failures = 0;
  const h = await harness({intercept: request => {
    if (request.path !== '/i/users/me' || failures >= 2) return;
    if (++failures === 1) throw Error('A private network diagnostic must not be exported');
    return {status: 502, json: {}};
  }}).init();
  const firstAt = h.now(); await h.tick();
  assert.equal(h.collector.status().state, 'running'); assert.equal(h.collector.status().retryAttempts, 1);
  assert.equal(h.collector.status().retryUntil, firstAt + 30000); assert.equal(h.collector.status().retryReason, 'NETWORK_ERROR');
  const requests = h.data.calls.length; await h.restart(); await h.collector.tick(); assert.equal(h.data.calls.length, requests);
  await h.tick(); assert.equal(h.collector.status().retryAttempts, 2); assert.equal(h.collector.status().retryUntil, h.now() + 60000);
  await h.runUntil(s => s.state === 'completed');
  assert.equal(h.collector.status().retryUntil, 0); assert.equal(h.collector.status().retryAttempts, 0); assert.equal(h.collector.status().retryReason, null);
  assert.equal(JSON.stringify(await h.collector.exportReport()).includes('private network diagnostic'), false);
});
test('GET retries use all six bounded delays and then block without automatically resuming', async () => {
  const h = await harness({intercept: request => request.path === '/i/users/me' ? {status: 500, json: {}} : undefined}).init();
  for (const [index, delay] of [30000, 60000, 120000, 240000, 480000, 600000].entries()) {
    await h.tick(); assert.equal(h.collector.status().retryAttempts, index + 1); assert.equal(h.collector.status().retryUntil, h.now() + delay);
  }
  await h.tick(); assert.equal(h.collector.status().state, 'blocked'); assert.equal(h.collector.status().error, 'RETRY_EXHAUSTED_HTTP_500');
  assert.equal(h.data.calls.length, 7); h.advance(3600000); await h.collector.tick(); assert.equal(h.data.calls.length, 7);
});
test('successful intermediate detail requests cannot reset repeated account-read failures in the write step', async () => {
  let flaky = true;
  const h = await harness({intercept: request => request.path === '/i/users/me' && flaky && h.collector.meta.step === 'write'
    ? {status: 504, json: {}} : undefined}).init();
  await h.runUntil(s => s.retryAttempts === 3);
  assert.equal(h.collector.status().retryReason, 'HTTP_504');
  assert.equal(h.collector.meta.step, 'select');
  assert.equal(h.data.calls.filter(r => r.path === '/i/listings/' + uid(1)).length, 3);
  assert.equal(h.data.posts.length, 0);
  flaky = false; await h.runUntil(s => s.state === 'completed'); assert.equal(h.collector.status().retryAttempts, 0);
});
test('a failing uncertain item waits ten minutes, lets other assets finish, and exhausts at three POSTs', async () => {
  const catalog = [1, 2].map(n => ({uid: uid(n), title: 'Asset ' + n, user: {uid: QU}}));
  const h = await harness({catalog, intercept: request => request.method === 'POST' && request.path.includes(uid(1)) ? {status: 500, json: {}} : undefined}).init();
  await h.runUntil(s => s.counts.added === 1 && s.counts.pending === 1);
  const waiting = await h.store.get(uid(1)), guard = h.store.meta.accountGuard;
  assert.ok(waiting.retryAt > h.now()); assert.ok(waiting.retryAt >= h.data.calls.find(r => r.method === 'POST' && r.path.includes(uid(1))).at + 600000); assert.equal(waiting.attempts, 1);
  assert.equal(h.data.calls.filter(r => r.method === 'POST' && r.path.includes(uid(1))).length, 1);
  await h.restart(); await h.tick(); assert.equal(h.collector.status().retryReason, 'ITEM_RETRY_WAIT'); assert.equal(h.collector.status().nextRunAt, waiting.retryAt);
  const count = h.data.calls.length; await h.collector.tick(); assert.equal(h.data.calls.length, count);
  await h.runUntil(s => s.state === 'blocked');
  assert.equal(h.collector.status().error, 'UNRESOLVED_ITEMS'); assert.equal(h.collector.status().counts.failed, 1); assert.equal(h.collector.status().counts.added, 1);
  const writes = h.data.calls.filter(r => r.method === 'POST' && r.path.includes(uid(1)));
  assert.equal(writes.length, 3); assert.ok(writes[1].at - writes[0].at >= 600000); assert.ok(writes[2].at - writes[1].at >= 600000);
  assert.equal(h.store.meta.accountGuard, guard); assert.equal((await h.store.get(uid(1))).status, 'failed');
});
test('ownership appearing during the item wait confirms the original acquisition without a second POST', async () => {
  const h = await harness({intercept: request => request.method === 'POST' ? {status: 500, json: {}} : undefined}).init();
  await h.runUntil(s => s.counts.pending === 1 && h.collector.meta.current === null && !!h.store.records.get(uid(1))?.retryAt);
  h.data.owned.add(uid(1)); await h.restart(); await h.runUntil(s => s.state === 'completed');
  assert.equal(h.data.calls.filter(r => r.method === 'POST').length, 1); assert.equal(h.collector.status().counts.added, 1); assert.equal(h.collector.status().counts.alreadyOwned, 0);
});
test('explicit resume requeues exhausted items with a fresh bounded budget and preserves confirmed rows', async () => {
  let broken = true;
  const catalog = [1, 2].map(n => ({uid: uid(n), title: 'Asset ' + n, user: {uid: QU}}));
  const h = await harness({catalog, intercept: request => broken && request.method === 'POST' && request.path.includes(uid(1)) ? {status: 500, json: {}} : undefined}).init();
  await h.runUntil(s => s.state === 'blocked'); const guard = h.store.meta.accountGuard;
  broken = false; await h.collector.resume();
  assert.equal((await h.store.get(uid(1))).attempts, 0); assert.equal(h.collector.status().counts.failed, 0); assert.equal(h.collector.status().counts.added, 1);
  await h.runUntil(s => s.state === 'completed');
  assert.equal(h.data.calls.filter(r => r.method === 'POST' && r.path.includes(uid(1))).length, 4);
  assert.equal(h.data.calls.filter(r => r.method === 'POST' && r.path.includes(uid(2))).length, 1);
  assert.equal(h.collector.status().counts.added, 2); assert.equal(h.store.meta.accountGuard, guard);
});
test('an incomplete scan restarts automatically after backoff and its budget survives worker restart', async () => {
  let reads = 0;
  const h = await harness({intercept: request => request.path.includes('count=0') ? {status: 200, json: aggregate(++reads <= 2 ? 2 : 1)} : undefined}).init();
  await h.runUntil(s => s.retryReason === 'INCOMPLETE_SCAN');
  assert.equal(h.store.meta.scans[0].restarts, 1); const until = h.collector.status().retryUntil;
  await h.restart(); const count = h.data.calls.length; await h.collector.tick(); assert.equal(h.data.calls.length, count); assert.equal(h.collector.status().retryUntil, until);
  await h.runUntil(s => s.state === 'completed'); assert.equal(h.store.meta.scans[0].restarts, 1); assert.equal(h.collector.status().counts.added, 1);
});
test('stop and pause keep recovery timers inert until an explicit resume', async () => {
  for (const action of ['stop', 'pause']) {
    let fails = true;
    const h = await harness({intercept: () => fails ? {status: 502, json: {}} : undefined}).init();
    await h.tick(); const until = h.collector.status().retryUntil; await h.collector[action](); await h.restart();
    h.advance(3600000); const count = h.data.calls.length; await h.collector.tick(); assert.equal(h.data.calls.length, count);
    assert.equal(h.collector.status().state, action === 'stop' ? 'stopped' : 'paused'); assert.equal(h.collector.status().retryUntil, until);
    fails = false; await h.collector.resume(); await h.runUntil(s => s.state === 'completed');
  }
});
test('review reports paginate unresolved and excluded rows without returning acquired rows or private fields', async () => {
  const h = await harness().init();
  const rows = ['verifying', 'pending', 'failed', 'skipped', 'added', 'alreadyOwned'].map((status, index) => ({uid: uid(index + 1), seller: QU, title: 'Row ' + index, priority: 0, seen: [], status,
    reason: status === 'skipped' ? 'BUNDLE_REQUIRES_SITE_FLOW' : null, secret: 'must-stay-private'}));
  await h.collector._save(h.collector.meta, rows);
  const first = await h.collector.reviewReport({offset: 0, limit: 2});
  assert.deepEqual(Array.from(first.records, r => r.status), ['skipped', 'failed']); assert.equal(first.hasMore, true); assert.equal(first.records[0].url, 'https://www.fab.com/bundles/' + uid(4));
  const second = await h.collector.reviewReport({offset: 2, limit: 2});
  assert.deepEqual(Array.from(second.records, r => r.status), ['pending', 'verifying']); assert.equal(second.hasMore, false);
  assert.equal(JSON.stringify(first).includes('must-stay-private'), false); assert.equal(JSON.stringify(first).includes('accountGuard'), false);
  assert.equal((await h.collector.reviewReport({offset: 4, limit: 2})).records.length, 0);
  for (const range of [{offset: -1}, {offset: 1.5}, {limit: 0}, {limit: 101}]) await assert.rejects(h.collector.reviewReport(range), /REVIEW_RANGE/);
});
test('transport security and schema errors block immediately rather than becoming automatic network retries', async () => {
  for (const code of ['AUTH_OR_ACCESS_403', 'CSRF_MISSING', 'INVALID_REQUEST', 'RESPONSE_SCHEMA', 'UNEXPECTED_RESPONSE', 'FREE_FILTER_REQUIRED']) {
    const h = await harness({intercept: () => {throw Object.assign(Error(code), {code});}}).init();
    await h.tick(); assert.equal(h.collector.status().state, 'blocked'); assert.equal(h.collector.status().error, code); assert.equal(h.collector.status().retryAttempts, 0);
    h.advance(3600000); await h.collector.tick(); assert.equal(h.data.calls.length, 1);
  }
});
test('a transport USER_PAUSED signal prevents subsequent writes without scheduling an automatic retry', async () => {
  const h = await harness({intercept: () => {throw Error('USER_PAUSED');}}).init();
  await h.tick(); assert.equal(h.collector.status().retryUntil, 0); assert.equal(h.collector.status().retryAttempts, 0); assert.equal(h.collector.status().state, 'paused');
  await h.restart();
  h.advance(3600000); await h.collector.tick(); assert.equal(h.data.calls.length, 1);
  await h.collector.pause(); assert.equal(h.collector.status().state, 'paused');
});
test('a missing Fab tab on a GET recovers with a bounded persisted read retry', async () => {
  for (const code of ['FAB_TAB_REQUIRED', 'FAB_TAB_REFRESH_REQUIRED']) {
    let disconnected = true;
    const h = await harness({intercept: request => {
      if (request.path === '/i/users/me' && disconnected) {disconnected = false; throw Error(code);}
    }}).init();
    await h.tick(); assert.equal(h.collector.status().state, 'running'); assert.equal(h.collector.status().retryReason, 'NETWORK_ERROR'); assert.equal(h.collector.status().retryAttempts, 1);
    const calls = h.data.calls.length; await h.restart(); await h.collector.tick(); assert.equal(h.data.calls.length, calls);
    await h.runUntil(s => s.state === 'completed'); assert.equal(h.collector.status().counts.added, 1);
  }
});
test('a pinned-tab failure on POST is reconciled through account and ownership without repeating the POST', async () => {
  const h = await harness({intercept: (request, data) => {
    if (request.method === 'POST') {data.owned.add(uid(1)); throw Error('FAB_TAB_REQUIRED');}
  }}).init();
  await h.runUntil(s => s.state === 'completed');
  assert.equal(h.collector.status().counts.added, 1); assert.equal(h.data.calls.filter(r => r.method === 'POST').length, 1);
});
test('an account change after GET reattachment blocks before any library write', async () => {
  let reattached = false;
  const h = await harness({intercept: (request, data) => {
    if (!reattached && /^\/i\/listings\/[a-f\d-]{36}$/.test(request.path)) {reattached = true; data.account = 'another-account'; throw Error('FAB_TAB_REFRESH_REQUIRED');}
  }}).init();
  await h.runUntil(s => s.retryAttempts === 1); await h.restart();
  await h.runUntil(s => s.state === 'blocked');
  assert.equal(h.collector.status().error, 'ACCOUNT_CHANGED'); assert.equal(h.data.calls.filter(r => r.method === 'POST').length, 0);
});

test('POST 503 preserves the full server deadline across stop and reload before reconciling', async () => {
  const h = await harness({intercept: (request, data) => {
    if (request.method === 'POST') {
      data.owned.add(uid(1));
      return {status: 503, retryAfter: '1800'};
    }
  }}).init();
  const status = await h.runUntil(s => s.rateLimits === 1);
  assert.equal(status.cooldownUntil, h.now() + 1800000);
  assert.equal(status.counts.verifying, 1);
  const calls = h.data.calls.length;
  await h.collector.stop(); await h.restart(); await h.collector.resume();
  h.advance(1799999); await h.collector.tick();
  assert.equal(h.data.calls.length, calls);
  await h.runUntil(s => s.state === 'completed');
  assert.equal(h.data.calls[calls].path, '/i/users/me');
  assert.equal(h.data.calls.filter(r => r.method === 'POST').length, 1);
  assert.equal(h.collector.status().counts.added, 1);
});

test('suspension during either pre-POST save forces a fresh price without consuming an attempt', async () => {
  for (const save of [1, 2]) {
    const h = await harness().init();
    await h.runUntil(() => h.collector.meta.step === 'write');
    const commit = h.store.commit.bind(h.store);
    let saves = 0;
    h.store.commit = async (meta, ...args) => {
      if (meta.step === 'confirm-auth-before' && ++saves === save) {
        h.advance(60000); h.data.price = 15;
      }
      return commit(meta, ...args);
    };
    await h.tick();
    assert.equal(h.collector.status().retryReason, 'VALIDATION_EXPIRED');
    assert.equal(h.collector.status().counts.verifying, 0);
    assert.equal((await h.store.get(uid(1))).attempts ?? 0, 0);
    await h.restart();
    await h.runUntil(s => s.state === 'completed');
    assert.equal(h.data.calls.filter(r => r.method === 'POST').length, 0);
    assert.equal(h.collector.status().counts.skipped, 1);
  }
});

test('404 on initial or refreshed detail skips only the unavailable listing and reports it', async () => {
  for (const refresh of [false, true]) {
    let details = 0;
    const h = await harness({catalog: [1, 2].map(n => ({uid: uid(n), title: 'Fixture', user: {uid: QU}})),
      intercept: r => {
        if (r.path === '/i/listings/' + uid(1) && ++details === (refresh ? 2 : 1)) return {status: 404};
      }}).init();
    if (refresh) { await h.runUntil(() => h.collector.meta.step === 'write'); h.advance(11000); }
    await h.runUntil(s => s.state === 'completed');
    assert.deepEqual(h.data.posts, [uid(2)]);
    assert.equal(h.collector.status().counts.skipped, 1);
    assert.equal((await h.collector.reviewReport()).records[0].reason, 'LISTING_NOT_FOUND');
  }
});

test('404 during ownership confirmation keeps the interrupted write unresolved', async () => {
  const h = await harness({intercept: r => r.path === '/i/users/me/listings-states/' + uid(1) ? {status: 404} : undefined}).init();
  const s = await h.runUntil(s => s.state === 'blocked');
  assert.equal(s.error, 'HTTP_404');
  assert.equal(s.counts.verifying, 1);
  assert.equal(s.counts.skipped, 0);
});

test('a missing detail after an unconfirmed POST requires review', async () => {
  let attempted = false;
  const h = await harness({intercept: r => {
    if (r.method === 'POST') { attempted = true; return {status: 200}; }
    if (attempted && r.path === '/i/listings/' + uid(1)) return {status: 404};
  }}).init();
  const s = await h.runUntil(s => s.state === 'blocked');
  assert.equal(s.counts.failed, 1);
  assert.equal(s.error, 'UNRESOLVED_ITEMS');
});

test('expiry reported by the tab refreshes the offer and account before a real attempt', async () => {
  let expired = false;
  const h = await harness({intercept: request => {
    if (request.method === 'POST' && !expired) {
      expired = true;
      throw Error('VALIDATION_EXPIRED');
    }
  }}).init();
  const status = await h.runUntil(s => s.retryReason === 'VALIDATION_EXPIRED');
  assert.equal(status.counts.verifying, 0);
  const offset = h.data.calls.length;
  await h.runUntil(s => s.state === 'completed');
  assert.deepEqual(h.data.calls.slice(offset, offset + 6).map(r => r.path),
    ['/i/users/me', '/i/users/me/listings-states?listing_ids=' + uid(1), '/i/users/me',
      '/i/listings/' + uid(1), '/i/users/me', '/i/listings/' + uid(1) + '/add-to-library']);
  assert.equal(h.data.posts.length, 1);
  assert.equal((await h.store.get(uid(1))).attempts, 1);
});

test('a handled 404 clears all six transient retries before the next listing, even across reload', async () => {
  let first = 0, second = 0;
  const catalog = [1, 2].map(n => ({uid: uid(n), title: 'Fixture', user: {uid: QU}}));
  const h = await harness({catalog, intercept: r => {
    if (r.path === '/i/listings/' + uid(1)) return {status: ++first <= 6 ? 500 : 404};
    if (r.path === '/i/listings/' + uid(2) && ++second <= 6) return {status: 502};
  }}).init();
  await h.runUntil(s => s.counts.skipped === 1);
  await h.restart();
  assert.equal(h.collector.status().retryAttempts, 0);
  assert.equal(h.collector.status().retryReason, null);
  const s = await h.runUntil(s => s.state !== 'running');
  assert.equal(s.state, 'completed');
  assert.equal(first, 7); assert.equal(second, 7);
  assert.deepEqual(h.data.posts, [uid(2)]);
});

test('a deferred listing becoming due between index reads is picked up on the next tick', async () => {
  let uncertain = true;
  const h = await harness({intercept: r => {
    if (r.method === 'POST' && uncertain) { uncertain = false; return {status: 500}; }
  }}).init();
  await h.runUntil(() => !!h.store.records.get(uid(1))?.retryAt);
  const due = (await h.store.get(uid(1))).retryAt;
  h.advance(due - h.now() - 1);
  const batch = h.store.pendingBatch.bind(h.store);
  h.store.pendingBatch = async (...args) => {
    const rows = await batch(...args);
    h.advance(2);
    h.store.pendingBatch = batch;
    return rows;
  };
  const state = await h.tick();
  assert.equal(state.state, 'running');
  assert.equal(state.retryUntil, due);
  assert.equal(h.now(), due + 1);
  await h.runUntil(s => s.state === 'completed');
  assert.equal(h.collector.status().counts.added, 1);
  assert.equal(h.data.calls.filter(r => r.method === 'POST').length, 2);
});

test('a due listing unexpectedly absent from the work index still blocks collection', async () => {
  const h = await harness().init();
  await h.runUntil(() => h.collector.meta.step === 'select');
  h.store.pendingBatch = async () => [];
  const s = await h.tick();
  assert.equal(s.error, 'CHECKPOINT_COUNTS');
  assert.equal(s.state, 'blocked');
  assert.equal(h.data.posts.length, 0);
});

test('STOP queued during the last index read cannot turn completion into a resumable state', async () => {
  const h = await harness().init();
  await h.runUntil(s => h.collector.meta.step === 'select' && s.counts.added === 1);
  const batch = h.store.pendingBatch.bind(h.store);
  let stop;
  h.store.pendingBatch = async (...args) => {
    stop = h.collector.stop();
    return batch(...args);
  };
  assert.equal((await h.tick()).state, 'completed');
  assert.equal((await stop).state, 'completed');
  await h.restart();
  assert.equal((await h.collector.stop()).state, 'completed');
  await assert.rejects(h.collector.resume(), /NOT_RESUMABLE/);
  assert.equal(h.collector.status().counts.added, 1);
  assert.equal(h.collector.status().error, null);
});

function safetyStorage() {
  const values = {};
  return {
    values,
    async get() { return structuredClone(values); },
    async set(fields) { Object.assign(values, structuredClone(fields)); },
    async remove(key) { delete values[key]; }
  };
}

function interruptCommits(h, match, failures = 1) {
  const commit = h.store.commit.bind(h.store);
  h.store.commit = async (meta, ...args) => {
    if (failures > 0 && match(meta)) {
      failures--;
      throw Object.assign(Error('storage failure'), {code: 'STORAGE_FAILURE'});
    }
    return commit(meta, ...args);
  };
  return () => { h.store.commit = commit; };
}

test('pause and stop survive a failed commit immediately before an add', async () => {
  for (const action of ['pause', 'stop']) {
    const h = await harness().init();
    await h.runUntil(() => h.collector.meta.step === 'write');
    interruptCommits(h, () => true);
    await h.collector[action]();
    await h.restart();
    const status = await h.tick();
    assert.equal(status.state, action === 'stop' ? 'stopped' : 'paused');
    assert.equal(h.data.posts.length, 0);
    await h.collector.resume();
    await h.runUntil(s => s.state === 'completed');
    assert.equal(h.data.posts.length, 1);
  }
});

test('the secondary store preserves manual intervention across a prolonged IndexedDB failure', async () => {
  for (const action of ['pause', 'stop']) {
    const safety = safetyStorage();
    const h = await harness({safety}).init();
    await h.runUntil(() => h.collector.meta.step === 'write');
    const restore = interruptCommits(h, () => true, Infinity);
    await assert.rejects(h.collector[action](), /storage failure/);
    assert.deepEqual(Object.keys(safety.values.collectorSafety).sort(), ['cooldownUntil', 'intervalMs', 'state']);
    await assert.rejects(h.restart(), /storage failure/);
    restore();
    await h.restart();
    assert.equal((await h.tick()).state, action === 'stop' ? 'stopped' : 'paused');
    assert.equal(h.data.posts.length, 0);
    assert.deepEqual(safety.values, {});
  }
});

test('429 and 503 deadlines survive failed persistence, worker reload and manual recovery', async () => {
  for (const status of [429, 503]) for (const failures of [1, Infinity]) {
    const safety = safetyStorage();
    const h = await harness({safety, intercept: (r, data) => data.calls.length === 1 ? {status, retryAfter: '1800'} : undefined}).init();
    const until = h.now() + 1800000;
    const restore = interruptCommits(h, m => m.cooldownUntil > 0, failures);
    await h.tick();
    assert.equal(h.collector.status().cooldownUntil, until);
    restore();
    await h.restart();
    if (h.collector.status().state === 'blocked') await h.collector.resume();
    assert.equal(h.collector.status().cooldownUntil, until);
    assert.equal(h.store.meta.intervalMs, 700);
    h.advance(1799999); await h.collector.tick();
    assert.equal(h.data.calls.length, 1);
    await h.tick();
    assert.equal(h.data.calls[1].at, until);
    assert.deepEqual(safety.values, {});
  }
});

test('HTTP 500, 502 and 504 preserve numeric and dated Retry-After on reads and uncertain writes', async () => {
  for (const status of [500, 502, 504]) for (const method of ['GET', 'POST']) {
    let until;
    const h = await harness({intercept: (r, data) => {
      if (r.method !== method || until) return;
      until = h.now() + 1800000;
      if (method === 'POST') data.owned.add(uid(1));
      return {status, retryAfter: method === 'POST' ? new Date(until).toUTCString() : '1800'};
    }}).init();
    await h.runUntil(s => s.cooldownUntil > 0);
    const calls = h.data.calls.length;
    const deadline = method === 'POST' ? Math.floor(until / 1000) * 1000 : until;
    await h.collector.stop(); await h.restart(); await h.collector.resume();
    assert.equal(h.collector.status().nextRunAt, deadline);
    h.advance(deadline - h.now() - 1); await h.collector.tick();
    assert.equal(h.data.calls.length, calls);
    await h.runUntil(s => s.state === 'completed');
    assert.equal(h.data.calls[calls].at, deadline);
    assert.equal(h.data.calls.filter(r => r.method === 'POST').length, 1);
  }
});

test('slow request reservation does not consume the minimum interval even across a restart', async () => {
  const h = await harness().init();
  const commit = h.store.commit.bind(h.store);
  h.store.commit = async (m, ...args) => {
    if (m.dispatchPending && (m.requests === 1 || m.step === 'confirm-auth-before')) h.advance(1200);
    return commit(m, ...args);
  };
  await h.runUntil(() => h.data.posts.length === 1);
  await h.restart();
  await h.runUntil(s => s.state === 'completed');
  for (let i = 1; i < h.data.calls.length; i++) assert.ok(h.data.calls[i].at - h.data.calls[i - 1].at >= 350);
});

test('legacy late stops and failed resumes recover only with verified scans and settled counts', async () => {
  for (const variant of ['stopped', 'blocked', 'pending', 'invalid']) {
    const h = await harness().init();
    await h.runUntil(s => s.state === 'completed');
    const meta = structuredClone(h.store.meta);
    meta.state = variant === 'blocked' ? 'blocked' : 'stopped';
    if (variant === 'blocked') meta.error = 'CHECKPOINT_STEP';
    if (variant === 'pending') meta.counts.pending = 1;
    if (variant === 'invalid') meta.scans[0].complete = false;
    await h.store.commit(meta, [], {expectedRevision: meta.revision});
    await h.restart();
    const state = h.collector.status();
    if (variant === 'pending') assert.equal(state.error, 'CHECKPOINT_COUNTS');
    else if (variant === 'invalid') assert.equal(state.error, 'SCAN_REVALIDATION_REQUIRED');
    else { assert.equal(state.state, 'completed'); assert.equal(state.error, null); }
    assert.equal(h.data.posts.length, 1);
  }
});

test('replacement preserves the old report across account mismatch and clears it only after verification', async () => {
  const h = await harness().init();
  await h.runUntil(s => s.state === 'completed');
  const before = await h.collector.exportReport(), original = h.data.account;
  h.data.account = 'other-fixture';
  await h.collector.start('all');
  await h.tick();
  assert.equal(h.collector.status().error, 'ACCOUNT_CHANGED');
  await h.restart();
  const retained = await h.collector.exportReport();
  assert.deepEqual(retained.records, before.records);
  assert.deepEqual(retained.status.counts, before.status.counts);
  assert.equal(retained.status.scope, 'quixel');
  assert.equal(h.data.posts.length, 1);
  h.data.account = original;
  await h.collector.resume(); await h.tick();
  assert.equal(h.collector.status().scope, 'all');
  assert.equal((await h.collector.exportReport()).records.length, 0);
  await h.runUntil(s => s.state === 'completed');
  assert.equal(h.data.posts.length, 1);
});

test('Stop after scan exhaustion and a reload still restart the failed scan on explicit Resume', async () => {
  for (const stop of [false, true]) {
    let drift = true;
    const h = await harness({intercept: r => drift && r.path.includes('count=0') ? {status: 200, json: aggregate(2)} : undefined}).init();
    const blocked = await h.runUntil(s => s.state === 'blocked');
    assert.equal(blocked.error, 'SCAN_RETRY_EXHAUSTED_INCOMPLETE_SCAN');
    const before = h.data.calls.length;
    drift = false;
    if (stop) await h.collector.stop();
    await h.restart(); await h.collector.tick();
    assert.equal(h.data.calls.length, before);
    await h.collector.resume();
    const end = await h.runUntil(s => s.state !== 'running');
    assert.equal(end.state, 'completed');
    assert.equal(h.data.calls.slice(before).filter(r => r.path.startsWith('/i/listings/search')).length, 3);
    assert.deepEqual(h.data.posts, [uid(1)]);
  }
});

test('a standard zero price wins over a personal promotion in both orders and on refresh', async () => {
  const promotion = {slug: 'personal', offerId: 'a'.repeat(32), priceTier: {price: 15, discountedPrice: 0}};
  const regular = {slug: 'professional', offerId: 'b'.repeat(32), priceTier: {price: 0}};
  for (const reversed of [false, true]) for (const refresh of [false, true]) {
    let reads = 0;
    const h = await harness({intercept: r => {
      if (r.path !== '/i/listings/' + uid(1)) return;
      const mixed = reversed ? [regular, promotion] : [promotion, regular];
      const licenses = ++reads === 1 && refresh ? [{...regular, offerId: 'c'.repeat(32)}] : mixed;
      return {status: 200, json: {uid: uid(1), user: {uid: QU}, licenses}};
    }}).init();
    if (refresh) { await h.runUntil(() => h.collector.meta.step === 'write'); h.advance(11000); }
    await h.runUntil(s => s.state === 'completed');
    assert.deepEqual(h.data.calls.filter(r => r.method === 'POST').map(r => r.offerId), [regular.offerId]);
    assert.equal(h.collector.status().counts.added, 1);
    assert.equal(reads, refresh ? 2 : 1);
  }
});

test('GET 503 stops after six retries and preserves the last server deadline on manual recovery', async () => {
  let offline = true;
  const h = await harness({intercept: () => offline ? {status: 503, retryAfter: '1800'} : undefined}).init();
  for (let attempt = 1; attempt <= 6; attempt++) {
    const s = await h.tick();
    assert.equal(s.state, 'running');
    assert.equal(s.retryAttempts, attempt);
    assert.equal(s.retryReason, 'HTTP_503');
    assert.equal(s.nextRunAt, h.now() + 1800000);
    if (attempt === 3) { await h.collector.pause(); await h.restart(); await h.collector.resume(); }
  }
  const end = await h.tick();
  assert.equal(end.state, 'blocked');
  assert.equal(end.error, 'RETRY_EXHAUSTED_HTTP_503');
  assert.equal(end.cooldownUntil, h.now() + 1800000);
  assert.equal(h.data.calls.length, 7);
  for (let i = 1; i < 7; i++) assert.equal(h.data.calls[i].at - h.data.calls[i - 1].at, 1800000);
  await h.restart(); await h.collector.tick();
  offline = false;
  await h.collector.resume(); h.advance(1799999); await h.collector.tick();
  assert.equal(h.data.calls.length, 7);
  await h.runUntil(s => s.state === 'completed');
  assert.equal(h.data.calls[7].at, end.cooldownUntil);
  assert.deepEqual(h.data.posts, [uid(1)]);
});

test('intermittent 503 reads reset after success and never weaken the 429 cooldown', async () => {
  const h = await harness({intercept: (r, data) => {
    const n = data.calls.length;
    if (n <= 8) return {status: 429};
    if (n === 9 || n === 11) return {status: 503};
  }}).init();
  for (let i = 0; i < 8; i++) {
    const status = await h.tick();
    assert.equal(status.state, 'running');
    assert.equal(status.nextRunAt, h.now() + 600000);
    assert.equal(status.retryAttempts, 0);
  }
  assert.equal((await h.tick()).retryAttempts, 1);
  assert.equal((await h.tick()).retryAttempts, 0);
  assert.equal((await h.tick()).retryAttempts, 1);
  await h.runUntil(s => s.state === 'completed');
});

test('confirmed pre-dispatch pauses and missing CSRF do not consume add attempts', async () => {
  for (const code of ['USER_PAUSED', 'CSRF_MISSING']) {
    let prevented = 0, dispatched = 0;
    const h = await harness({intercept: r => {
      if (r.method !== 'POST') return;
      if (prevented < 3) { prevented++; throw Error(code); }
      dispatched++;
      return {status: 500};
    }}).init();
    for (let n = 0; n < 3; n++) {
      const s = await h.runUntil(s => s.state !== 'running');
      assert.equal(s.state, code === 'USER_PAUSED' ? 'paused' : 'blocked');
      assert.equal(s.counts.verifying, 0);
      assert.equal(s.counts.pending, 1);
      await h.restart();
      assert.equal(h.collector.meta.current.attempts ?? 0, 0);
      assert.equal(h.collector.status().retryUntil, 0);
      await h.collector.resume();
    }
    const s = await h.runUntil(s => s.state !== 'running');
    assert.equal(dispatched, 3);
    assert.equal(s.error, 'UNRESOLVED_ITEMS');
    assert.equal(s.counts.failed, 1);
  }
});

test('a second sleep during individual ownership validation cannot settle a stale positive', async () => {
  for (const step of ['write', 'confirm-auth-after']) {
    let refreshing = false, read = false;
    const h = await harness({intercept: (r, data) => {
      if (!refreshing) return;
      if (r.path === '/i/users/me/listings-states/' + uid(1)) read = true;
      if (read && r.path === '/i/users/me') {
        refreshing = false;
        data.owned.delete(uid(1));
        h.advance(30000);
      }
    }}).init();
    await h.runUntil(() => h.collector.meta.step === step);
    h.advance(60000);
    h.data.owned.add(uid(1));
    refreshing = true;
    const stale = await h.tick();
    assert.equal(stale.retryReason, 'VALIDATION_EXPIRED', step);
    assert.equal(stale.counts.added + stale.counts.alreadyOwned + stale.counts.failed, 0);
    assert.equal(stale.counts.verifying, Number(step === 'confirm-auth-after'));
    assert.equal(h.data.posts.length, Number(step === 'confirm-auth-after'));
    await h.restart();
    if (step === 'confirm-auth-after') {
      await h.runUntil(s => s.retryReason === 'ITEM_RETRY_WAIT');
      assert.equal(h.data.posts.length, 1);
      h.data.owned.add(uid(1));
    }
    const final = await h.runUntil(s => s.state !== 'running');
    assert.equal(final.state, 'completed');
    assert.equal(final.counts.added, 1);
    assert.equal(h.data.posts.length, 1);
  }
});

test('a stale negative on the third POST is reconciled without a fourth attempt or a false failure', async () => {
  let posts = 0, refreshing = false, read = false;
  const h = await harness({intercept: (r, data) => {
    if (r.method === 'POST') { posts++; return {status: 500}; }
    if (!refreshing) return;
    if (r.path === '/i/users/me/listings-states/' + uid(1)) read = true;
    if (read && r.path === '/i/users/me') {
      refreshing = false;
      data.owned.add(uid(1));
      h.advance(31000);
    }
  }}).init();
  await h.runUntil(() => posts === 3 && h.collector.meta.step === 'confirm-auth-after');
  h.advance(60000);
  refreshing = true;
  const stale = await h.tick();
  assert.equal(stale.retryReason, 'VALIDATION_EXPIRED');
  assert.equal(stale.counts.verifying, 1);
  assert.equal(stale.counts.failed, 0);
  assert.equal(h.collector.meta.current.attempts, 3);
  await h.restart();
  const final = await h.runUntil(s => s.state !== 'running');
  assert.equal(final.state, 'completed');
  assert.equal(final.counts.added, 1);
  assert.equal(posts, 3);
});

test('repeated expiry of refreshed confirmations is bounded and keeps the original POST pending', async () => {
  let expire = true, reads = 0, pendingAccount = false;
  const h = await harness({intercept: r => {
    if (!expire) return;
    if (r.path === '/i/users/me/listings-states/' + uid(1)) {
      reads++;
      pendingAccount = true;
    } else if (pendingAccount && r.path === '/i/users/me') {
      pendingAccount = false;
      h.advance(30000);
    }
  }}).init();
  const blocked = await h.runUntil(s => s.state !== 'running');
  assert.equal(blocked.error, 'RETRY_EXHAUSTED_VALIDATION_EXPIRED');
  assert.equal(blocked.retryAttempts, 6);
  assert.equal(reads, 14);
  assert.equal(blocked.counts.verifying, 1);
  assert.equal(blocked.counts.added + blocked.counts.failed, 0);
  assert.equal(h.data.posts.length, 1);
  expire = false;
  await h.restart();
  await h.collector.resume();
  const final = await h.runUntil(s => s.state !== 'running');
  assert.equal(final.state, 'completed');
  assert.equal(final.counts.added, 1);
  assert.equal(h.data.posts.length, 1);
});
