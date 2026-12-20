/* Classic worker/event-page entry point shared by Chromium and Firefox. */
if (typeof importScripts === 'function') importScripts('core/policy.js', 'core/store.js', 'core/collector.js');
(() => {
  'use strict';
  const api = globalThis.browser ?? globalThis.chrome;
  // Cover the full adaptive request interval (up to 3 s) without suspending between ownership checks.
  const shortWaitMs = 5000;
  const alarmName = 'ffc-wake';
  const origin = 'https://www.fab.com';
  const workTabUrl = `${origin}/sellers/Quixel%20Megascans#ffc-work`;
  let collector, initPromise, pumping = false, intervention = false;
  let boundTabId = null, transportError = null;
  let gate = Promise.resolve();
  const exclusive = fn => { const task = gate.then(fn); gate = task.catch(() => {}); return task; };
  function publicState(raw, report = false) {
    const counts = raw?.counts ?? {};
    const activeCooldown = Number(raw?.cooldownUntil) > Date.now();
    const activeRetry = Number(raw?.retryUntil) > Date.now();
    let phase = 'idle';
    if (raw?.state === 'blocked') phase = 'error';
    else if (raw?.state === 'paused') phase = 'paused';
    else if (raw?.state === 'stopped') phase = 'stopped';
    else if (raw?.state === 'completed') phase = 'complete';
    else if (raw?.state === 'running' && (activeCooldown || activeRetry)) phase = 'waiting';
    else if (raw?.state === 'running') phase = raw.phase === 'scan' || raw.phase === 'auth' ? 'scanning' : 'collecting';
    const scanning = !raw?.pendingScope && (raw?.phase === 'scan' || raw?.phase === 'auth');
    const scan = scanning ? raw.scans?.[raw.scanIndex] : null;
    const filters = !report && raw?.pendingScope ? raw.pendingFilters : raw?.filters;
    return { phase, runId: raw?.runId ?? null, filters: filters ?? null, scan: scan ? {scope: scan.scope, pages: scan.pages, unique: scan.unique, expected: scan.expected,
      restarts: scan.restarts, restartReason: scan.restartReason} : null, scope: (!report && raw?.pendingScope) || raw?.scope || 'quixel', checkingReplacement: Boolean(raw?.pendingScope), total: counts.total ?? 0,
      ...(!report && raw?.pendingScope ? {retainedSelection: {
        scope: raw.scope, filters: raw.filters ?? null, completed: raw.retainedCompleted === true
      }} : {}),
      catalogChanged: Boolean(raw?.scans?.some(s => s.complete && s.expected !== s.expectedAfter)),
      scanned: raw?.scanned ?? counts.total ?? 0, confirmed: counts.added ?? 0, alreadyOwned: counts.alreadyOwned ?? 0,
      pending: (counts.pending ?? 0) + (counts.verifying ?? 0), skipped: counts.skipped ?? 0,
      verifying: counts.verifying ?? 0, canResume: ['paused', 'stopped', 'blocked'].includes(raw?.state) && Boolean(raw?.scope),
      failed: counts.failed ?? 0, nextRunAt: raw?.nextRunAt ?? null, cooldownUntil: raw?.cooldownUntil ?? null,
      retryUntil: raw?.retryUntil ?? null, retryAttempts: raw?.retryAttempts ?? 0, retryReason: raw?.retryReason ?? null,
      lastError: raw?.error === 'NETWORK_ERROR' && transportError ? transportError : raw?.error ?? null, lastUpdated: phase === 'idle' ? null : raw?.lastActivityAt ?? null, current: raw?.current?.title ?? null };
  }
  async function fabTab() {
    const tabs = await api.tabs.query({ url: `${origin}/*` });
    return tabs.find(tab => tab.url === workTabUrl) ?? tabs.find(tab => tab.active) ?? tabs[0];
  }
  async function request(request) {
    if (intervention && request.method === 'POST') throw Error('USER_PAUSED');
    let timeout, tab;
    try {
      if (boundTabId !== null) {
        try { tab = await api.tabs.get(boundTabId); } catch { tab = null; }
        if (!tab?.url?.startsWith(`${origin}/`)) {
          // A POST must stay on the tab whose account was just verified.
          // Only a subsequent read may bind to another tab and revalidate it.
          if (request.method === 'POST') throw Error('FAB_TAB_REQUIRED');
          boundTabId = null; tab = null;
        }
      }
      if (!tab) {
        tab = await fabTab();
        if (!tab?.id) {
          if (request.method === 'POST') throw Error('FAB_TAB_REQUIRED');
          if (intervention) throw Error('USER_PAUSED');
          tab = await api.tabs.create({ url: workTabUrl, active: false });
        }
        if (!tab?.id || !tab.url?.startsWith(`${origin}/`)) throw Error('FAB_TAB_REQUIRED');
        boundTabId = tab.id;
      }
      // Recheck after the asynchronous tab lookup: STOP can arrive while it is pending.
      if (intervention && request.method === 'POST') throw Error('USER_PAUSED');
      const result = await Promise.race([
        api.tabs.sendMessage(tab.id, { type: 'FFC_REQUEST', request }, { frameId: 0 }),
        new Promise((_, reject) => { timeout = setTimeout(() => reject(Error('REQUEST_TIMEOUT')), 25000); })
      ]);
      if (!result?.ok) throw Error(result?.error && /^[A-Z_]{1,80}$/.test(result.error) ? result.error : 'TRANSPORT_ERROR');
      transportError = null;
      return result.result;
    } catch (error) {
      if (error.message === 'VALIDATION_EXPIRED') throw error;
      // Tabs that were open before installation may not have a content script.
      // Leave that user page untouched and prepare one dedicated read context.
      if (request.method !== 'POST' && !intervention && tab?.url !== workTabUrl && /receiving end does not exist|could not establish connection|no matching message handler/i.test(error.message)) {
        try {
          const tabs = await api.tabs.query({url: `${origin}/*`});
          if (!intervention) {
            const work = tabs.find(candidate => candidate.url === workTabUrl) ?? await api.tabs.create({url: workTabUrl, active: false});
            if (work?.id) boundTabId = work.id;
          }
        } catch { /* The persisted retry budget still bounds unavailable browser APIs. */ }
        transportError = 'FAB_TAB_REFRESH_REQUIRED';
        throw Error('FAB_TAB_REFRESH_REQUIRED');
      }
      transportError = /^(?:FAB_TAB_|REQUEST_TIMEOUT|CSRF_|INVALID_|FREE_FILTER_|NETWORK_ERROR|RESPONSE_|UNEXPECTED_|TRANSPORT_ERROR)/.test(error.message) ? error.message : 'FAB_TAB_REFRESH_REQUIRED';
      if (error.message === 'USER_PAUSED') throw error;
      if (/^(?:FAB_TAB_|REQUEST_TIMEOUT|CSRF_|INVALID_|FREE_FILTER_|NETWORK_ERROR|RESPONSE_|UNEXPECTED_|TRANSPORT_ERROR)/.test(error.message)) throw error;
      throw Error('FAB_TAB_REFRESH_REQUIRED');
    } finally { clearTimeout(timeout); }
  }
  async function init() {
    if (!initPromise) initPromise = (async () => {
      collector = new globalThis.FFC.Collector({ transport: { request }, store: new globalThis.FFC.IndexedDbStore(), safety: api.storage.local });
      await collector.init();
      return collector;
    })().catch(error => { initPromise = null; throw error; });
    return initPromise;
  }
  async function wakeAlarm(status) {
    if (status.state !== 'running') { await api.alarms.clear(alarmName); return; }
    // The alarm is the recovery path if the worker/event page is suspended.
    const due = Math.max(Date.now() + 60000, Number(status.cooldownUntil) || 0, Number(status.retryUntil) || 0, Number(status.nextRunAt) || 0);
    await api.alarms.create(alarmName, { when: due });
  }
  async function pump() {
    if (pumping || intervention) return;
    pumping = true;
    try {
      const engine = await init();
      await wakeAlarm(engine.status());
      const deadline = Date.now() + 20000;
      while (!intervention && Date.now() < deadline) {
        let status = engine.status();
        if (status.state !== 'running') break;
        const due = Math.max(Number(status.cooldownUntil) || 0, Number(status.retryUntil) || 0, Number(status.nextRunAt) || 0);
        if (due > Date.now()) {
          if (due - Date.now() > shortWaitMs) break;
          await new Promise(resolve => setTimeout(resolve, Math.max(1, due - Date.now())));
        }
        await exclusive(() => engine.tick());
        status = engine.status();
        await api.storage.local.set({ summary: publicState(status) });
      }
      const status = engine.status();
      await wakeAlarm(status);
    } catch {
      // The persisted engine state is authoritative. A future alarm can recover an interrupted worker.
      await api.alarms.create(alarmName, { when: Date.now() + 60000 });
    } finally {
      pumping = false;
      // Re-read after awaited work: an explicit RESUME may have arrived while this pump finished.
      const current = collector?.status();
      if (!intervention && current?.state === 'running') {
        const due = Math.max(Number(current.cooldownUntil) || 0, Number(current.retryUntil) || 0, Number(current.nextRunAt) || 0);
        if (due - Date.now() <= shortWaitMs) setTimeout(() => { void pump(); }, 0);
        else void wakeAlarm(current);
      }
    }
  }
  async function openDashboard() {
    const url = api.runtime.getURL('dashboard/index.html');
    const tabs = await api.tabs.query({ url });
    if (tabs[0]?.id) await api.tabs.update(tabs[0].id, { active: true });
    else await api.tabs.create({ url });
  }
  function safeReport(report) {
    const fields = ['uid', 'title', 'status', 'scope', 'verifiedAt', 'price', 'currency', 'license', 'reason'];
    const raw = report.status;
    let status = publicState(raw, true);
    let pendingSearch;
    if (raw?.pendingScope) {
      const {scope, filters, phase, lastError, lastUpdated, canResume, cooldownUntil, retryUntil} = publicState(raw);
      pendingSearch = {scope, filters, phase, lastError, lastUpdated, canResume, cooldownUntil, retryUntil};
      const saved = raw.retainedStatus;
      // Older checkpoints only prove completion when the collector verified every pass.
      status = publicState({...raw, pendingScope: null, state: raw.retainedCompleted ? 'completed' : saved?.state,
        phase: saved?.phase, error: saved?.error ?? null, lastActivityAt: saved?.lastActivityAt ?? null,
        nextRunAt: null, cooldownUntil: null, retryUntil: null, retryAttempts: 0, retryReason: null}, true);
      if (!saved && !raw.retainedCompleted) status.phase = 'partial';
      status.canResume = false;
    }
    return { status, ...(pendingSearch ? {pendingSearch} : {}), records: (report.records ?? []).map(record => {
      const row = {};
      for (const key of fields) if (['string', 'number', 'boolean'].includes(typeof record[key]) || record[key] === null) row[key] = record[key];
      if (typeof row.uid === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(row.uid)) {
        if (record.isBundle === true) row.isBundle = true;
        row.url = `${origin}/${row.isBundle || row.reason === 'BUNDLE_REQUIRES_SITE_FLOW' ? 'bundles' : 'listings'}/${row.uid}`;
      }
      return row;
    }) };
  }
  async function command(message) {
    const engine = await init();
    switch (message.type) {
      case 'FFC_STATUS': return { ok: true, state: publicState(engine.status()) };
      case 'FFC_START':
        if (!['quixel', 'metahuman', 'unreal-engine', 'uefn', 'all'].includes(message.scope)) throw Error('INVALID_SCOPE');
        intervention = true;
        try { await exclusive(async () => { await engine.start(message.scope, message.filters); boundTabId = null; transportError = null; }); } finally { intervention = false; }
        void pump(); break;
      case 'FFC_PAUSE':
      case 'FFC_STOP':
        intervention = true;
        try { await exclusive(() => message.type === 'FFC_PAUSE' ? engine.pause() : engine.stop()); }
        finally { intervention = false; }
        await api.alarms.clear(alarmName); break;
      case 'FFC_RESUME':
        intervention = true;
        try { await exclusive(async () => { boundTabId = null; transportError = null; await engine.resume(); }); } finally { intervention = false; }
        void pump(); break;
      case 'FFC_OPEN_FAB': {
        const tab = await fabTab();
        if (tab?.id) await api.tabs.update(tab.id, { active: true });
        else await api.tabs.create({ url: `${origin}/sellers/Quixel%20Megascans` });
        break;
      }
      case 'FFC_EXPORT': return { ok: true, report: safeReport(await engine.exportReport()) };
      case 'FFC_REVIEW': {
        const offset = message.offset ?? 0, limit = message.limit ?? 50;
        if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw Error('REVIEW_RANGE');
        const report = await engine.reviewReport({offset, limit});
        return {ok: true, report: {...safeReport(report), offset, limit, hasMore: report.hasMore === true}};
      }
      default: throw Error('INVALID_COMMAND');
    }
    return { ok: true, state: publicState(engine.status()) };
  }
  api.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== api.runtime.id || !sender.url?.startsWith(api.runtime.getURL('')) || !message || typeof message.type !== 'string') return false;
    command(message).then(respond, error => respond({ ok: false, error: /^[A-Z_]{1,80}$/.test(error.message) ? error.message : 'EXTENSION_ERROR' }));
    return true;
  });
  api.alarms.onAlarm.addListener(alarm => { if (alarm.name === alarmName) void pump(); });
  api.action.onClicked.addListener(() => { void openDashboard(); });
  api.runtime.onStartup.addListener(() => { void pump(); });
  api.runtime.onInstalled.addListener(details => {
    void init().then(() => pump());
    if (details.reason === 'install') void openDashboard();
  });
  void init().then(() => pump()).catch(() => {});
})();
