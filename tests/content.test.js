import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../extension/content.js', import.meta.url), 'utf8');
const uid = 'c6f6bf49-5311-4cbf-a2e4-db3f63b1256e';
const offerId = 'e6efacc62f0944aabbaaee03df960d78';
function harness(customFetch) {
  let handler; const calls = [], timers = new Map(); let timer = 0;
  const window = {}; window.top = window;
  const runtime = { id: 'test-extension', getURL: path => `chrome-extension://test-extension/${path}`, onMessage: { addListener: fn => {handler = fn;} } };
  const sandbox = { chrome: {runtime}, window, location: {origin: 'https://www.fab.com'}, document: {cookie: 'fab_csrftoken=synthetic-test-only'}, URL, FormData, AbortController,
    setTimeout: fn => {timers.set(++timer, fn); return timer;}, clearTimeout: id => timers.delete(id),
    fetch: async (...args) => {calls.push(args); return customFetch ? customFetch(...args) : {ok: true, status: 200, headers: {get: name => name === 'content-type' ? 'application/json' : null}, text: async () => '{}'};}
  };
  vm.runInNewContext(source, sandbox);
  return {calls, timers, send: (request, sender = {id: runtime.id, url: runtime.getURL('background.js')}, type = 'FFC_REQUEST') => new Promise(resolve => {
    if (!handler({type, request}, sender, resolve)) resolve(undefined);
  })};
}
test('only the extension background context can request Fab traffic', async () => {
  const h = harness();
  assert.equal(await h.send({path: '/i/users/me'}, {id: 'someone-else'}), undefined);
  assert.equal(await h.send({path: '/i/users/me'}, {id: 'test-extension', tab: {id: 4}, url: 'https://www.fab.com/'}), undefined);
  assert.equal(await h.send({path: '/i/users/me'}, undefined, 'UNRECOGNIZED'), undefined);
  assert.equal(h.calls.length, 0);
});
test('rejects external endpoints, ambiguous free filters and non-library writes', async () => {
  const h = harness();
  for (const request of [{path: 'https://example.invalid/i/users/me'}, {path: '/i/listings/search?is_free=1&is_free=0'},
    {path: '/i/listings/search'}, {path: '/i/users/me', method: 'DELETE'},
    {path: '/i/listings/'+uid+'/checkout', method: 'POST', offerId},
    {path: '/i/listings/'+uid+'/add-to-library', method: 'POST', offerId: 'invalid'}]) assert.equal((await h.send(request)).ok, false);
  assert.equal(h.calls.length, 0);
});
test('CSRF remains inside the same-origin request and is not included in its response', async () => {
  const h = harness(), response = await h.send({path: '/i/listings/'+uid+'/add-to-library', method: 'POST', offerId, validUntil: Date.now() + 10000});
  assert.equal(response.ok, true);
  const [url, options] = h.calls[0];
  assert.equal(new URL(url).origin, 'https://www.fab.com');
  assert.equal(options.credentials, 'include'); assert.equal(options.redirect, 'error');
  assert.equal(options.headers['x-csrftoken'], 'synthetic-test-only'); assert.equal(options.body.get('offer_id'), offerId);
  assert.ok(!JSON.stringify(response).includes('synthetic-test-only'));
});
test('preserves server Retry-After without exposing an error body', async () => {
  const h = harness(async () => ({ok: false, status: 429, headers: {get: name => name === 'retry-after' ? '600' : null}, text: async () => 'private-response-not-exported'}));
  const response = await h.send({path: '/i/users/me'});
  assert.equal(response.result.status, 429); assert.equal(response.result.retryAfter, '600');
  assert.ok(!JSON.stringify(response).includes('private-response-not-exported'));
});
test('network deadline covers reading the response body as well as headers', async () => {
  const h = harness(async (_, {signal}) => ({ok: true, status: 200, headers: {get: name => name === 'content-type' ? 'application/json' : null}, text: () => new Promise((_, reject) => signal.addEventListener('abort', () => reject(Object.assign(Error('aborted'), {name: 'AbortError'}))))}));
  const pending = h.send({path: '/i/users/me'});
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.timers.size, 1);
  for (const callback of h.timers.values()) callback();
  assert.equal((await pending).error, 'REQUEST_TIMEOUT'); assert.equal(h.timers.size, 0);
});

test('content refuses expired or missing write validation before fetch', async () => {
  const h = harness();
  for (const validUntil of [undefined, Date.now() - 1, NaN]) {
    const result = await h.send({method: 'POST', path: '/i/listings/' + uid + '/add-to-library', offerId, validUntil});
    assert.equal(result.error, 'VALIDATION_EXPIRED');
  }
  assert.equal(h.calls.length, 0);
});

test('the isolated content script admits only the three supported free channels', async () => {
  const h = harness();
  const base = '/i/listings/search?is_free=1&sort_by=-firstPublishedAt&channels=';
  for (const channel of ['uefn', 'metahuman', 'unreal-engine']) {
    assert.equal((await h.send({path: base + channel})).ok, true);
  }
  for (const channel of ['unknown', 'uefn&seller=Quixel+Megascans', 'uefn&channels=metahuman']) {
    assert.equal((await h.send({path: base + channel})).ok, false);
  }
  assert.equal(h.calls.length, 3);
});
