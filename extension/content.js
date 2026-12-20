/* This isolated script never exposes cookies or a page-callable message bridge. */
(() => {
  'use strict';
  const api = globalThis.browser ?? globalThis.chrome;
  if (!api?.runtime?.id || location.origin !== 'https://www.fab.com' || window.top !== window) return;
  const origin = 'https://www.fab.com';
  const id = '[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}';
  const detail = new RegExp(`^/i/listings/(${id})$`, 'i');
  const state = new RegExp(`^/i/users/me/listings-states/(${id})$`, 'i');
  const add = new RegExp(`^/i/listings/(${id})/add-to-library$`, 'i');
  function validate(request) {
    if (!request || typeof request.path !== 'string' || request.path.length > 12000) throw Error('INVALID_REQUEST');
    const url = new URL(request.path, origin);
    if (url.origin !== origin || !request.path.startsWith('/i/') || url.hash || url.username || url.password) throw Error('INVALID_ENDPOINT');
    const method = request.method ?? 'GET';
    if (method === 'POST') {
      if (!add.test(url.pathname) || url.search || !/^[a-f0-9]{32}$/i.test(request.offerId)) throw Error('INVALID_WRITE');
    } else if (method === 'GET') {
      if (url.pathname === '/i/listings/search') {
        const allowed = new Set(['channels', 'seller', 'is_free', 'sort_by', 'cursor', 'count', 'aggregate_on']);
        const seen = new Set();
        for (const [key] of url.searchParams) { if (!allowed.has(key) || seen.has(key)) throw Error('INVALID_QUERY'); seen.add(key); }
        if (seen.has('channels') && (seen.has('seller') ||
          !['metahuman', 'unreal-engine', 'uefn'].includes(url.searchParams.get('channels')))) throw Error('INVALID_QUERY');
        if (url.searchParams.get('is_free') !== '1') throw Error('FREE_FILTER_REQUIRED');
      } else if (url.pathname === '/i/users/me/listings-states') {
        const entries = [...url.searchParams];
        if (!entries.length || entries.length > 24 || entries.some(([key, value]) => key !== 'listing_ids' || !new RegExp(`^${id}$`, 'i').test(value))) throw Error('INVALID_STATE_QUERY');
      } else if (!(url.pathname === '/i/users/me' || detail.test(url.pathname) || state.test(url.pathname)) || url.search) throw Error('INVALID_ENDPOINT');
    } else throw Error('INVALID_METHOD');
    return { url, method };
  }
  async function execute(request) {
    const { url, method } = validate(request);
    const controller = new AbortController();
    const deadline = setTimeout(() => controller.abort(), 20000);
    try {
      const options = { method, credentials: 'include', redirect: 'error', signal: controller.signal, headers: { accept: 'application/json' } };
      if (method === 'POST') {
        const raw = document.cookie.match(/(?:^|;\s*)fab_csrftoken=([^;]+)/)?.[1];
        if (!raw) throw Error('CSRF_MISSING');
        options.headers['x-csrftoken'] = decodeURIComponent(raw);
        const body = new FormData(); body.append('offer_id', request.offerId); options.body = body;
      }
      if (method === 'POST' && (!Number.isFinite(request.validUntil) || Date.now() > request.validUntil)) throw Error('VALIDATION_EXPIRED');
      const response = await fetch(url.href, options);
      const retryAfter = response.headers.get('retry-after');
      if (!response.ok) return { status: response.status, json: null, retryAfter };
      const type = response.headers.get('content-type') ?? '';
      const length = Number(response.headers.get('content-length'));
      if (length > 8 * 1024 * 1024) throw Error('RESPONSE_TOO_LARGE');
      const text = await response.text();
      if (text.length > 8 * 1024 * 1024) throw Error('RESPONSE_TOO_LARGE');
      if (!text && method === 'POST') return { status: response.status, json: null, retryAfter };
      if (!type.includes('application/json')) throw Error('UNEXPECTED_RESPONSE');
      let json; try { json = JSON.parse(text); } catch { throw Error('UNEXPECTED_RESPONSE'); }
      return { status: response.status, json, retryAfter };
    } finally { clearTimeout(deadline); }
  }
  api.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== api.runtime.id || message?.type !== 'FFC_REQUEST') return false;
    // Only the extension's background context may ask for network access.
    if (sender.tab || (sender.url && !sender.url.startsWith(api.runtime.getURL('')))) return false;
    execute(message.request).then(result => respond({ ok: true, result }), error => {
      const allowed = /^(VALIDATION_EXPIRED$|INVALID_|FREE_FILTER_|CSRF_MISSING|RESPONSE_TOO_LARGE|UNEXPECTED_RESPONSE)/;
      respond({ ok: false, error: allowed.test(error.message) ? error.message : error.name === 'AbortError' ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR' });
    });
    return true;
  });
})();
