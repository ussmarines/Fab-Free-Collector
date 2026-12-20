import test from 'node:test';
import assert from 'node:assert/strict';
import {harness as collectorHarness, QU, uid} from './helpers/core-harness.js';

// Node isolates test files. Each import creates a fresh worker with its own listeners.
let wakeId = 0;
async function loadWorker(bindings, ready = turn) {
  const previous = new Map(Object.keys(bindings).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  try {
    Object.assign(globalThis, bindings);
    await import(`../extension/background.js?wake=${++wakeId}`);
    await ready();
  } finally {
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
}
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
  await loadWorker({ chrome: api, FFC: { Collector, IndexedDbStore: class {} } });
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

test('status polling preserves the checkpoint time and separates the active scan from total listings', async () => {
  const scan = {scope: 'all', unique: 24000, pages: 1000, expected: 48408, restarts: 1, restartReason: 'SCAN_TOTAL_CHANGED'};
  const h = await harness({initialStatus: {state: 'running', phase: 'scan', scope: 'all', counts: {total: 48388},
    nextRunAt: Date.now() + 60000, lastActivityAt: 12345, scanIndex: 1, scans: [{}, {...scan, cursor: 'private'}]}});
  for (let i = 0; i < 2; i++) {
    const {state} = await h.command({type: 'FFC_STATUS'});
    assert.equal(state.lastUpdated, 12345);
    assert.equal(state.scanned, 48388);
    assert.deepEqual({...state.scan}, scan);
  }
});

test('a pending search keeps its filters separate from the counters and exported report', async () => {
  const status = {state: 'blocked', phase: 'auth', error: 'ACCOUNT_CHANGED', scope: 'quixel',
    filters: ['material/organic'], pendingScope: 'uefn', pendingFilters: ['audio'], counts: {total: 3, added: 1, skipped: 2}};
  const h = await harness({initialStatus: status, report: {status, records: []}});
  const {state} = await h.command({type: 'FFC_STATUS'});
  const {report} = await h.command({type: 'FFC_EXPORT'});
  assert.equal(state.scope, 'uefn');
  assert.deepEqual([...state.filters], ['audio']);
  assert.equal(state.retainedSelection.scope, 'quixel');
  assert.deepEqual([...state.retainedSelection.filters], ['material/organic']);
  assert.equal(report.status.scope, state.retainedSelection.scope);
  assert.deepEqual(report.status.filters, state.retainedSelection.filters);
  assert.equal(report.status.confirmed, state.confirmed);
  assert.equal(report.status.skipped, state.skipped);
  assert.equal('retainedSelection' in report.status, false);
  assert.equal(report.status.phase, 'partial');
  assert.equal(report.status.lastError, null);
  assert.equal(report.pendingSearch.lastError, 'ACCOUNT_CHANGED');
});

test('JSON counts distinct examined listings before filtering, including overlap between passes', async () => {
  const catalog = Array.from({length: 50}, (_, i) => ({uid: uid(i + 1), user: {uid: QU},
    title: 'fixture', productType: i ? '3d-model' : 'material', category: {path: 'organic'}}));
  const h = await collectorHarness({catalog, pageSize: 10}).init('all', ['material/organic']);
  const done = await h.runUntil(s => s.state === 'completed');
  assert.deepEqual(Array.from(done.scans, s => s.unique), [50, 50]);
  const account = h.data.account;
  const read = async () => {
    const bridge = await harness({report: await h.collector.exportReport()});
    return JSON.parse(JSON.stringify((await bridge.command({type: 'FFC_EXPORT'})).report));
  };
  const original = await read();
  assert.equal(original.status.scanned, 50);
  assert.equal(original.status.total, 1);
  assert.equal(original.records.length, 1);
  assert.equal(original.pendingSearch, undefined);
  h.data.account = 'another-account';
  for (const scope of ['uefn', 'unreal-engine']) {
    await h.collector.start(scope, ['audio']);
    await h.tick();
    await h.restart();
    const saved = await read();
    assert.equal(saved.status.phase, 'complete');
    assert.equal(saved.status.lastError, null);
    assert.equal(saved.status.lastUpdated, original.status.lastUpdated);
    assert.equal(saved.status.scanned, 50);
    assert.equal(saved.status.total, 1);
    assert.deepEqual(saved.records, original.records);
    assert.equal(saved.pendingSearch.scope, scope);
    assert.equal(saved.pendingSearch.lastError, 'ACCOUNT_CHANGED');
  }
  h.data.account = account;
  await h.collector.resume();
  await h.tick();
  const next = await read();
  assert.equal(next.pendingSearch, undefined);
  assert.equal(next.status.scanned, 0);
});

test('a paused report stays paused while the replacement is blocked', async () => {
  const h = await collectorHarness().init();
  await h.runUntil(() => h.collector.meta.step === 'summary');
  await h.collector.pause();
  h.data.account = 'another-account';
  await h.collector.start('uefn', ['audio']);
  await h.tick();
  await h.restart();
  const bridge = await harness({report: await h.collector.exportReport()});
  const {report} = await bridge.command({type: 'FFC_EXPORT'});
  assert.equal(report.status.phase, 'paused');
  assert.equal(report.status.lastError, null);
  assert.equal(report.pendingSearch.phase, 'error');
  assert.equal(report.pendingSearch.lastError, 'ACCOUNT_CHANGED');
});

test('a pre-dispatch validation expiry from the content script is preserved', async () => {
  const h = await harness({send: () => ({ok: false, error: 'VALIDATION_EXPIRED'})});
  await assert.rejects(h.request(write), /VALIDATION_EXPIRED/);
});

test('scan counters stay available during waits and manual intervention, but not during acquisition', async () => {
  const scan = {scope: 'all', unique: 24000, pages: 1000, expected: 48388, restarts: 0, restartReason: null};
  for (const state of ['running', 'paused', 'stopped', 'blocked']) {
    const h = await harness({initialStatus: {state, phase: 'scan', scope: 'all', scans: [scan], scanIndex: 0,
      cooldownUntil: Date.now() + 600000, nextRunAt: Date.now() + 600000}});
    const response = await h.command({type: 'FFC_STATUS'});
    assert.deepEqual({...response.state.scan}, scan);
    if (state === 'running') assert.equal(response.state.phase, 'waiting');
  }
  const collecting = await harness({initialStatus: {state: 'paused', phase: 'detail', scans: [scan], scanIndex: 0}});
  assert.equal((await collecting.command({type: 'FFC_STATUS'})).state.scan, null);
});

test('worker wakes after throttling without looping on account checks', {timeout: 15000}, async () => {
  for (const scope of ['quixel', 'metahuman', 'uefn', 'unreal-engine', 'all']) {
    for (const failures of [3, 4]) {
      let left = failures;
      const item = {uid: uid(1), title: 'fixture', user: {uid: QU}, channels: [scope],
        productType: '3d-model', category: {path: 'characters-creatures'}};
      const h = await collectorHarness({catalog: [item], intercept: () => {
        if (left-- > 0) return {status: 429, retryAfter: '900'};
      }}).init(scope, ['3d-model/characters-creatures']);
      // Recreate the worker on alarm wakes, retaining the real collector checkpoint.
      for (let wake = 0; wake < failures + 5; wake++) {
        const engine = await h.restart(), event = {addListener() {}};
        const finished = deferred();
        let alarm = 0, scheduled = 0;
        const chrome = {
          alarms: {onAlarm: event, async create(name, options) {
            alarm = options.when;
            if (++scheduled === 3) finished.resolve();
          }, async clear() { finished.resolve(); }},
          storage: {local: {async set() {}}}, action: {onClicked: event},
          runtime: {onMessage: event, onStartup: event, onInstalled: event}
        };
        await loadWorker({
          FFC: {Collector: class {constructor() {return engine;}}, IndexedDbStore: class {}},
          Date: {now: h.now}, chrome,
          setTimeout(fn, delay) {
            if (delay) {h.advance(delay); fn();}
            else { scheduled = 0; setImmediate(fn); }
          }
        }, async () => { await finished.promise; await turn(); });
        if (engine.status().state !== 'running') break;
        h.advance(Math.max(0, alarm - h.now()));
      }
      assert.equal(h.collector.status().state, 'completed', scope);
      assert.deepEqual(h.data.posts, [item.uid]);
      for (let i = 0; i < failures; i++) assert.ok(h.data.calls[i + 1].at - h.data.calls[i].at >= 900000);
    }
  }
});

test('account checks after a filtered scan keep the dashboard in collection mode', async () => {
  const catalog = Array.from({length: 50}, (_, i) => ({uid: uid(i + 1), user: {uid: QU},
    title: 'fixture', productType: i ? '3d-model' : 'material', category: {path: 'organic'}}));
  const h = await collectorHarness({catalog}).init('quixel', ['material/organic']);
  await h.runUntil(s => s.scans[0].complete);
  const steps = [];
  for (let i = 0; i < 20 && h.collector.status().state === 'running'; i++) {
    const raw = h.collector.status();
    // The real engine is advanced below. Keep the transport stub's scheduler idle.
    const bridge = await harness({initialStatus: {...raw, nextRunAt: Date.now() + 60000}});
    const {state} = await bridge.command({type: 'FFC_STATUS'});
    assert.equal(state.phase, 'collecting', h.collector.meta.step);
    assert.equal(state.total, 1);
    assert.equal(state.scan, null);
    steps.push(h.collector.meta.step);
    await h.tick();
  }
  assert.ok(steps.includes('claim-auth-before') && steps.includes('claim-auth-after'));
  assert.equal(h.collector.status().state, 'completed');
});
