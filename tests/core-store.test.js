import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCore, uid} from './helpers/core-harness.js';
test('pending selection ignores future retries, keeps Quixel priority, and finds the next deadline', async () => {
  const store = new (loadCore().MemoryStore)(); await store.init();
  const records = [
    {uid: uid(1), status: 'pending', priority: 0, retryAt: 600000},
    {uid: uid(2), status: 'pending', priority: 1},
    {uid: uid(3), status: 'added', priority: 0, retryAt: 1}
  ];
  await store.commit({revision: 0}, records, {expectedRevision: 0});
  assert.deepEqual(Array.from(await store.pendingBatch(24, 0), r => r.uid), [uid(2)]);
  assert.equal(await store.nextPendingAt(), 0);
  await store.commit({revision: 1}, [{...records[1], status: 'added'}], {expectedRevision: 1});
  assert.equal(await store.nextPendingAt(), 600000); assert.equal((await store.pendingBatch(24, 599999)).length, 0);
  assert.equal((await store.pendingBatch(24, 600000))[0].uid, uid(1));
});
test('review paging uses deterministic status groups and excludes added and already-owned records', async () => {
  const store = new (loadCore().MemoryStore)();
  const records = ['added', 'pending', 'failed', 'skipped', 'alreadyOwned', 'verifying'].map((status, i) => ({uid: uid(i + 1), status, priority: 0}));
  await store.commit({revision: 0}, records, {expectedRevision: 0});
  assert.deepEqual(Array.from(await store.reviewBatch(0, 2), r => r.status), ['skipped', 'failed', 'pending']);
  assert.deepEqual(Array.from(await store.reviewBatch(2, 2), r => r.status), ['pending', 'verifying']);
  assert.equal((await store.failedBatch(24)).length, 1);
});
test('ready ordering mirrors the native status-priority-deadline index', async () => {
  const store = new (loadCore().MemoryStore)();
  await store.commit({revision: 0}, [
    {uid: uid(1), status: 'pending', priority: 0, retryAt: 100},
    {uid: uid(2), status: 'pending', priority: 0, retryAt: 0},
    {uid: uid(3), status: 'pending', priority: 1, retryAt: 0}
  ], {expectedRevision: 0});
  assert.deepEqual(Array.from(await store.pendingBatch(24, 100), r => r.uid), [uid(2), uid(1), uid(3)]);
});
