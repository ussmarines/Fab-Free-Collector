(function (root) {
  'use strict';
  const FFC = root.FFC, P = FFC.policy;
  const clone = value => structuredClone(value);
  const CATEGORIES = ['pending', 'verifying', 'added', 'alreadyOwned', 'skipped', 'failed'];
  const RETRY_DELAYS = [30000, 60000, 120000, 240000, 480000, 600000];
  const TRANSIENT_GET = new Set(['NETWORK_ERROR', 'HTTP_408', 'HTTP_500', 'HTTP_502', 'HTTP_503', 'HTTP_504', 'VALIDATION_EXPIRED']);
  const SCAN_RETRY = new Set(['INCOMPLETE_SCAN', 'CATALOG_NO_PROGRESS', 'CURSOR_LOOP']);
  const isBundle = row => row?.listingType === 'bundle' || row?.productType === 'bundle';
  const OWNERSHIP_TTL = 30000;
  const MISSING_DETAIL = Symbol('missing detail');
  class YieldTick extends Error {}
  class BeforeDispatch extends YieldTick {}
  // Conflicting duplicates need a detail read, regardless of page or row order.
  const combineMatch = (previous, next) => previous === undefined || previous === next ? next : null;
  class Collector {
    constructor({transport, store = new FFC.IndexedDbStore(), safety = null, now = Date.now, intervalMs = 350, wait = ms => new Promise(resolve => setTimeout(resolve, ms))} = {}) {
      if (!transport || typeof transport.request !== 'function') throw P.fail('TRANSPORT_REQUIRED');
      this.transport = transport; this.store = store; this.safety = safety; this.now = now; this.wait = wait;
      this.interval = Math.max(250, Number.isFinite(intervalMs) ? intervalMs : 350);
      this.meta = null; this._tail = Promise.resolve(); this._halt = false;
    }
    _serial(fn) { const result = this._tail.then(fn); this._tail = result.catch(() => {}); return result; }
    _readKey(meta) {
      return meta.current ? meta.current.uid + ':' + meta.step : meta.step;
    }
    _retryRead(meta, code) {
      // Replaying account and ownership checks on wake must not reset a different failed operation.
      const key = this._readKey(meta);
      const attempt = (meta.readRetries?.[key] || 0) + 1;
      if (attempt > RETRY_DELAYS.length) return {...meta, state: 'blocked', error: 'RETRY_EXHAUSTED_' + code,
        retryAttempts: RETRY_DELAYS.length, retryReason: code};
      return {...this._freshChecks(meta), readRetries: {...meta.readRetries, [key]: attempt},
        retryUntil: this.now() + RETRY_DELAYS[attempt - 1], retryAttempts: attempt, retryReason: code};
    }
    _freshChecks(meta) {
      // A wait or suspension invalidates the entire batch. Reconcile any pending POST first.
      if (['confirm-auth-before', 'confirm', 'confirm-auth-after'].includes(meta.step)) {
        return {...meta, step: 'confirm-auth-before', observedOwned: null, batchQueue: []};
      }
      if (!['state-before', 'claim-auth-after', 'detail', 'write'].includes(meta.step)) return meta;
      const price = meta.current?.offer?.priceTier;
      // Preserve the legacy promotion exclusion. This path can only skip, never write.
      if (meta.step === 'write' && price?.price > 0 && price.discountedPrice === 0) return {...meta, batchQueue: []};
      return {...meta, step: 'select', batch: [], batchQueue: [], current: null, observedOwned: null};
    }
    async init() {
      return this._serial(async () => {
        await this.store.init(); this.meta = await this.store.loadMeta();
        if (!this.meta) await this._save(this._initial());
        if (this.meta.version !== 1) throw P.fail('CHECKPOINT_VERSION');
        if ((this.meta.scope && !P.validFilters(this.meta.scope, this.meta.filters ?? null)) ||
            (this.meta.step === 'replacement-auth' && !P.validFilters(this.meta.pendingScope, this.meta.pendingFilters ?? null))) {
          throw P.fail('CHECKPOINT_VERSION');
        }
        const saved = this.safety && (await this.safety.get('collectorSafety')).collectorSafety;
        this._hasSafety = Boolean(saved);
        const draft = clone(this.meta);
        if (draft.dispatchPending) {
          draft.nextRequestAt = Math.max(draft.nextRequestAt, this.now() + draft.intervalMs);
          draft.dispatchPending = false;
        }
        if (saved) {
          draft.cooldownUntil = Math.max(draft.cooldownUntil || 0, saved.cooldownUntil || 0);
          draft.intervalMs = Math.max(draft.intervalMs || this.interval, saved.intervalMs || 0);
          if (draft.state === 'running') {
            draft.state = ['paused', 'stopped'].includes(saved.state) ? saved.state : 'blocked';
            if (draft.state === 'blocked') draft.error = 'STORAGE_FAILURE';
          }
        }
        if (!draft.readRetries) {
          draft.readRetries = TRANSIENT_GET.has(draft.retryReason) && draft.retryAttempts > 0
            ? {[this._readKey(draft)]: draft.retryAttempts} : {};
        }
        const missingRetryFields = ['retryUntil', 'retryAttempts', 'retryReason'].some(key => !Object.hasOwn(draft, key));
        draft.retryUntil = draft.retryUntil || 0; draft.retryAttempts = draft.retryAttempts || 0; draft.retryReason = draft.retryReason || null;
        let invalid = false;
        for (const scan of draft.scans) if (scan.complete && !this._verifiedScan(scan)) {scan.complete = false; invalid = true;}
        // Older versions could queue STOP after the final commit, then block on resume.
        const lateStop = draft.step === 'completed' && (draft.state === 'stopped' ||
          (draft.state === 'blocked' && draft.error === 'CHECKPOINT_STEP'));
        if (invalid || ((lateStop || draft.state === 'completed') && !this._verifiedScans(draft))) {
          await this._save({...draft, state: 'blocked', error: 'SCAN_REVALIDATION_REQUIRED'});
        } else if (lateStop) {
          const c = draft.counts;
          const complete = !c.pending && !c.failed && !c.verifying && !draft.current &&
            c.total === c.added + c.alreadyOwned + c.skipped && Number.isFinite(draft.finishedAt);
          await this._save({...draft, state: complete ? 'completed' : 'blocked', step: complete ? 'completed' : 'select',
            error: complete ? null : 'CHECKPOINT_COUNTS'});
        } else {
          const fresh = draft.state === 'running' ? this._freshChecks(draft) : draft;
          if (fresh !== draft || !this.meta.readRetries || missingRetryFields || saved || this.meta.dispatchPending) await this._save(fresh);
        }
        return this.status();
      });
    }
    _initial() {return {version: 1, revision: 0, state: 'idle', scope: null, step: 'idle', error: null, scans: [], scanIndex: 0,
      accountGuard: null, current: null, batch: [], batchQueue: [], nextRequestAt: 0, cooldownUntil: 0, intervalMs: this.interval,
      readRetries: {}, retryUntil: 0, retryAttempts: 0, retryReason: null,
      requests: 0, rateLimits: 0, counts: Object.fromEntries(['total', ...CATEGORIES].map(k => [k, 0]))};}
    async _save(meta, records = [], clear = false) {
      const draft = clone(meta), previous = clear ? [] : await this.store.getMany(records.map(r => r.uid));
      records.forEach((record, index) => {
        const old = previous[index];
        if (old && old.status !== 'excluded') { draft.counts.total--; draft.counts[old.status]--; }
        if (record.status !== 'excluded') { draft.counts.total++; draft.counts[record.status]++; }
      });
      if (records.length && draft.readRetries && Object.keys(draft.readRetries).length) {
        const settled = new Set(records.filter(r => !['pending', 'verifying'].includes(r.status)).map(r => r.uid));
        for (const key of Object.keys(draft.readRetries)) {
          if (settled.has(key.split(':')[0])) delete draft.readRetries[key];
        }
      }
      draft.lastActivityAt = this.now();
      this.meta = await this.store.commit(draft, records, {clear, expectedRevision: this.meta?.revision || 0});
      if (this._hasSafety) {
        try { await this.safety.remove('collectorSafety'); this._hasSafety = false; }
        catch { /* A stale marker can only delay work or require an explicit resume. */ }
      }
    }
    async _saveCritical(meta) {
      // Preserve the intent in memory even if both persistence mechanisms fail.
      this.meta = meta;
      try { await this._save(meta); }
      catch (error) {
        if (this.safety) {
          const {state, cooldownUntil, intervalMs} = meta;
          try {
            await this.safety.set({collectorSafety: {state, cooldownUntil, intervalMs}});
            this._hasSafety = true;
          } catch { /* Retry IndexedDB even if the secondary store is unavailable. */ }
        }
        if (error.code === 'STORAGE_CONFLICT') throw error;
        await this._save(meta);
      }
    }
    _newRun(scope, filters = null) {
      const meta = this._initial();
      // The first committed revision uniquely identifies this run, even with a frozen clock.
      meta.runId = (this.meta.revision || 0) + 1;
      meta.scope = scope; meta.filters = filters; meta.state = 'running'; meta.step = 'initial-auth';
      meta.accountGuard = this.meta.accountGuard; meta.cooldownUntil = this.meta.cooldownUntil;
      meta.retryUntil = this.meta.retryReason === 'ITEM_RETRY_WAIT' ? 0 : this.meta.retryUntil || 0;
      meta.intervalMs = Math.max(this.interval, this.meta.intervalMs || this.interval);
      meta.nextRequestAt = this.meta.nextRequestAt; meta.startedAt = this.now();
      meta.scans = (scope === 'all' ? ['quixel', 'all'] : [scope]).map(value => ({scope: value, generation: 1, expected: null, expectedAfter: null, pages: 0, unique: 0, complete: false, cursor: null, cursors: []}));
      return meta;
    }
    async start(scope = 'quixel', filters = null) {
      return this._serial(async () => {
        if (!P.validFilters(scope, filters)) throw P.fail('SCOPE_INVALID');
        if (!this.meta) throw P.fail('INIT_REQUIRED');
        if (this.meta.state === 'running' || this.meta.counts.verifying) throw P.fail('RUN_EXISTS');
        this._halt = false;
        if (this.meta.counts.total || (this.meta.scope && this.meta.accountGuard)) {
          // A verified search with zero matches still has a scope, filters and a report.
          // A second replacement attempt must still describe the original report.
          const retainedStatus = this.meta.pendingScope ? this.meta.retainedStatus : {
            state: this.meta.state, phase: this.status().phase, error: this.meta.error,
            lastActivityAt: this.meta.lastActivityAt
          };
          await this._save({...this.meta, retainedStatus, step: 'replacement-auth', state: 'running', error: null, pendingScope: scope, pendingFilters: filters,
            retryUntil: this.meta.retryReason === 'ITEM_RETRY_WAIT' ? 0 : this.meta.retryUntil,
            readRetries: {}, retryAttempts: 0, retryReason: null});
        } else await this._save(this._newRun(scope, filters), [], true);
        return this.status();
      });
    }
    async pause() { this._halt = true; return this._serial(async () => {if (this.meta.state === 'running') await this._saveCritical({...this.meta, state: 'paused'}); return this.status();}); }
    async stop() {
      this._halt = true;
      return this._serial(async () => {
        // The last tick may have completed while STOP was queued.
        if (!['idle', 'completed', 'stopped'].includes(this.meta.state)) await this._saveCritical({...this.meta, state: 'stopped'});
        return this.status();
      });
    }
    async resume() { return this._serial(async () => {
      if (!['paused', 'stopped', 'blocked'].includes(this.meta.state) || this.meta.step === 'idle') throw P.fail('NOT_RESUMABLE');
      this._halt = false;
      while (this.meta.step !== 'replacement-auth' && this.meta.counts.failed) {
        const failed = await this.store.failedBatch(24);
        if (!failed.length) throw P.fail('CHECKPOINT_COUNTS');
        await this._save(this.meta, failed.map(record => ({...record, status: 'pending', attempts: 0, hasWriteAttempt: record.hasWriteAttempt || record.attempts > 0, reason: null})));
      }
      if (this.meta.error?.startsWith('RETRY_EXHAUSTED_')) {
        const readRetries = {...this.meta.readRetries};
        delete readRetries[this._readKey(this.meta)];
        await this._save({...this.meta, readRetries, retryAttempts: 0, retryReason: null});
      }
      const verifying = this.meta.current?.status === 'verifying';
      // STOP changes the state but preserves the error. A failed scan still needs a fresh pass.
      const failedScanStep = (this.meta.state === 'blocked' || Boolean(this.meta.error)) &&
        ['summary', 'catalog', 'summary-after', 'scan-final-auth', 'scan-auth', 'initial-auth'].includes(this.meta.step);
      const scanBlocked = this.meta.error === 'SCAN_REVALIDATION_REQUIRED' || failedScanStep;
      if (scanBlocked && !verifying) await this._restartScan(this._firstUnverifiedScan());
      else await this._save({...this._freshChecks(this.meta), state: 'running', error: null});
      return this.status();
    }); }
    status() {
      if (!this.meta) return {state: 'idle', initialized: false};
      const m = this.meta;
      return {initialized: true, state: m.state, phase: m.step.includes('scan') || m.step.startsWith('summary') || m.step === 'catalog' ? 'scan' : m.step.includes('confirm') ? 'verify' : m.step.startsWith('claim-') ? 'claim' : m.step.includes('auth') ? 'auth' : m.step,
        runId: m.runId ?? null, scope: m.scope, filters: clone(m.filters ?? null), pendingFilters: clone(m.pendingFilters ?? null), pendingScope: m.pendingScope ?? null, lastActivityAt: m.lastActivityAt ?? null, scanIndex: m.scanIndex, nextRunAt: Math.max(m.nextRequestAt || 0, m.cooldownUntil || 0, m.retryUntil || 0), cooldownUntil: m.cooldownUntil || 0,
        retainedCompleted: m.step === 'replacement-auth' && Number.isFinite(m.finishedAt) && this._verifiedScans(m),
        retainedStatus: clone(m.retainedStatus ?? null),
        retryUntil: m.retryUntil || 0, retryAttempts: m.retryAttempts || 0, retryReason: m.retryReason || null,
        error: m.error, counts: clone(m.counts), requests: m.requests, rateLimits: m.rateLimits,
        scans: m.scans.map(({scope, expected, expectedAfter, pages, unique, complete, restarts = 0, restartReason = null}) => ({scope, restarts, restartReason, expected, expectedAfter: expectedAfter ?? null, pages, unique, complete})),
        current: m.current ? {uid: m.current.uid, title: m.current.title, status: m.current.status} : null};
    }
    _publicRecord(r) {
      const {uid, title, seller, status, reason, license, currency, verifiedAt} = r;
      return {uid, title, seller, ...(r.isBundle ? {isBundle: true} : {}), url: 'https://www.fab.com/' + (r.isBundle || reason === 'BUNDLE_REQUIRES_SITE_FLOW' ? 'bundles/' : 'listings/') + uid, status, ...(reason ? {reason} : {}), ...(license ? {license} : {}), ...(currency ? {currency} : {}), ...(verifiedAt ? {verifiedAt} : {}), ...(status === 'added' ? {price: 0} : {})};
    }
    async exportReport() { return this._serial(async () => {
      // The store has one row per listing UID across pages, passes and retries.
      const rows = await this.store.list();
      return {version: 1, exportedAt: new Date(this.now()).toISOString(),
        status: {...this.status(), scanned: rows.length},
        records: rows.filter(r => r.status !== 'excluded').map(r => this._publicRecord(r))};
    }); }
    async reviewReport({offset = 0, limit = 50} = {}) {return this._serial(async () => {
      if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw P.fail('REVIEW_RANGE');
      const rows = await this.store.reviewBatch(offset, limit);
      return {status: this.status(), records: rows.slice(0, limit).map(r => this._publicRecord(r)), offset, limit, hasMore: rows.length > limit};
    });}
    async _request(path, {method = 'GET', offerId, validUntil, inline = false} = {}) {
      if (this._halt) throw new BeforeDispatch();
      if (!P.validRequest({path, method, offerId})) throw P.fail('ENDPOINT_BLOCKED');
      if (this.now() < this.meta.cooldownUntil) throw new BeforeDispatch();
      const delay = this.meta.nextRequestAt - this.now();
      if (delay > 0) {if (!inline || delay > 5000) throw new BeforeDispatch(); await this.wait(delay);}
      if (this._halt || this.now() < this.meta.cooldownUntil) throw new BeforeDispatch();
      await this._save({...this.meta, requests: this.meta.requests + 1, dispatchPending: true, nextRequestAt: this.now() + this.meta.intervalMs});
      this.meta.dispatchPending = false;
      if (this._halt) throw new BeforeDispatch();
      if (method === 'POST' && (!Number.isFinite(validUntil) || this.now() > validUntil)) throw P.fail('VALIDATION_EXPIRED');
      // A slow commit must not consume the spacing between actual requests.
      this.meta.nextRequestAt = this.now() + this.meta.intervalMs;
      let response;
      try { response = await this.transport.request({path, method, ...(offerId ? {offerId, validUntil} : {})}); }
      catch (error) {
        const code = error?.code || error?.message;
        if (code === 'VALIDATION_EXPIRED' || (method === 'POST' && code === 'USER_PAUSED')) throw P.fail(code);
        if (code === 'USER_PAUSED') {this._halt = true; await this._saveCritical({...this.meta, state: 'paused'}); throw new YieldTick();}
        if (typeof code === 'string' && /^[A-Z0-9_]{1,80}$/.test(code) && /^(?:AUTH_OR_ACCESS_|ACCOUNT_CHANGED|SIGN_IN_REQUIRED|CSRF_|INVALID_|FREE_FILTER_|RESPONSE_|UNEXPECTED_)/.test(code)) throw P.fail(code);
        throw P.fail(method === 'POST' ? 'WRITE_UNCERTAIN' : 'NETWORK_ERROR');
      }
      if (!response || !Number.isInteger(response.status)) throw P.fail(method === 'POST' ? 'WRITE_UNCERTAIN' : 'RESPONSE_SCHEMA');
      const limited = response.status === 429 || response.status === 503;
      if (limited || (response.status >= 400 && String(response.retryAfter ?? '').trim())) {
        const throttled = {...this.meta,
          cooldownUntil: Math.max(this.meta.cooldownUntil, P.retryAfter(response.retryAfter, this.now())),
          rateLimits: this.meta.rateLimits + (limited ? 1 : 0),
          intervalMs: limited ? Math.min(3000, this.meta.intervalMs * 2) : this.meta.intervalMs};
        // Save the retry count and the server deadline together. Never repeat an uncertain POST here.
        const delayed = response.status === 503 && method === 'GET'
          ? this._retryRead(throttled, 'HTTP_503')
          : limited || method === 'POST' ? this._freshChecks(throttled) : throttled;
        await this._saveCritical(delayed);
        if (limited) throw new YieldTick();
      }
      if (response.status === 401 || response.status === 403) throw P.fail('AUTH_OR_ACCESS_' + response.status);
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
      else if (scan.scope !== 'all') params.set('channels', scan.scope);
      return '/i/listings/search?' + params;
    }
    _validSnapshot({expected, expectedAfter, unique, pages, cursor}) {
      // Only a terminal page can seal a pass. Equal totals still require an exact match.
      return cursor === null && Number.isSafeInteger(pages) && pages > 0 &&
        [expected, expectedAfter, unique].every(n => Number.isSafeInteger(n) && n >= 0) &&
        unique >= Math.min(expected, expectedAfter) && unique <= Math.max(expected, expectedAfter);
    }
    _verifiedScan(scan) {
      return scan?.complete === true && this._validSnapshot(scan);
    }
    _verifiedScans(meta = this.meta) { return meta.scans.length > 0 && meta.scans.every(scan => this._verifiedScan(scan)); }
    _firstUnverifiedScan() {const index = this.meta.scans.findIndex(scan => !this._verifiedScan(scan)); return index < 0 ? 0 : index;}
    _scanToken(scan) {return scan.generation ? `${scan.scope}:${scan.generation}` : scan.scope;}
    async _restartScan(index, recovery = null) {
      const draft = clone(this.meta);
      for (let i = index; i < draft.scans.length; i++) {
        const scan = draft.scans[i];
        Object.assign(scan, {generation: (scan.generation || 0) + 1, restartReason: i === index ? recovery?.reason ?? null : null, restarts: recovery && i === index ? recovery.attempt : 0, expected: null, expectedAfter: null, pages: 0, unique: 0, complete: false, cursor: null, cursors: []});
      }
      await this._save({...draft, readRetries: {}, state: 'running', error: null, scanIndex: index, step: 'scan-auth', current: null, batch: [], batchQueue: [], observedOwned: null,
        retryUntil: Math.max(draft.retryUntil || 0, recovery?.until || 0), retryAttempts: recovery?.attempt || 0, retryReason: recovery?.reason || null});
    }
    async _recover(code) {
      // An empty nonterminal page is the same stalled pagination as a page of duplicates.
      if (code === 'EMPTY_PAGE_WITH_CURSOR') code = 'CATALOG_NO_PROGRESS';
      if (TRANSIENT_GET.has(code)) {
        await this._save(this._retryRead(this.meta, code));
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
      const ids = [...new Set(data.items.map(row => row.uid))], old = await this.store.getMany(ids);
      const byId = new Map(ids.map((uid, i) => [uid, old[i]]));
      const draft = clone(this.meta), current = draft.scans[index], token = this._scanToken(scan);
      const scoped = draft.scope !== 'all' && draft.scope !== 'quixel';
      for (const row of data.items) {
        const uid = row.uid;
        const record = byId.get(uid) || {uid, seller: row.user.uid, title: P.clean(row.title), status: 'pending', priority: row.user.uid === P.QU ? 0 : 1, seen: []};
        if (record.seller !== row.user.uid) throw P.fail('SELLER_CHANGED');
        if (isBundle(row)) record.isBundle = true;
        // Merge observations only within this pass. A restarted scan can correct old metadata.
        if ((record.status === 'pending' || record.status === 'excluded') && !record.hasWriteAttempt && !record.attempts) {
          const duplicate = record.seen.includes(token);
          if (scoped) record.channelMatch = combineMatch(duplicate ? record.channelMatch : undefined, P.channelMatch(row, draft.scope));
          if (draft.filters) record.categoryMatch = combineMatch(duplicate ? record.categoryMatch : undefined, P.categoryMatch(row, draft.filters));
          record.status = record.channelMatch === false || record.categoryMatch === false ? 'excluded' : 'pending';
          if (scoped) record.needsChannel = record.channelMatch === null;
          if (draft.filters || scoped) record.needsCategory = record.categoryMatch === null || record.needsChannel === true;
        }
        if (!record.seen.includes(token)) {
          record.seen = record.seen.filter(value => value !== scan.scope && !value.startsWith(scan.scope + ':'));
          record.seen.push(token); current.unique++;
        }
        byId.set(uid, record);
      }
      const records = [...byId.values()];
      current.pages++; current.cursor = data.next;
      let scanError = data.next !== null && current.unique === scan.unique ? 'CATALOG_NO_PROGRESS' : null;
      if (data.next) current.cursors.push(data.next);
      if (data.next === null) {
        if (!scanError) draft.step = 'summary-after';
      }
      await this._save(draft, records);
      if (scanError) throw P.fail(scanError);
    }
    async _batchOwnership(inline = false) {
      const batch = this.meta.batch, params = new URLSearchParams();
      for (const record of batch) params.append('listing_ids', record.uid);
      const ownershipAt = this.now();
      const rows = await this._request('/i/users/me/listings-states?' + params, {inline});
      if (!Array.isArray(rows) || rows.length !== batch.length) throw P.fail('BATCH_OWNERSHIP_SCHEMA');
      const expected = new Set(batch.map(r => r.uid)), seen = new Set(), owned = [];
      for (const row of rows) {
        if (!expected.has(row?.uid) || seen.has(row.uid)) throw P.fail('BATCH_OWNERSHIP_SCHEMA');
        seen.add(row.uid); if (P.ownership(row, row.uid)) owned.push(row.uid);
      }
      return {owned, ownershipAt};
    }
    _ownershipFresh(at, margin = 0) {
      const age = this.now() - at;
      return Number.isFinite(at) && age >= 0 && age + margin < OWNERSHIP_TTL;
    }
    async _validateOwnershipAccount(observedAt) {
      // A second suspension can invalidate even the refreshed read during this account check.
      await this._account(true);
      if (!this._ownershipFresh(observedAt)) throw P.fail('VALIDATION_EXPIRED');
    }
    async _finishCurrent(status, extra = {}) {
      const record = {...this.meta.current, ...extra, status};
      // A changed listing cannot settle a previous uncertain write. Only ownership can.
      if (['skipped', 'excluded'].includes(status) && (record.hasWriteAttempt || record.attempts > 0)) record.status = 'failed';
      delete record.offer; delete record.offerAt;
      // Unprocessed rows remain pending. Rebatch when the next detail, account and write would outlive the snapshot.
      const keepBatch = this._verifiedScans() && this._ownershipFresh(this.meta.ownershipAt, 3 * this.meta.intervalMs);
      const queue = keepBatch ? [...this.meta.batchQueue] : [], next = queue.length ? await this.store.get(queue.shift()) : null;
      // Commit the retry reset with the item, including handled 404s and worker restarts.
      const readRetries = {...this.meta.readRetries};
      delete readRetries[this._readKey(this.meta)];
      await this._save({...this.meta, current: next || null, batchQueue: queue, step: next ? 'detail' : 'select',
        observedOwned: null, readRetries, retryAttempts: 0, retryReason: null, retryUntil: 0}, [record]);
    }
    async _detail(record, inline = false) {
      try {
        const detail = await this._request('/i/listings/' + record.uid, {inline});
        if (detail?.uid !== record.uid || detail.user?.uid !== record.seller) throw P.fail('DETAIL_SCHEMA');
        // Keep a positive bundle identification even if a later read omits it or fails validation.
        if (isBundle(detail) && !record.isBundle) {
          const marked = {...record, isBundle: true};
          await this._save({...this.meta, current: marked}, [marked]);
        }
        const channel = P.channelMatch(detail, this.meta.scope);
        if (channel !== true || (record.needsChannel && detail?.channels == null)) {
          await this._finishCurrent(channel === false && record.needsChannel ? 'excluded' : 'skipped',
            {reason: channel === false ? 'CHANNEL_CHANGED' : 'CHANNEL_UNVERIFIED'});
          return MISSING_DETAIL;
        }
        const match = P.categoryMatch(detail, this.meta.filters);
        if (match !== true) {
          const outside = match === false && record.needsCategory;
          await this._finishCurrent(outside ? 'excluded' : 'skipped',
            {reason: match === null ? 'CATEGORY_UNVERIFIED' : 'CATEGORY_CHANGED'});
          return MISSING_DETAIL;
        }
        // Bundles have their own manual flow and may have no individual licenses.
        // Keep ownership, identity and filter checks, and validate any supplied prices as usual.
        if (this.meta.step !== 'resolve-category' && (record.isBundle || isBundle(detail)) &&
            (detail.licenses == null || (Array.isArray(detail.licenses) && !detail.licenses.length))) {
          await this._finishCurrent('skipped', {reason: 'BUNDLE_REQUIRES_SITE_FLOW'});
          return MISSING_DETAIL;
        }
        return detail;
      }
      catch (error) {
        if (error.code !== 'HTTP_404') throw error;
        // A missing listing cannot settle a previous uncertain acquisition.
        await this._finishCurrent('skipped', {reason: 'LISTING_NOT_FOUND'});
        return MISSING_DETAIL;
      }
    }
    async _write() {
      let record = this.meta.current;
      if (record.isBundle) {
        await this._finishCurrent('skipped', {reason: 'BUNDLE_REQUIRES_SITE_FLOW'});
        return;
      }
      if (record.offer?.priceTier?.price > 0 && record.offer.priceTier.discountedPrice === 0) {
        await this._finishCurrent('skipped', {reason: 'PROMOTION_REQUIRES_SITE_FLOW'});
        return;
      }
      let ownershipAt = this.meta.ownershipAt;
      if (!this._ownershipFresh(ownershipAt, 2 * this.meta.intervalMs)) {
        // A sleeping browser can resume in the middle of a batch. Check this item inline
        // so even one tick per minute makes progress, without renewing its siblings.
        await this._account(true);
        ownershipAt = this.now();
        const state = await this._request('/i/users/me/listings-states/' + record.uid, {inline: true});
        if (P.ownership(state, record.uid)) {
          await this._validateOwnershipAccount(ownershipAt);
          const attempted = record.hasWriteAttempt || record.attempts > 0;
          await this._finishCurrent(attempted ? 'added' : 'alreadyOwned', {
            retryAt: 0, reason: null, ...(attempted ? {verifiedAt: new Date(this.now()).toISOString()} : {})
          });
          return;
        }
      }
      if (!Number.isFinite(record.offerAt) || this.now() < record.offerAt || this.now() - record.offerAt > 10000) {
        const detail = await this._detail(record, true);
        if (detail === MISSING_DETAIL) return;
        const offer = P.freeOffer(detail, record);
        if (!offer) {await this._finishCurrent('skipped', {reason: 'NO_FREE_OFFER'}); return;}
        if (record.isBundle || isBundle(detail)) {await this._finishCurrent('skipped', {reason: 'BUNDLE_REQUIRES_SITE_FLOW'}); return;}
        if (offer.priceTier.price > 0 && offer.priceTier.discountedPrice === 0) {await this._finishCurrent('skipped', {reason: 'PROMOTION_REQUIRES_SITE_FLOW'}); return;}
        record = {...record, offer, offerAt: this.now(), license: offer.slug || '', currency: P.clean(offer.priceTier.currencyCode)};
        await this._save({...this.meta, current: record}, [record]);
      }
      const accountAt = await this._account(true);
      const delay = Math.max(0, this.meta.nextRequestAt - this.now());
      if (delay) await this.wait(delay);
      if (this._halt || this.now() < this.meta.cooldownUntil) throw new YieldTick();
      const validUntil = Math.min(Math.min(accountAt, record.offerAt) + 10000, ownershipAt + OWNERSHIP_TTL);
      if (this.now() < ownershipAt) throw P.fail('VALIDATION_EXPIRED');
      if (this.now() > validUntil) throw P.fail('VALIDATION_EXPIRED');
      const pending = record;
      record = {...record, status: 'verifying', attempts: (record.attempts || 0) + 1, hasWriteAttempt: true};
      // Commit uncertainty BEFORE sending. A suspended worker must read ownership instead of repeating a POST.
      await this._save({...this.meta, current: record, step: 'confirm-auth-before'}, [record]);
      try {await this._request('/i/listings/' + record.uid + '/add-to-library', {method: 'POST', offerId: record.offer.offerId, validUntil, inline: true});}
      catch (error) {
        // Restore the exact previous attempt count only when dispatch was certainly prevented.
        if (error instanceof BeforeDispatch || ['VALIDATION_EXPIRED', 'CSRF_MISSING', 'USER_PAUSED'].includes(error.code)) {
          const refresh = {...pending, offerAt: null};
          const paused = error.code === 'USER_PAUSED';
          if (paused) this._halt = true;
          await this._save({...this.meta, current: refresh, step: 'write', state: paused ? 'paused' : this.meta.state}, [refresh]);
          if (paused) return;
        }
        if (!(error instanceof YieldTick) && error.code !== 'WRITE_UNCERTAIN') throw error;
      }
    }
    async tick() {
      return this._serial(async () => {
        if (!this.meta) throw P.fail('INIT_REQUIRED');
        if (this.meta.state !== 'running' || this._halt || this.now() < Math.max(this.meta.cooldownUntil, this.meta.nextRequestAt, this.meta.retryUntil || 0)) return this.status();
        this._tickHadRequest = false;
        try {
          const step = this.meta.step, readKey = this._readKey(this.meta);
          if (step === 'replacement-auth') {
            await this._account();
            const next = this._newRun(this.meta.pendingScope, this.meta.pendingFilters);
            await this._save({...next, step: 'summary', requests: 1}, [], true);
          } else if (['initial-auth', 'scan-auth'].includes(step)) {await this._account(); await this._save({...this.meta, step: 'summary'});}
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
            if (!this._validSnapshot(scan)) throw P.fail('INCOMPLETE_SCAN');
            scan.complete = true; scan.cursors = []; draft.scanIndex++;
            draft.step = draft.scanIndex < draft.scans.length ? 'scan-auth' : 'select';
            await this._save(draft);
          }
          else if (step === 'select') {
            if (!this._verifiedScans()) {await this._restartScan(this._firstUnverifiedScan()); return this.status();}
            // Both index reads must use the same eligibility cutoff.
            const cutoff = this.now();
            const records = await this.store.pendingBatch(24, cutoff);
            const finalScan = this.meta.scans.find(scan => scan.scope === this.meta.scope);
            const eligible = [], stale = [];
            for (const record of records) {
              if (record.seen.includes(this._scanToken(finalScan))) eligible.push(record);
              else stale.push({...record, status: record.hasWriteAttempt || record.attempts ? 'failed' : 'skipped', reason: 'NOT_IN_VERIFIED_CATALOG'});
            }
            const unresolved = eligible.find(record => record.needsCategory);
            if (unresolved) {
              await this._save({...this.meta, current: unresolved, step: 'resolve-category', batch: [], batchQueue: []}, stale);
            } else if (records.length) await this._save({...this.meta, current: eligible[0] || null, batch: eligible, step: eligible.length ? 'claim-auth-before' : 'select'}, stale);
            else if (this.meta.counts.pending) {
              const next = await this.store.nextPendingAt();
              if (!Number.isFinite(next) || next <= cutoff) throw P.fail('CHECKPOINT_COUNTS');
              await this._save({...this.meta, retryUntil: next, retryReason: 'ITEM_RETRY_WAIT', retryAttempts: 0});
            }
            else if (this.meta.counts.verifying || this.meta.counts.failed || this.meta.scans.some(s => !s.complete)) throw P.fail('UNRESOLVED_ITEMS');
            else await this._save({...this.meta, state: 'completed', step: 'completed', finishedAt: this.now()});
          } else if (step === 'resolve-category') {
            // Resolve sparse search metadata before counting the listing as owned or acquiring it.
            const record = this.meta.current;
            const detail = await this._detail(record);
            if (detail !== MISSING_DETAIL) {
              await this._finishCurrent('pending', {needsCategory: false});
            }
          } else if (step === 'claim-auth-before') {await this._account(); await this._save({...this.meta, step: 'state-before'});}
          else if (step === 'state-before') {
            const {owned, ownershipAt} = await this._batchOwnership();
            await this._save({...this.meta, observedOwned: owned, ownershipAt, step: 'claim-auth-after'});
          } else if (step === 'claim-auth-after') {
            await this._account();
            let {observedOwned, ownershipAt} = this.meta;
            // A sleeping browser may wake between the batch read and account confirmation.
            // Refresh inline so a one-minute alarm cadence cannot keep invalidating the batch.
            if (!this._ownershipFresh(ownershipAt)) {
              ({owned: observedOwned, ownershipAt} = await this._batchOwnership(true));
              await this._validateOwnershipAccount(ownershipAt);
            }
            const owned = new Set(observedOwned), records = this.meta.batch.filter(r => owned.has(r.uid)).map(r => ({...r,
              status: r.hasWriteAttempt || r.attempts > 0 ? 'added' : 'alreadyOwned', retryAt: 0, reason: null,
              ...(r.hasWriteAttempt || r.attempts > 0 ? {verifiedAt: new Date(this.now()).toISOString()} : {})}));
            const remaining = this.meta.batch.filter(r => !owned.has(r.uid));
            await this._save({...this.meta, ownershipAt, batch: [], current: remaining[0] || null, batchQueue: remaining.slice(1).map(r => r.uid), step: remaining.length ? 'detail' : 'select', observedOwned: null}, records);
          } else if (step === 'detail') {
            const record = this.meta.current, detail = await this._detail(record);
            if (detail === MISSING_DETAIL) return this.status();
            const offer = P.freeOffer(detail, record);
            if (!offer) await this._finishCurrent('skipped', {reason: 'NO_FREE_OFFER'});
            else if (record.isBundle || isBundle(detail)) await this._finishCurrent('skipped', {reason: 'BUNDLE_REQUIRES_SITE_FLOW'});
            else if (offer.priceTier.price > 0 && offer.priceTier.discountedPrice === 0) await this._finishCurrent('skipped', {reason: 'PROMOTION_REQUIRES_SITE_FLOW'});
            else {const updated = {...record, offer, offerAt: this.now(), license: offer.slug || '', currency: P.clean(offer.priceTier.currencyCode)}; await this._save({...this.meta, current: updated, step: 'write'}, [updated]);}
          } else if (step === 'write') await this._write();
          else if (step === 'confirm-auth-before') {await this._account(); await this._save({...this.meta, step: 'confirm'});}
          else if (step === 'confirm') {
            const record = this.meta.current, observedAt = this.now(), value = await this._request('/i/users/me/listings-states/' + record.uid);
            await this._save({...this.meta, observedAt, observedOwned: P.ownership(value, record.uid), step: 'confirm-auth-after'});
          } else if (step === 'confirm-auth-after') {
            await this._account();
            let owned = this.meta.observedOwned;
            if (!this._ownershipFresh(this.meta.observedAt)) {
              const uid = this.meta.current.uid, observedAt = this.now();
              owned = P.ownership(await this._request('/i/users/me/listings-states/' + uid, {inline: true}), uid);
              await this._validateOwnershipAccount(observedAt);
            }
            if (owned) await this._finishCurrent('added', {verifiedAt: new Date(this.now()).toISOString()});
            else if ((this.meta.current.attempts || 0) >= 3) await this._finishCurrent('failed', {reason: 'ACQUISITION_UNCONFIRMED'});
            else await this._finishCurrent('pending', {retryAt: this.now() + 600000, reason: 'ACQUISITION_UNCONFIRMED'});
          } else throw P.fail('CHECKPOINT_STEP');
          if (this._tickHadRequest && (this.meta.readRetries?.[readKey] || this.meta.retryAttempts || this.meta.retryUntil || this.meta.retryReason)) {
            const readRetries = {...this.meta.readRetries};
            delete readRetries[readKey];
            await this._save({...this.meta, readRetries, retryUntil: 0, retryAttempts: 0, retryReason: null});
          }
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
