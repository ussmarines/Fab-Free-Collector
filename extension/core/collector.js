(function (root) {
  'use strict';
  const FFC = root.FFC, P = FFC.policy;
  const clone = value => structuredClone(value);
  const CATEGORIES = ['pending', 'verifying', 'added', 'alreadyOwned', 'skipped', 'failed'];
  const RETRY_DELAYS = [30000, 60000, 120000, 240000, 480000, 600000];
  const TRANSIENT_GET = new Set(['NETWORK_ERROR', 'HTTP_408', 'HTTP_500', 'HTTP_502', 'HTTP_504', 'VALIDATION_EXPIRED']);
  const SCAN_RETRY = new Set(['SCAN_TOTAL_CHANGED', 'INCOMPLETE_SCAN', 'CATALOG_NO_PROGRESS', 'CURSOR_LOOP']);
  class YieldTick extends Error {}
  class Collector {
    constructor({transport, store = new FFC.IndexedDbStore(), now = Date.now, intervalMs = 350, wait = ms => new Promise(resolve => setTimeout(resolve, ms))} = {}) {
      if (!transport || typeof transport.request !== 'function') throw P.fail('TRANSPORT_REQUIRED');
      this.transport = transport; this.store = store; this.now = now; this.wait = wait;
      this.interval = Math.max(250, Number.isFinite(intervalMs) ? intervalMs : 350);
      this.meta = null; this._tail = Promise.resolve(); this._halt = false;
    }
    _serial(fn) { const result = this._tail.then(fn); this._tail = result.catch(() => {}); return result; }
    async init() {
      return this._serial(async () => {
        await this.store.init(); this.meta = await this.store.loadMeta();
        if (!this.meta) await this._save(this._initial());
        if (this.meta.version !== 1) throw P.fail('CHECKPOINT_VERSION');
        const draft = clone(this.meta);
        const missingRetryFields = ['retryUntil', 'retryAttempts', 'retryReason'].some(key => !Object.hasOwn(draft, key));
        draft.retryUntil = draft.retryUntil || 0; draft.retryAttempts = draft.retryAttempts || 0; draft.retryReason = draft.retryReason || null;
        let invalid = false;
        for (const scan of draft.scans) if (scan.complete && !this._verifiedScan(scan)) {scan.complete = false; invalid = true;}
        if (invalid || (draft.state === 'completed' && !this._verifiedScans(draft))) {
          await this._save({...draft, state: 'blocked', error: 'SCAN_REVALIDATION_REQUIRED'});
        } else if (missingRetryFields) await this._save(draft);
        return this.status();
      });
    }
    _initial() {return {version: 1, revision: 0, state: 'idle', scope: null, step: 'idle', error: null, scans: [], scanIndex: 0,
      accountGuard: null, current: null, batch: [], batchQueue: [], nextRequestAt: 0, cooldownUntil: 0, intervalMs: this.interval,
      retryUntil: 0, retryAttempts: 0, retryReason: null,
      requests: 0, rateLimits: 0, counts: Object.fromEntries(['total', ...CATEGORIES].map(k => [k, 0]))};}
    async _save(meta, records = [], clear = false) {
      const draft = clone(meta), previous = clear ? [] : await this.store.getMany(records.map(r => r.uid));
      records.forEach((record, index) => {
        const old = previous[index];
        if (!old) draft.counts.total++;
        else draft.counts[old.status]--;
        draft.counts[record.status]++;
      });
      this.meta = await this.store.commit(draft, records, {clear, expectedRevision: this.meta?.revision || 0});
    }
    async start(scope = 'quixel') {
      return this._serial(async () => {
        if (!['quixel', 'all'].includes(scope)) throw P.fail('SCOPE_INVALID');
        if (!this.meta) throw P.fail('INIT_REQUIRED');
        if (this.meta.state === 'running' || this.meta.counts.verifying) throw P.fail('RUN_EXISTS');
        const meta = this._initial(); meta.scope = scope; meta.state = 'running'; meta.step = 'initial-auth';
        meta.accountGuard = this.meta.accountGuard; meta.cooldownUntil = this.meta.cooldownUntil;
        meta.retryUntil = this.meta.retryUntil || 0;
        meta.intervalMs = Math.max(this.interval, this.meta.intervalMs || this.interval);
        meta.nextRequestAt = this.meta.nextRequestAt; meta.startedAt = this.now();
        meta.scans = (scope === 'all' ? ['quixel', 'all'] : ['quixel']).map(value => ({scope: value, generation: 1, expected: null, expectedAfter: null, pages: 0, unique: 0, complete: false, cursor: null, cursors: []}));
        this._halt = false; await this._save(meta, [], true); return this.status();
      });
    }
    async pause() { this._halt = true; return this._serial(async () => {if (this.meta.state === 'running') await this._save({...this.meta, state: 'paused'}); return this.status();}); }
    async stop() { this._halt = true; return this._serial(async () => {await this._save({...this.meta, state: 'stopped'}); return this.status();}); }
    async resume() { return this._serial(async () => {
      if (!['paused', 'stopped', 'blocked'].includes(this.meta.state) || this.meta.step === 'idle') throw P.fail('NOT_RESUMABLE');
      this._halt = false;
      while (this.meta.counts.failed) {
        const failed = await this.store.failedBatch(24);
        if (!failed.length) throw P.fail('CHECKPOINT_COUNTS');
        await this._save(this.meta, failed.map(record => ({...record, status: 'pending', attempts: 0, hasWriteAttempt: record.hasWriteAttempt || record.attempts > 0, reason: null})));
      }
      if (this.meta.error?.startsWith('RETRY_EXHAUSTED_')) await this._save({...this.meta, retryAttempts: 0, retryReason: null});
      const verifying = this.meta.current?.status === 'verifying';
      const scanBlocked = this.meta.error === 'SCAN_REVALIDATION_REQUIRED' || (this.meta.state === 'blocked' && ['summary', 'catalog', 'summary-after', 'scan-final-auth', 'scan-auth', 'initial-auth'].includes(this.meta.step));
      if (scanBlocked && !verifying) await this._restartScan(this._firstUnverifiedScan());
      else await this._save({...this.meta, state: 'running', error: null});
      return this.status();
    }); }
    status() {
      if (!this.meta) return {state: 'idle', initialized: false};
      const m = this.meta;
      return {initialized: true, state: m.state, phase: m.step.includes('scan') || m.step.startsWith('summary') || m.step === 'catalog' ? 'scan' : m.step.includes('confirm') ? 'verify' : m.step.includes('auth') ? 'auth' : m.step,
        scope: m.scope, nextRunAt: Math.max(m.nextRequestAt || 0, m.cooldownUntil || 0, m.retryUntil || 0), cooldownUntil: m.cooldownUntil || 0,
        retryUntil: m.retryUntil || 0, retryAttempts: m.retryAttempts || 0, retryReason: m.retryReason || null,
        error: m.error, counts: clone(m.counts), requests: m.requests, rateLimits: m.rateLimits,
        scans: m.scans.map(({scope, expected, expectedAfter, pages, unique, complete}) => ({scope, expected, expectedAfter: expectedAfter ?? null, pages, unique, complete})),
        current: m.current ? {uid: m.current.uid, title: m.current.title, status: m.current.status} : null};
    }
    _publicRecord(r) {
      const {uid, title, seller, status, reason, license, currency, verifiedAt} = r;
      return {uid, title, seller, url: 'https://www.fab.com/' + (reason === 'BUNDLE_REQUIRES_SITE_FLOW' ? 'bundles/' : 'listings/') + uid, status, ...(reason ? {reason} : {}), ...(license ? {license} : {}), ...(currency ? {currency} : {}), ...(verifiedAt ? {verifiedAt} : {}), ...(status === 'added' ? {price: 0} : {})};
    }
    async exportReport() { return this._serial(async () => ({version: 1, exportedAt: new Date(this.now()).toISOString(), status: this.status(), records: (await this.store.list()).map(r => this._publicRecord(r))})); }
    async reviewReport({offset = 0, limit = 50} = {}) {return this._serial(async () => {
      if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw P.fail('REVIEW_RANGE');
      const rows = await this.store.reviewBatch(offset, limit);
      return {status: this.status(), records: rows.slice(0, limit).map(r => this._publicRecord(r)), offset, limit, hasMore: rows.length > limit};
    });}
    async _request(path, {method = 'GET', offerId, inline = false} = {}) {
      if (this._halt) throw new YieldTick();
      if (!P.validRequest({path, method, offerId})) throw P.fail('ENDPOINT_BLOCKED');
      if (this.now() < this.meta.cooldownUntil) throw new YieldTick();
      const delay = this.meta.nextRequestAt - this.now();
      if (delay > 0) {if (!inline || delay > 5000) throw new YieldTick(); await this.wait(delay);}
      if (this._halt || this.now() < this.meta.cooldownUntil) throw new YieldTick();
      await this._save({...this.meta, requests: this.meta.requests + 1, nextRequestAt: this.now() + this.meta.intervalMs});
      let response;
      try { response = await this.transport.request({path, method, ...(offerId ? {offerId} : {})}); }
      catch (error) {
        const code = error?.code || error?.message;
        if (code === 'USER_PAUSED') {this._halt = true; await this._save({...this.meta, state: 'paused'}); throw new YieldTick();}
        if (typeof code === 'string' && /^[A-Z0-9_]{1,80}$/.test(code) && /^(?:AUTH_OR_ACCESS_|ACCOUNT_CHANGED|SIGN_IN_REQUIRED|CSRF_|INVALID_|FREE_FILTER_|RESPONSE_|UNEXPECTED_)/.test(code)) throw P.fail(code);
        throw P.fail(method === 'POST' ? 'WRITE_UNCERTAIN' : 'NETWORK_ERROR');
      }
      if (!response || !Number.isInteger(response.status)) throw P.fail(method === 'POST' ? 'WRITE_UNCERTAIN' : 'RESPONSE_SCHEMA');
      if (response.status === 401 || response.status === 403) throw P.fail('AUTH_OR_ACCESS_' + response.status);
      if (response.status === 429 || (method === 'GET' && response.status === 503)) {
        await this._save({...this.meta, cooldownUntil: Math.max(this.meta.cooldownUntil, P.retryAfter(response.retryAfter, this.now())), rateLimits: this.meta.rateLimits + 1, intervalMs: Math.min(3000, this.meta.intervalMs * 2)});
        throw new YieldTick();
      }
      if (response.status < 200 || response.status >= 300) throw P.fail(method === 'POST' && response.status >= 500 ? 'WRITE_UNCERTAIN' : 'HTTP_' + response.status);
      this._tickHadRequest = true;
      return response.json;
    }
    async _account(inline = false) {
      const value = await this._request('/i/users/me', {inline});
      if (value?.isAnonymous === true) throw P.fail('SIGN_IN_REQUIRED');
      if (typeof value?.uid !== 'string' || !/^[\w-]{1,128}$/.test(value.uid) || ['anonymous', 'null', 'undefined'].includes(value.uid.toLowerCase())) throw P.fail('ACCOUNT_SCHEMA');
      const bytes = await root.crypto.subtle.digest('SHA-256', new TextEncoder().encode(value.uid));
      const guard = Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');
      if (this.meta.accountGuard && this.meta.accountGuard !== guard) throw P.fail('ACCOUNT_CHANGED');
      if (!this.meta.accountGuard) await this._save({...this.meta, accountGuard: guard});
      return this.now();
    }
    _query(scan, extra = {}) {
      const params = new URLSearchParams({is_free: '1', sort_by: '-firstPublishedAt', ...extra});
      if (scan.scope === 'quixel') params.set('seller', 'Quixel Megascans');
      return '/i/listings/search?' + params;
    }
    _verifiedScan(scan) {
      return scan?.complete === true && Number.isSafeInteger(scan.expected) && scan.expected >= 0 &&
        scan.expected === scan.expectedAfter && scan.expected === scan.unique;
    }
    _verifiedScans(meta = this.meta) { return meta.scans.length > 0 && meta.scans.every(scan => this._verifiedScan(scan)); }
    _firstUnverifiedScan() {const index = this.meta.scans.findIndex(scan => !this._verifiedScan(scan)); return index < 0 ? 0 : index;}
    _scanToken(scan) {return scan.generation ? `${scan.scope}:${scan.generation}` : scan.scope;}
    async _restartScan(index, recovery = null) {
      const draft = clone(this.meta);
      for (let i = index; i < draft.scans.length; i++) {
        const scan = draft.scans[i];
        Object.assign(scan, {generation: (scan.generation || 0) + 1, restarts: recovery && i === index ? recovery.attempt : 0, expected: null, expectedAfter: null, pages: 0, unique: 0, complete: false, cursor: null, cursors: []});
      }
      await this._save({...draft, state: 'running', error: null, scanIndex: index, step: 'scan-auth', current: null, batch: [], batchQueue: [], observedOwned: null,
        retryUntil: Math.max(draft.retryUntil || 0, recovery?.until || 0), retryAttempts: recovery?.attempt || 0, retryReason: recovery?.reason || null});
    }
    async _recover(code) {
      if (TRANSIENT_GET.has(code)) {
        const attempt = (TRANSIENT_GET.has(this.meta.retryReason) ? this.meta.retryAttempts || 0 : 0) + 1;
        if (attempt > RETRY_DELAYS.length) throw P.fail('RETRY_EXHAUSTED_' + code);
        await this._save({...this.meta, retryUntil: this.now() + RETRY_DELAYS[attempt - 1], retryAttempts: attempt, retryReason: code});
        return true;
      }
      if (SCAN_RETRY.has(code)) {
        const index = this._firstUnverifiedScan(), attempt = (this.meta.scans[index].restarts || 0) + 1;
        if (attempt > 3) throw P.fail('SCAN_RETRY_EXHAUSTED_' + code);
        await this._restartScan(index, {attempt, until: this.now() + RETRY_DELAYS[attempt - 1], reason: code});
        return true;
      }
      return false;
    }
    async _scanPage() {
      const index = this.meta.scanIndex, scan = this.meta.scans[index];
      const data = P.page(await this._request(this._query(scan, scan.cursor ? {cursor: scan.cursor} : {})), scan.scope);
      if (data.next && scan.cursors.includes(data.next)) throw P.fail('CURSOR_LOOP');
      const ids = [...new Set(data.items.map(r => r.uid))], old = await this.store.getMany(ids), byId = new Map(data.items.map(r => [r.uid, r]));
      const draft = clone(this.meta), current = draft.scans[index];
      const records = ids.map((uid, i) => {
        const row = byId.get(uid), record = old[i] || {uid, seller: row.user.uid, title: P.clean(row.title), status: 'pending', priority: row.user.uid === P.QU ? 0 : 1, seen: []};
        if (record.seller !== row.user.uid) throw P.fail('SELLER_CHANGED');
        const token = this._scanToken(scan);
        if (!record.seen.includes(token)) {
          record.seen = record.seen.filter(value => value !== scan.scope && !value.startsWith(scan.scope + ':'));
          record.seen.push(token); current.unique++;
        }
        return record;
      });
      current.pages++; current.cursor = data.next;
      let scanError = data.next !== null && current.unique === scan.unique ? 'CATALOG_NO_PROGRESS' : null;
      if (data.next) current.cursors.push(data.next);
      if (data.next === null) {
        if (!scanError) draft.step = 'summary-after';
      }
      await this._save(draft, records);
      if (scanError) throw P.fail(scanError);
    }
    async _finishCurrent(status, extra = {}) {
      const record = {...this.meta.current, ...extra, status};
      delete record.offer; delete record.offerAt;
      const queue = this._verifiedScans() ? [...this.meta.batchQueue] : [], next = queue.length ? await this.store.get(queue.shift()) : null;
      await this._save({...this.meta, current: next || null, batchQueue: queue, step: next ? 'detail' : 'select', observedOwned: null}, [record]);
    }
    async _write() {
      let record = this.meta.current;
      if (this.now() - record.offerAt > 10000) {
        const detail = await this._request('/i/listings/' + record.uid, {inline: true});
        const offer = P.freeOffer(detail, record);
        if (!offer) {await this._finishCurrent('skipped', {reason: 'NO_FREE_OFFER'}); return;}
        if (detail.listingType === 'bundle') {await this._finishCurrent('skipped', {reason: 'BUNDLE_REQUIRES_SITE_FLOW'}); return;}
        if (offer.priceTier.price > 0 && offer.priceTier.discountedPrice === 0) {await this._finishCurrent('skipped', {reason: 'PROMOTION_REQUIRES_SITE_FLOW'}); return;}
        record = {...record, offer, offerAt: this.now(), license: offer.slug || '', currency: P.clean(offer.priceTier.currencyCode)};
        await this._save({...this.meta, current: record}, [record]);
      }
      // Also cover a fresh queued offer restored from a version that did not
      // distinguish zero promotions from permanently free listings.
      if (record.offer.priceTier.price > 0 && record.offer.priceTier.discountedPrice === 0) {await this._finishCurrent('skipped', {reason: 'PROMOTION_REQUIRES_SITE_FLOW'}); return;}
      const accountAt = await this._account(true);
      const delay = Math.max(0, this.meta.nextRequestAt - this.now());
      if (delay) await this.wait(delay);
      if (this._halt || this.now() < this.meta.cooldownUntil) throw new YieldTick();
      if (this.now() - accountAt > 10000 || this.now() - record.offerAt > 10000) throw P.fail('VALIDATION_EXPIRED');
      record = {...record, status: 'verifying', attempts: (record.attempts || 0) + 1, hasWriteAttempt: true};
      // Commit uncertainty BEFORE sending. A suspended worker must read ownership instead of repeating a POST.
      await this._save({...this.meta, current: record, step: 'confirm-auth-before'}, [record]);
      try {await this._request('/i/listings/' + record.uid + '/add-to-library', {method: 'POST', offerId: record.offer.offerId, inline: true});}
      catch (error) {if (!(error instanceof YieldTick) && error.code !== 'WRITE_UNCERTAIN') throw error;}
    }
    async tick() {
      return this._serial(async () => {
        if (!this.meta) throw P.fail('INIT_REQUIRED');
        if (this.meta.state !== 'running' || this._halt || this.now() < Math.max(this.meta.cooldownUntil, this.meta.nextRequestAt, this.meta.retryUntil || 0)) return this.status();
        this._tickHadRequest = false;
        try {
          const step = this.meta.step;
          if (['initial-auth', 'scan-auth'].includes(step)) {await this._account(); await this._save({...this.meta, step: 'summary'});}
          else if (step === 'summary') {
            const draft = clone(this.meta), scan = draft.scans[draft.scanIndex];
            scan.expected = P.total(await this._request(this._query(scan, {count: '0', aggregate_on: 'listing_type'})));
            await this._save({...draft, ...{revision: this.meta.revision, requests: this.meta.requests, nextRequestAt: this.meta.nextRequestAt, accountGuard: this.meta.accountGuard}, step: 'catalog'});
          } else if (step === 'catalog') await this._scanPage();
          else if (step === 'summary-after') {
            const scan = this.meta.scans[this.meta.scanIndex];
            const expectedAfter = P.total(await this._request(this._query(scan, {count: '0', aggregate_on: 'listing_type'})));
            const draft = clone(this.meta); draft.scans[draft.scanIndex].expectedAfter = expectedAfter;
            await this._save({...draft, step: 'scan-final-auth'});
          } else if (step === 'scan-final-auth') {
            await this._account();
            const draft = clone(this.meta), scan = draft.scans[draft.scanIndex];
            if (!Number.isSafeInteger(scan.expected) || scan.expected < 0 || !Number.isSafeInteger(scan.expectedAfter) || scan.expectedAfter < 0) throw P.fail('CATALOG_TOTAL_SCHEMA');
            if (scan.expected !== scan.expectedAfter) throw P.fail('SCAN_TOTAL_CHANGED');
            if (scan.unique !== scan.expected) throw P.fail('INCOMPLETE_SCAN');
            scan.complete = true; scan.cursors = []; draft.scanIndex++;
            draft.step = draft.scanIndex < draft.scans.length ? 'scan-auth' : 'select';
            await this._save(draft);
          }
          else if (step === 'select') {
            if (!this._verifiedScans()) {await this._restartScan(this._firstUnverifiedScan()); return this.status();}
            const records = await this.store.pendingBatch(24, this.now());
            const finalScan = this.meta.scans.find(scan => scan.scope === this.meta.scope);
            const eligible = [], stale = [];
            for (const record of records) {
              if (record.seen.includes(this._scanToken(finalScan))) eligible.push(record);
              else stale.push({...record, status: 'skipped', reason: 'NOT_IN_VERIFIED_CATALOG'});
            }
            if (records.length) await this._save({...this.meta, current: eligible[0] || null, batch: eligible, step: eligible.length ? 'claim-auth-before' : 'select'}, stale);
            else if (this.meta.counts.pending) {
              const next = await this.store.nextPendingAt();
              if (!Number.isFinite(next) || next <= this.now()) throw P.fail('CHECKPOINT_COUNTS');
              await this._save({...this.meta, retryUntil: next, retryReason: 'ITEM_RETRY_WAIT', retryAttempts: 0});
            }
            else if (this.meta.counts.verifying || this.meta.counts.failed || this.meta.scans.some(s => !s.complete)) throw P.fail('UNRESOLVED_ITEMS');
            else await this._save({...this.meta, state: 'completed', step: 'completed', finishedAt: this.now()});
          } else if (step === 'claim-auth-before') {await this._account(); await this._save({...this.meta, step: 'state-before'});}
          else if (step === 'state-before') {
            const batch = this.meta.batch, params = new URLSearchParams();
            for (const record of batch) params.append('listing_ids', record.uid);
            const rows = await this._request('/i/users/me/listings-states?' + params);
            if (!Array.isArray(rows) || rows.length !== batch.length) throw P.fail('BATCH_OWNERSHIP_SCHEMA');
            const expected = new Set(batch.map(r => r.uid)), seen = new Set(), owned = [];
            for (const row of rows) {
              if (!expected.has(row?.uid) || seen.has(row.uid)) throw P.fail('BATCH_OWNERSHIP_SCHEMA');
              seen.add(row.uid); if (P.ownership(row, row.uid)) owned.push(row.uid);
            }
            await this._save({...this.meta, observedOwned: owned, step: 'claim-auth-after'});
          } else if (step === 'claim-auth-after') {
            await this._account();
            const owned = new Set(this.meta.observedOwned), records = this.meta.batch.filter(r => owned.has(r.uid)).map(r => ({...r,
              status: r.hasWriteAttempt || r.attempts > 0 ? 'added' : 'alreadyOwned', retryAt: 0, reason: null,
              ...(r.hasWriteAttempt || r.attempts > 0 ? {verifiedAt: new Date(this.now()).toISOString()} : {})}));
            const remaining = this.meta.batch.filter(r => !owned.has(r.uid));
            await this._save({...this.meta, batch: [], current: remaining[0] || null, batchQueue: remaining.slice(1).map(r => r.uid), step: remaining.length ? 'detail' : 'select', observedOwned: null}, records);
          } else if (step === 'detail') {
            const record = this.meta.current, detail = await this._request('/i/listings/' + record.uid), offer = P.freeOffer(detail, record);
            if (!offer) await this._finishCurrent('skipped', {reason: 'NO_FREE_OFFER'});
            else if (detail.listingType === 'bundle') await this._finishCurrent('skipped', {reason: 'BUNDLE_REQUIRES_SITE_FLOW'});
            else if (offer.priceTier.price > 0 && offer.priceTier.discountedPrice === 0) await this._finishCurrent('skipped', {reason: 'PROMOTION_REQUIRES_SITE_FLOW'});
            else {const updated = {...record, offer, offerAt: this.now(), license: offer.slug || '', currency: P.clean(offer.priceTier.currencyCode)}; await this._save({...this.meta, current: updated, step: 'write'}, [updated]);}
          } else if (step === 'write') await this._write();
          else if (step === 'confirm-auth-before') {await this._account(); await this._save({...this.meta, step: 'confirm'});}
          else if (step === 'confirm') {
            const record = this.meta.current, value = await this._request('/i/users/me/listings-states/' + record.uid);
            await this._save({...this.meta, observedOwned: P.ownership(value, record.uid), step: 'confirm-auth-after'});
          } else if (step === 'confirm-auth-after') {
            await this._account();
            if (this.meta.observedOwned) await this._finishCurrent('added', {verifiedAt: new Date(this.now()).toISOString()});
            else if ((this.meta.current.attempts || 0) >= 3) await this._finishCurrent('failed', {reason: 'ACQUISITION_UNCONFIRMED'});
            else await this._finishCurrent('pending', {retryAt: this.now() + 600000, reason: 'ACQUISITION_UNCONFIRMED'});
          } else throw P.fail('CHECKPOINT_STEP');
          if (this._tickHadRequest && (this.meta.retryAttempts || this.meta.retryUntil || this.meta.retryReason)) await this._save({...this.meta, retryUntil: 0, retryAttempts: 0, retryReason: null});
        } catch (error) {
          if (!(error instanceof YieldTick)) {
            let code = error?.code && /^[A-Z0-9_]+$/.test(error.code) ? error.code : 'INTERNAL_ERROR';
            try {if (await this._recover(code)) return this.status();}
            catch (recoveryError) {code = recoveryError?.code && /^[A-Z0-9_]+$/.test(recoveryError.code) ? recoveryError.code : 'STORAGE_FAILURE';}
            try {await this._save({...this.meta, state: 'blocked', error: code});}
            catch (_) {this.meta = {...this.meta, state: 'blocked', error: code.startsWith('STORAGE_') ? code : 'STORAGE_FAILURE'};}
          }
        }
        return this.status();
      });
    }
  }
  FFC.Collector = Collector;
})(globalThis);
