import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../extension/background.js', import.meta.url), 'utf8');
const fabUrl = 'https://www.fab.com/listings/00000000-0000-0000-0000-000000000001';
const write = { path: '/i/listings/00000000-0000-0000-0000-000000000001/add-to-library', method: 'POST', offerId: '0'.repeat(32) };
const turn = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };

async function harness({ query, get, create, send, stop, report, review, initialStatus = {} } = {}) {
  let transport, handler;
  const calls = [], queries = [], reads = [], created = [];
  const event = { addListener() {} };
  class Collector {
    constructor(options) { transport = options.transport; this.state = initialStatus.state ?? 'idle'; }
    async init() {}
    status() { return { scope: 'quixel', counts: {}, ...initialStatus, state: this.state }; }
    async stop() { if (stop) await stop(); this.state = 'stopped'; }
    // Transport tests keep the scheduler idle; no real collector or network is run.
    async resume() { this.state = 'idle'; }
    async start() { this.state = 'idle'; }
    async exportReport() { return report; }
    async reviewReport(options) { return review ? review(options) : report; }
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
      async create(options) { created.push(options); return create ? create(options) : {id: 3, url: options.url}; },
      async sendMessage(id, message) { calls.push({ id, request: message.request }); return send ? send(id, message) : { ok: true, result: { status: 200, json: {} } }; }
    }
  };
  vm.runInNewContext(source, { chrome: api, FFC: { Collector, IndexedDbStore: class {} }, Date, Promise, setTimeout, clearTimeout });
  await turn();
  return {
    calls, queries, reads, created, request: value => transport.request(value),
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

test('a later account read recovers a closed tab without moving a POST to another tab', async () => {
  let selected = 1;
  const h = await harness({query: () => [{id: selected, active: true, url: fabUrl}], get: () => {throw Error('Closed');}});
  await h.request({path: '/i/users/me'});
  selected = 2;
  await assert.rejects(h.request(write), /FAB_TAB_REQUIRED/);
  await h.request({path: '/i/users/me'});
  assert.deepEqual(h.calls.map(call => call.id), [1, 2]);
});

test('an active read can open one background Fab tab when no Fab tab is available', async () => {
  const h = await harness({query: () => []});
  await h.request({path: '/i/users/me'});
  await h.request({path: '/i/users/me'});
  assert.deepEqual(h.created.map(tab => [tab.url, tab.active]), [['https://www.fab.com/sellers/Quixel%20Megascans#ffc-work', false]]);
  assert.deepEqual(h.calls.map(call => call.id), [3, 3]);
});

test('a pre-installation tab without a listener gets one dedicated read tab, without reload or duplicate tabs', async () => {
  const workUrl = 'https://www.fab.com/sellers/Quixel%20Megascans#ffc-work';
  const h = await harness({get: id => ({id, url: id === 3 ? workUrl : fabUrl}), send: async () => {throw Error('Could not establish connection. Receiving end does not exist.');}});
  await assert.rejects(h.request({path: '/i/users/me'}), /FAB_TAB_REFRESH_REQUIRED/);
  await assert.rejects(h.request({path: '/i/users/me'}), /FAB_TAB_REFRESH_REQUIRED/);
  assert.deepEqual(h.created.map(tab => [tab.url, tab.active]), [[workUrl, false]]);
  assert.deepEqual(h.calls.map(call => call.id), [1, 3]);
});

test('STOP during an empty tab lookup prevents automatic tab creation', async () => {
  const lookup = deferred(), entered = deferred(), release = deferred();
  const h = await harness({query: () => lookup.promise, stop: () => {entered.resolve(); return release.promise;}});
  const read = h.request({path: '/i/users/me'});
  const stopped = h.command({type: 'FFC_STOP'});
  await entered.promise;
  lookup.resolve([]);
  try {await assert.rejects(read, /USER_PAUSED/); assert.equal(h.created.length, 0); assert.equal(h.calls.length, 0);}
  finally {release.resolve();}
  await stopped;
});

test('a future automatic retry never makes an explicitly paused run appear active', async () => {
  const until = Date.now() + 600000;
  const h = await harness({initialStatus: {state: 'paused', retryUntil: until, retryAttempts: 2, retryReason: 'NETWORK_ERROR'}});
  const result = await h.command({type: 'FFC_STATUS'});
  assert.equal(result.state.phase, 'paused');
  assert.equal(result.state.retryUntil, until);
  assert.equal(result.state.retryAttempts, 2);
});

test('paginated review validates bounds and keeps canonical links and public fields only', async () => {
  const uid = '00000000-0000-4000-a000-000000000001';
  const seen = [];
  const h = await harness({review: options => {seen.push(options); return {status: {state: 'completed', counts: {}}, hasMore: true,
    records: [{uid, title: '<script>Fixture</script>', status: 'skipped', reason: 'BUNDLE_REQUIRES_SITE_FLOW', url: 'https://example.invalid/', accountGuard: 'private'}]};}});
  const result = await h.command({type: 'FFC_REVIEW', offset: 50, limit: 50});
  assert.equal(result.ok, true);
  assert.deepEqual(seen.map(x => [x.offset, x.limit]), [[50, 50]]);
  assert.equal(result.report.offset, 50); assert.equal(result.report.hasMore, true);
  assert.equal(result.report.records[0].url, `https://www.fab.com/bundles/${uid}`);
  assert.equal(result.report.records[0].accountGuard, undefined);
  for (const options of [{offset: -1}, {offset: 0.5}, {limit: 0}, {limit: 101}]) {
    const invalid = await h.command({type: 'FFC_REVIEW', ...options});
    assert.equal(invalid.ok, false); assert.equal(invalid.error, 'REVIEW_RANGE');
  }
  assert.equal(seen.length, 1);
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
