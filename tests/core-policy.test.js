'use strict';
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCore, QU, uid} from './helpers/core-harness.js';
const P = loadCore().policy;
test('effective zero prices are numeric, finite, and never contradicted by a positive discount price', () => {
  for (const tier of [{price: '0'}, {price: -1}, {price: NaN}, {price: 0, discountedPrice: 2}, {price: 2, discountedPrice: '0'}, null]) assert.equal(P.zero(tier), false);
  for (const tier of [{price: 0}, {price: 2, discountedPrice: 0}]) assert.equal(P.zero(tier), true);
});
test('ownership uses downloadable ownership rather than general access and rejects malformed rows', () => {
  assert.equal(P.ownership({uid: uid(1), acquired: true, ownership: []}, uid(1)), false);
  assert.equal(P.ownership({uid: uid(1), acquired: true, ownership: [{slug: 'personal'}]}, uid(1)), true);
  assert.throws(() => P.ownership({uid: uid(2), acquired: true}, uid(1)), /OWNERSHIP_SCHEMA/);
});
test('personal free offer wins; unknown prices cannot be called a proven paid exclusion', () => {
  const record = {uid: uid(1), seller: QU};
  const licenses = ['professional', 'personal'].map((slug, index) => ({slug, offerId: String(index).repeat(32), priceTier: {price: 0}}));
  assert.equal(P.freeOffer({uid: uid(1), user: {uid: QU}, licenses}, record).slug, 'personal');
  assert.throws(() => P.freeOffer({uid: uid(1), user: {uid: QU}, licenses: [{offerId: 'x'}]}, record), /PRICE_SCHEMA/);
});
test('network allowlist rejects hostile URLs, duplicate filters, malformed identities and offers', () => {
  const valid = '/i/listings/search?is_free=1&sort_by=-firstPublishedAt';
  assert.equal(P.validRequest({path: valid}), true);
  for (const path of ['https://www.fab.com' + valid, '//evil.example/i/listings/search?is_free=1', valid + '&is_free=0', valid + '#fragment', '/i/listings/../listings/search?is_free=1&sort_by=-firstPublishedAt', '/i/users/me?x=1', '/i/listings/' + '-'.repeat(36), valid + '&cursor=']) assert.equal(P.validRequest({path}), false, path);
  assert.equal(P.validRequest({path: '/i/listings/' + uid(1) + '/add-to-library', method: 'POST', offerId: '0123456789abcdef0123456789abcdef'}), true);
  assert.equal(P.validRequest({path: '/i/listings/' + uid(1) + '/add-to-library', method: 'POST', offerId: 'personal'}), false);
});
test('Retry-After dates and values are honored without capping long pauses', () => {
  const now = Date.parse('2026-12-01T10:00:00Z');
  assert.equal(P.retryAfter('600', now), now + 600000);
  assert.equal(P.retryAfter('7200', now), now + 7200000);
  assert.equal(P.retryAfter(null, now), now + 600000);
  assert.equal(P.retryAfter(' ', now), now + 600000);
  assert.equal(P.retryAfter('-1', now), now + 600000);
  for (const header of ['0', '60', '599', 'Tue, 01 Dec 2026 09:00:00 GMT', 'Tue, 01 Dec 2026 10:05:00 GMT']) assert.equal(P.retryAfter(header, now), now + 600000);
  assert.equal(P.retryAfter('Tue, 01 Dec 2026 12:00:00 GMT', now), now + 7200000);
});
