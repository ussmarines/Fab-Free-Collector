(function (root) {
  'use strict';
  const FFC = root.FFC = root.FFC || {};
  const QU = '45ea3429-f62c-4f17-aa15-5bb9dfcd0079';
  const UUID = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
  const OFFER = /^[a-f\d]{32}$/i;
  const fail = code => Object.assign(new Error(code), { code });
  const clean = value => String(value || '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, 500);
  function zero(tier) {
    if (!tier || typeof tier.price !== 'number' || !Number.isFinite(tier.price) || tier.price < 0) return false;
    if (tier.discountedPrice != null) return typeof tier.discountedPrice === 'number' && tier.discountedPrice === 0;
    return tier.price === 0;
  }
  function ownership(value, uid) {
    if (!value || value.uid !== uid || typeof value.acquired !== 'boolean') throw fail('OWNERSHIP_SCHEMA');
    if (value.ownership == null) return value.acquired;
    if (!Array.isArray(value.ownership) || value.ownership.some(x => !x || typeof x.slug !== 'string')) throw fail('OWNERSHIP_SCHEMA');
    return value.ownership.some(x => x.slug.length > 0);
  }
  function freeOffer(detail, record) {
    if (!detail || detail.uid !== record.uid || !UUID.test(detail.user?.uid) || detail.user.uid !== record.seller ||
        !Array.isArray(detail.licenses) || !detail.licenses.length) throw fail('DETAIL_SCHEMA');
    if (detail.licenses.some(l => l && zero(l.priceTier) && !OFFER.test(l.offerId || ''))) throw fail('OFFER_SCHEMA');
    const offers = detail.licenses.filter(l => l && OFFER.test(l.offerId || '') && zero(l.priceTier));
    const rank = l => ({personal: 0, professional: 1, 'uefn-reference-only': 3}[l.slug] ?? 2);
    if (offers.length) return offers.sort((a, b) => rank(a) - rank(b))[0];
    if (!detail.licenses.every(l => l && typeof l.priceTier?.price === 'number' && Number.isFinite(l.priceTier.price) && l.priceTier.price >= 0 &&
        (l.priceTier.discountedPrice == null || (typeof l.priceTier.discountedPrice === 'number' && Number.isFinite(l.priceTier.discountedPrice) && l.priceTier.discountedPrice >= 0)))) throw fail('PRICE_SCHEMA');
    return null;
  }
  function total(data) {
    const group = data?.aggregations?.listingType;
    if (group?.othersCount !== 0 || !group.buckets || Array.isArray(group.buckets) || typeof group.buckets !== 'object') throw fail('CATALOG_TOTAL_UNAVAILABLE');
    let result = 0;
    for (const bucket of Object.values(group.buckets)) {
      if (!Number.isSafeInteger(bucket?.docCount) || bucket.docCount < 0) throw fail('CATALOG_TOTAL_SCHEMA');
      result += bucket.docCount;
    }
    if (!Number.isSafeInteger(result)) throw fail('CATALOG_TOTAL_SCHEMA');
    return result;
  }
  function page(data, scope) {
    if (!Array.isArray(data?.results) || !data.cursors || !(data.cursors.next === null || (typeof data.cursors.next === 'string' && data.cursors.next.length > 0 && data.cursors.next.length <= 4096))) throw fail('PAGE_SCHEMA');
    if (!data.results.length && data.cursors.next !== null) throw fail('EMPTY_PAGE_WITH_CURSOR');
    for (const row of data.results) {
      if (!UUID.test(row?.uid) || !UUID.test(row.user?.uid) || typeof row.title !== 'string') throw fail('LISTING_SCHEMA');
      if (scope === 'quixel' && row.user.uid !== QU) throw fail('SELLER_MISMATCH');
    }
    return { items: data.results, next: data.cursors.next };
  }
  function retryAfter(value, now) {
    if (value == null || String(value).trim() === '') return now + 600000;
    const seconds = Number(value);
    if (Number.isFinite(seconds) && seconds < 0) return now + 600000;
    const date = Number.isFinite(seconds) ? now + seconds * 1000 : Date.parse(value);
    return Number.isFinite(date) ? Math.max(now + 600000, date) : now + 600000;
  }
  function validRequest(request) {
    if (!request || typeof request.path !== 'string') return false;
    if (!request.path.startsWith('/i/') || request.path.length > 12000 || /[#\u0000-\u0020\u007f]/.test(request.path)) return false;
    const method = request.method || 'GET';
    if (method === 'POST') {const match = /^\/i\/listings\/([^/]+)\/add-to-library$/.exec(request.path); return !!match && UUID.test(match[1]) && OFFER.test(request.offerId || '');}
    if (method !== 'GET') return false;
    if (request.path === '/i/users/me') return true;
    const single = /^\/i\/(?:users\/me\/listings-states|listings)\/([^/]+)$/.exec(request.path);
    if (single && UUID.test(single[1])) return true;
    let url;
    try {url = new URL(request.path, 'https://www.fab.com');} catch (_) {return false;}
    if (url.origin !== 'https://www.fab.com' || url.username || url.password || url.hash || url.pathname !== request.path.split('?')[0]) return false;
    if (url.origin === 'https://www.fab.com' && url.pathname === '/i/users/me/listings-states') {
      const ids = url.searchParams.getAll('listing_ids');
      return ids.length > 0 && ids.length <= 24 && new Set(ids).size === ids.length && ids.every(id => UUID.test(id)) && [...url.searchParams.keys()].every(k => k === 'listing_ids');
    }
    const keys = [...url.searchParams.keys()];
    return url.pathname === '/i/listings/search' && new Set(keys).size === keys.length &&
      keys.every(k => ['is_free', 'sort_by', 'seller', 'cursor', 'count', 'aggregate_on'].includes(k)) &&
      url.searchParams.get('is_free') === '1' && url.searchParams.get('sort_by') === '-firstPublishedAt' &&
      (!url.searchParams.has('seller') || url.searchParams.get('seller') === 'Quixel Megascans') &&
      (!url.searchParams.has('cursor') || (url.searchParams.get('cursor').length > 0 && url.searchParams.get('cursor').length <= 4096)) &&
      (url.searchParams.has('count') === url.searchParams.has('aggregate_on')) &&
      (!url.searchParams.has('count') || (url.searchParams.get('count') === '0' && url.searchParams.get('aggregate_on') === 'listing_type' && !url.searchParams.has('cursor')));
  }
  Object.assign(FFC, { policy: Object.freeze({ QU, UUID, fail, clean, zero, ownership, freeOffer, total, page, retryAfter, validRequest }) });
})(globalThis);
