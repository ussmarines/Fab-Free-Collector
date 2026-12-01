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
test('catalog count mismatch blocks before any claim and never marks scan complete', async () => {
  const h = await harness({intercept: request => request.path.includes('count=0') ? {status: 200, json: {aggregations: {listingType: {othersCount: 0, buckets: {all: {docCount: 2}}}}}} : undefined}).init();
  await h.runUntil(s => s.state === 'blocked');
  assert.equal(h.collector.status().error, 'INCOMPLETE_SCAN'); assert.equal(h.collector.status().scans[0].complete, false); assert.equal(h.data.posts.length, 0);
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
  assert.equal(h.collector.status().error, 'CATALOG_NO_PROGRESS'); assert.equal(h.data.posts.length, 0);
});
