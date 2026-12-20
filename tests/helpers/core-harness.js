'use strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {webcrypto} from 'node:crypto';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
function loadCore() {
  const context = vm.createContext({structuredClone, URL, URLSearchParams, TextEncoder, crypto: webcrypto, setTimeout, clearTimeout, console});
  for (const file of ['policy.js', 'store.js', 'collector.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../../extension/core', file), 'utf8'), context, {filename: file});
  return context.FFC;
}
const QU = '45ea3429-f62c-4f17-aa15-5bb9dfcd0079';
const OTHER = '11111111-1111-4111-a111-111111111111';
const uid = number => `00000000-0000-4000-a000-${String(number).padStart(12, '0')}`;
function harness(options = {}) {
  const FFC = loadCore();
  let time = Date.parse('2026-12-01T10:00:00Z');
  const data = {account: 'test-account', price: 0, owned: new Set(), posts: [], calls: [], catalog: options.catalog || [{uid: uid(1), title: 'Quixel rock', user: {uid: QU}}]};
  const transport = {request: async request => {
    data.calls.push({...request, at: time});
    if (options.intercept) {const result = await options.intercept(request, data); if (result !== undefined) return result;}
    const url = new URL(request.path, 'https://www.fab.com');
    const ok = json => ({status: 200, json});
    if (url.pathname === '/i/users/me') return ok({uid: data.account, isAnonymous: false});
    if (url.pathname === '/i/listings/search') {
      const rows = url.searchParams.has('seller') ? data.catalog.filter(x => x.user.uid === QU)
        : url.searchParams.has('channels') ? data.catalog.filter(x => x.channels?.includes(url.searchParams.get('channels'))) : data.catalog;
      if (url.searchParams.get('count') === '0') return ok({aggregations: {listingType: {othersCount: 0, buckets: {all: {docCount: rows.length}}}}});
      const cursor = Number(url.searchParams.get('cursor') || 0), count = options.pageSize || 24;
      return ok({results: rows.slice(cursor, cursor + count), cursors: {next: cursor + count < rows.length ? String(cursor + count) : null}});
    }
    if (url.pathname === '/i/users/me/listings-states') return ok(url.searchParams.getAll('listing_ids').map(id => ({uid: id, acquired: data.owned.has(id), ownership: data.owned.has(id) ? [{slug: 'personal'}] : []})));
    if (url.pathname.startsWith('/i/users/me/listings-states/')) {
      const id = url.pathname.split('/').pop(), acquired = data.owned.has(id);
      return ok({uid: id, acquired, ownership: acquired ? [{slug: 'personal'}] : []});
    }
    if (request.method === 'POST') {const id = url.pathname.split('/')[3]; data.posts.push(id); data.owned.add(id); return ok(null);}
    if (url.pathname.startsWith('/i/listings/')) {
      const id = url.pathname.split('/').pop(), row = data.catalog.find(x => x.uid === id);
      return ok({uid: id, user: row.user, listingType: row.listingType, productType: row.productType, category: row.category, licenses: [{slug: 'personal', offerId: '0123456789abcdef0123456789abcdef', priceTier: {price: data.price, currencyCode: 'EUR'}}]});
    }
    throw Error('Unexpected mocked endpoint');
  }};
  const store = new FFC.MemoryStore();
  const create = () => new FFC.Collector({transport, store, safety: options.safety, now: () => time, wait: async delay => {time += delay;}});
  let collector = create();
  const api = {FFC, data, store, get collector() {return collector;}, now: () => time, advance: delay => {time += delay;}, restart: async () => {collector = create(); await collector.init(); return collector;},
    tick: async () => {time = Math.max(time, collector.status().nextRunAt || 0); return collector.tick();},
    runUntil: async predicate => {for (let i = 0; i < 2000; i++) {if (predicate(collector.status())) return collector.status(); await api.tick();} throw Error('Harness step budget exceeded');},
    init: async (scope = 'quixel', filters = null) => {await collector.init(); await collector.start(scope, filters); return api;}};
  return api;
}
export {loadCore, harness, QU, OTHER, uid};
