(function (root) {
  'use strict';
  const FFC = root.FFC = root.FFC || {};
  const clone = value => value == null ? value : structuredClone(value);
  const normalize = record => ({...record, retryAt: Number.isFinite(record.retryAt) && record.retryAt >= 0 ? record.retryAt : 0});
  const REVIEW = ['skipped', 'failed', 'pending', 'verifying'];
  const ordered = records => records.sort((a, b) => a.priority - b.priority || a.uid.localeCompare(b.uid));
  const storageError = error => Object.assign(new Error(error?.name === 'QuotaExceededError' ? 'STORAGE_QUOTA' : 'STORAGE_FAILURE'), { code: error?.name === 'QuotaExceededError' ? 'STORAGE_QUOTA' : 'STORAGE_FAILURE' });
  class MemoryStore {
    constructor() { this.meta = null; this.records = new Map(); }
    async init() {}
    async loadMeta() { return clone(this.meta); }
    async get(uid) { return clone(this.records.get(uid)); }
    async getMany(ids) { return Promise.all(ids.map(id => this.get(id))); }
    async nextPending() { return clone([...this.records.values()].filter(r => r.status === 'pending').sort((a, b) => a.priority - b.priority || a.uid.localeCompare(b.uid))[0]); }
    async pendingBatch(limit = 24, now = Infinity) { return clone([...this.records.values()].filter(r => r.status === 'pending' && (r.retryAt || 0) <= now)
      .sort((a, b) => a.priority - b.priority || (a.retryAt || 0) - (b.retryAt || 0) || a.uid.localeCompare(b.uid)).slice(0, limit)); }
    async nextPendingAt() { let next = null; for (const record of this.records.values()) if (record.status === 'pending') next = next === null ? record.retryAt || 0 : Math.min(next, record.retryAt || 0); return next; }
    async failedBatch(limit = 24) { return clone(ordered([...this.records.values()].filter(r => r.status === 'failed')).slice(0, limit)); }
    async reviewBatch(offset, limit) {return clone(REVIEW.flatMap(status => ordered([...this.records.values()].filter(r => r.status === status))).slice(offset, offset + limit + 1));}
    async list() { return clone([...this.records.values()]); }
    async commit(meta, records = [], options = {}) {
      if ((this.meta?.revision || 0) !== (options.expectedRevision || 0)) throw Object.assign(new Error('STORAGE_CONFLICT'), {code: 'STORAGE_CONFLICT'});
      const saved = clone({...meta, revision: (options.expectedRevision || 0) + 1});
      const next = options.clear ? new Map() : new Map(this.records);
      for (const record of records) next.set(record.uid, clone(normalize(record)));
      this.records = next; this.meta = saved; return clone(saved);
    }
    close() {}
  }
  class IndexedDbStore {
    constructor({name = 'fab-free-collector', indexedDB = root.indexedDB} = {}) { this.name = name; this.factory = indexedDB; this.db = null; }
    async init() {
      if (this.db) return;
      if (!this.factory) throw storageError();
      this.db = await new Promise((resolve, reject) => {
        const request = this.factory.open(this.name, 2);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
          const assets = db.objectStoreNames.contains('assets') ? request.transaction.objectStore('assets') : db.createObjectStore('assets', {keyPath: 'uid'});
          if (!assets.indexNames.contains('work')) assets.createIndex('work', ['status', 'priority']);
          if (!assets.indexNames.contains('workDue')) assets.createIndex('workDue', ['status', 'priority', 'retryAt']);
          if (!assets.indexNames.contains('pendingAt')) assets.createIndex('pendingAt', ['status', 'retryAt']);
          const cursor = assets.openCursor();
          cursor.onsuccess = () => {const row = cursor.result; if (!row) return; row.update(normalize(row.value)); row.continue();};
        };
        request.onsuccess = () => { const db = request.result; db.onversionchange = () => {db.close(); this.db = null;}; resolve(db); };
        request.onerror = () => reject(storageError(request.error));
        request.onblocked = () => reject(Object.assign(new Error('STORAGE_BLOCKED'), {code: 'STORAGE_BLOCKED'}));
      });
    }
    async _read(storeName, action) {
      await this.init();
      return new Promise((resolve, reject) => {
        const tx = this.db.transaction(storeName, 'readonly'); let result;
        const request = action(tx.objectStore(storeName));
        request.onsuccess = () => {result = request.result;};
        tx.oncomplete = () => resolve(clone(result));
        tx.onabort = tx.onerror = () => reject(storageError(tx.error));
      });
    }
    loadMeta() { return this._read('meta', store => store.get('run')); }
    get(uid) { return this._read('assets', store => store.get(uid)); }
    async getMany(ids) {
      await this.init();
      return new Promise((resolve, reject) => {
        const tx = this.db.transaction('assets', 'readonly'), store = tx.objectStore('assets'), rows = [];
        ids.forEach((uid, index) => {const request = store.get(uid); request.onsuccess = () => { rows[index] = request.result; };});
        tx.oncomplete = () => resolve(clone(rows));
        tx.onabort = tx.onerror = () => reject(storageError(tx.error));
      });
    }
    async nextPending() {
      const rows = await this._read('assets', store => store.index('work').getAll(IDBKeyRange.bound(['pending', 0], ['pending', 1]), 1));
      return rows[0];
    }
    async pendingBatch(limit = 24, now = Number.MAX_SAFE_INTEGER) {
      const result = [];
      for (const priority of [0, 1]) {
        if (result.length >= limit) break;
        const rows = await this._read('assets', store => store.index('workDue').getAll(IDBKeyRange.bound(['pending', priority, 0], ['pending', priority, now]), limit - result.length));
        result.push(...rows);
      }
      return result;
    }
    async nextPendingAt() {
      const rows = await this._read('assets', store => store.index('pendingAt').getAll(IDBKeyRange.bound(['pending', 0], ['pending', Number.MAX_SAFE_INTEGER]), 1));
      return rows.length ? rows[0].retryAt : null;
    }
    failedBatch(limit = 24) {return this._read('assets', store => store.index('work').getAll(IDBKeyRange.bound(['failed', 0], ['failed', 1]), limit));}
    async reviewBatch(offset, limit) {
      await this.init();
      return new Promise((resolve, reject) => {
        const tx = this.db.transaction('assets', 'readonly'), index = tx.objectStore('assets').index('work');
        const rows = []; let skip = offset, group = 0;
        const nextGroup = () => {
          if (group === REVIEW.length || rows.length === limit + 1) return;
          const status = REVIEW[group++], range = IDBKeyRange.bound([status, 0], [status, 1]);
          const count = index.count(range);
          count.onsuccess = () => {
            if (skip >= count.result) {skip -= count.result; nextGroup(); return;}
            const request = index.openCursor(range); let advance = skip; skip = 0;
            request.onsuccess = () => {
              const cursor = request.result;
              if (!cursor) {nextGroup(); return;}
              if (advance) {const amount = advance; advance = 0; cursor.advance(amount); return;}
              rows.push(cursor.value);
              if (rows.length < limit + 1) cursor.continue();
            };
          };
        };
        nextGroup();
        tx.oncomplete = () => resolve(clone(rows));
        tx.onabort = tx.onerror = () => reject(storageError(tx.error));
      });
    }
    list() { return this._read('assets', store => store.getAll()); }
    async commit(meta, records = [], options = {}) {
      await this.init();
      return new Promise((resolve, reject) => {
        let conflict = false;
        const saved = clone({...meta, revision: (options.expectedRevision || 0) + 1});
        const tx = this.db.transaction(['meta', 'assets'], 'readwrite');
        tx.oncomplete = () => resolve(saved);
        tx.onabort = tx.onerror = () => reject(conflict ? Object.assign(new Error('STORAGE_CONFLICT'), {code: 'STORAGE_CONFLICT'}) : storageError(tx.error));
        const request = tx.objectStore('meta').get('run');
        request.onsuccess = () => {
          if ((request.result?.revision || 0) !== (options.expectedRevision || 0)) {conflict = true; tx.abort(); return;}
          const assets = tx.objectStore('assets');
          if (options.clear) assets.clear();
          for (const record of records) assets.put(normalize(record));
          tx.objectStore('meta').put(saved, 'run');
        };
      });
    }
    close() { this.db?.close(); this.db = null; }
  }
  Object.assign(FFC, {MemoryStore, IndexedDbStore});
})(globalThis);
