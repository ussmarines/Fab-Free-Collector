import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../extension/background.js', import.meta.url), 'utf8');
const fabUrl = 'https://www.fab.com/listings/00000000-0000-0000-0000-000000000001';
const write = { path: '/i/listings/00000000-0000-0000-0000-000000000001/add-to-library', method: 'POST', offerId: '0'.repeat(32) };
const turn = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };

async function harness({ query, get, stop, report } = {}) {
  let transport, handler;
  const calls = [], queries = [], reads = [];
  const event = { addListener() {} };
  class Collector {
    constructor(options) { transport = options.transport; this.state = 'idle'; }
    async init() {}
    status() { return { state: this.state, scope: 'quixel', counts: {} }; }
    async stop() { if (stop) await stop(); this.state = 'stopped'; }
    // Transport tests keep the scheduler idle; no real collector or network is run.
    async resume() { this.state = 'idle'; }
    async start() { this.state = 'idle'; }
    async exportReport() { return report; }
  }
  const runtime = {
    id: 'test-extension', getURL: path => `chrome-extension://test-extension/${path}`,
    onMessage: { addListener: fn => { handler = fn; } }, onStartup: event, onInstalled: event
  };
  const api = {
    runtime, action: { onClicked: event }, alarms: { onAlarm: event, async clear() {}, async create() {} },
    storage: { local: { async set() {} } },
    tabs: {
      async query(options) { queries.push(options); return query ? query(options) : [{ id: 1, active: true, url: fabUrl }]; },
      async get(id) { reads.push(id); return get ? get(id) : { id, url: fabUrl }; },
      async sendMessage(id, message) { calls.push({ id, request: message.request }); return { ok: true, result: { status: 200, json: {} } }; }
    }
  };
  vm.runInNewContext(source, { chrome: api, FFC: { Collector, IndexedDbStore: class {} }, Date, Promise, setTimeout, clearTimeout });
  await turn();
  return {
    calls, queries, reads, request: value => transport.request(value),
    command: message => new Promise(resolve => {
      const accepted = handler(message, { id: runtime.id, url: runtime.getURL('dashboard/index.html') }, resolve);
      if (!accepted) resolve(undefined);
    })
  };
}

test('STOP during an asynchronous Fab tab lookup prevents the not-yet-dispatched POST', async () => {
  const tabLookup = deferred(), stopEntered = deferred(), stopRelease = deferred();
  const h = await harness({ query: () => tabLookup.promise, stop: () => { stopEntered.resolve(); return stopRelease.promise; } });
  const pendingWrite = h.request(write);
  const stopped = h.command({ type: 'FFC_STOP' });
  await stopEntered.promise;
  tabLookup.resolve([{ id: 1, active: true, url: fabUrl }]);
  try {
    await assert.rejects(pendingWrite, /USER_PAUSED/);
    assert.equal(h.calls.length, 0);
  } finally { stopRelease.resolve(); }
  assert.equal((await stopped).state.phase, 'stopped');
});

test('the verified Fab tab stays pinned when another Fab tab becomes active before a POST', async () => {
  let activeTabId = 1;
  const h = await harness({ query: () => [1, 2].map(id => ({ id, active: id === activeTabId, url: fabUrl })) });
  await h.request({ path: '/i/users/me' });
  activeTabId = 2;
  await h.request(write);
  assert.deepEqual(h.calls.map(call => call.id), [1, 1]);
  assert.equal(h.queries.length, 1, 'No new active-tab selection between account verification and POST');
  assert.deepEqual(h.reads, [1]);
});

test('a pinned tab that navigates away from Fab fails closed without selecting another tab', async () => {
  const h = await harness({ get: id => ({ id, url: 'https://example.invalid/' }) });
  await h.request({ path: '/i/users/me' });
  await assert.rejects(h.request(write), /FAB_TAB_REQUIRED/);
  assert.equal(h.calls.length, 1);
  assert.equal(h.queries.length, 1);
});

test('explicit resume permits binding to the newly selected Fab tab', async () => {
  let activeTabId = 1;
  const h = await harness({ query: () => [{ id: activeTabId, active: true, url: fabUrl }] });
  await h.request({ path: '/i/users/me' });
  activeTabId = 2;
  await h.command({ type: 'FFC_RESUME' });
  await h.request({ path: '/i/users/me' });
  assert.deepEqual(h.calls.map(call => call.id), [1, 2]);
  assert.equal(h.queries.length, 2);
});

test('public report links use canonical Fab routes and never copy private fields or supplied URLs', async () => {
  const uid = '00000000-0000-4000-a000-000000000001';
  const h = await harness({report: {status: {state: 'completed', scope: 'all', counts: {}}, accountGuard: 'private-test-binding', records: [
    {uid, title: 'Bundle', status: 'skipped', reason: 'BUNDLE_REQUIRES_SITE_FLOW', url: 'https://example.invalid/', accountGuard: 'private-test-binding'},
    {uid, title: 'Asset', status: 'added', url: 'https://example.invalid/'},
    {uid: '../invalid', title: 'Invalid identifier', status: 'skipped', url: 'https://example.invalid/'}
  ]}});
  const result = await h.command({type: 'FFC_EXPORT'});
  assert.equal(result.ok, true);
  assert.equal(result.report.records[0].url, `https://www.fab.com/bundles/${uid}`);
  assert.equal(result.report.records[1].url, `https://www.fab.com/listings/${uid}`);
  assert.equal(result.report.records[2].url, undefined);
  assert.ok(!JSON.stringify(result.report).includes('private-test-binding'));
  assert.ok(!JSON.stringify(result.report).includes('example.invalid'));
});
