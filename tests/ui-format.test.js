import test from 'node:test';
import assert from 'node:assert/strict';
import { createCsv, describeError, formatDuration, normalizeState, primaryCommand, progressCopy, scanProgress, reviewPageInfo, reviewRecord, waitInfo } from '../extension/dashboard/app.js';

test('a ten-minute Fab cooldown remains readable and never displays negative time', () => {
  assert.equal(formatDuration(600000), '10:00');
  assert.equal(formatDuration(999), '00:01');
  assert.equal(formatDuration(-5), '00:00');
});

test('display counters stay finite and nonnegative for malformed status data', () => {
  const state = normalizeState({ phase: 'unknown', total: Infinity, pending: -2, confirmed: '3', alreadyOwned: NaN });
  assert.equal(state.phase, 'idle');
  assert.equal(state.pending, 0);
  assert.equal(state.confirmed, 3);
  assert.equal(state.alreadyOwned, 0);
  assert.equal(state.total, Number.MAX_SAFE_INTEGER);
});

test('CSV preserves punctuation and multiline titles while neutralizing spreadsheet formulas', () => {
  const csv = createCsv([
    { title: '  =HYPERLINK(1)', description: 'a,"b"\r\nc', reason: '\tactive' },
    { title: '@SUM(1)', description: null, reason: '+123' },
    { title: '-123', reason: '\ractive' }
  ]);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('"\'  =HYPERLINK(1)"'));
  assert.ok(csv.includes('"a,""b""\r\nc"'));
  assert.ok(csv.includes('"\'\tactive"'));
  assert.ok(csv.includes('"\'@SUM(1)"'));
  assert.ok(csv.includes('"\'+123"'));
  assert.ok(csv.includes('"\'-123"'));
  assert.ok(csv.includes('"\'\ractive"'));
});

test('a stopped job awaiting confirmation resumes only through an explicit resume command', () => {
  const state = normalizeState({ phase: 'stopped', canResume: true, verifying: 1 });
  assert.equal(primaryCommand(state), 'FFC_RESUME');
  assert.equal(state.verifying, 1);
  assert.equal(primaryCommand(normalizeState({ phase: 'paused', canResume: true })), 'FFC_RESUME');
  assert.equal(primaryCommand(normalizeState({ phase: 'error', canResume: true })), 'FFC_RESUME');
  assert.equal(primaryCommand(normalizeState({ phase: 'collecting' })), 'FFC_PAUSE');
  assert.equal(primaryCommand(normalizeState({ phase: 'idle', canResume: false })), 'FFC_START');
  assert.equal(primaryCommand(normalizeState({ phase: 'complete', canResume: false })), 'FFC_START');
});

test('real engine errors have localized recovery guidance, while unknown server text stays hidden', () => {
  for (const language of ['fr', 'en']) {
    const fallback = describeError('UNRECOGNIZED_SERVER_DETAIL_<script>', language);
    assert.ok(!fallback.join(' ').includes('<script>'));
    for (const code of ['SIGN_IN_REQUIRED', 'AUTH_OR_ACCESS_401', 'AUTH_OR_ACCESS_403', 'ACCOUNT_CHANGED', 'PRICE_SCHEMA',
      'BATCH_OWNERSHIP_SCHEMA', 'INCOMPLETE_SCAN', 'CATALOG_NO_PROGRESS', 'STORAGE_QUOTA', 'STORAGE_CONFLICT',
      'CHECKPOINT_VERSION', 'VALIDATION_EXPIRED', 'RUN_EXISTS', 'UNRESOLVED_ITEMS', 'FAB_TAB_REFRESH_REQUIRED', 'SCAN_REVALIDATION_REQUIRED']) {
      assert.notDeepEqual(describeError(code, language), fallback, `${language}: ${code}`);
    }
    assert.deepEqual(describeError({ code: 'SIGN_IN_REQUIRED' }, language), describeError('AUTH_REQUIRED', language));
    assert.notDeepEqual(describeError('FAB_TAB_REFRESH_REQUIRED', language), describeError('FAB_TAB_REQUIRED', language));
    assert.match(describeError('FAB_TAB_REFRESH_REQUIRED', language)[1], /manuellement|manually/);
    assert.match(describeError('SCAN_REVALIDATION_REQUIRED', language)[1], /Reprendre|Resume/);
  }
});

test('a completed run with skipped resources directs users to review the report without claiming every resource was added', () => {
  for (const language of ['fr', 'en']) {
    const mixed = progressCopy({ phase: 'complete', confirmed: 1, skipped: 2 }, language);
    const allAdded = progressCopy({ phase: 'complete', confirmed: 3, skipped: 0 }, language);
    assert.notEqual(mixed.title, allAdded.title);
    assert.match(mixed.title, /ignorées|skipped/);
    assert.match(mixed.description, /bilan|report/);
    assert.match(mixed.description, /Fab/);
  }
});

test('automatic network retries show the retry count and the latest applicable deadline', () => {
  const now = Date.parse('2026-12-02T10:00:00Z');
  const wait = waitInfo({ phase: 'waiting', retryUntil: now + 60000, nextRunAt: now + 120000,
    retryAttempts: 2, retryReason: 'NETWORK_ERROR' }, now, 'en');
  assert.equal(wait.visible, true);
  assert.equal(wait.automatic, true);
  assert.equal(wait.kind, 'retry');
  assert.equal(wait.countdown, '02:00');
  assert.match(wait.attempts, /2 \/ 6/);
  assert.match(wait.description, /connection.*retry automatically/i);
  const malformed = normalizeState({ retryAttempts: -3, retryUntil: Infinity, retryReason: {} });
  assert.equal(malformed.retryAttempts, 0);
  assert.equal(malformed.retryUntil, 0);
  assert.equal(malformed.retryReason, null);
});

test('server cooldowns and item retry waits have distinct copy and retain long server delays', () => {
  const now = Date.parse('2026-12-02T10:00:00Z');
  const server = waitInfo({ phase: 'waiting', cooldownUntil: now + 7200000, retryUntil: now + 30000,
    retryAttempts: 1, retryReason: 'NETWORK_ERROR' }, now, 'en');
  assert.equal(server.kind, 'server');
  assert.equal(server.countdown, '120:00');
  assert.match(server.title, /Fab/);
  const item = waitInfo({ phase: 'waiting', retryUntil: now + 600000, retryReason: 'ITEM_RETRY_WAIT' }, now, 'en');
  assert.equal(item.kind, 'queue');
  assert.equal(item.countdown, '10:00');
  assert.equal(item.attempts, '');
  assert.match(item.description, /ownership checks/);
});

test('manual pause, stop, and blocked states never promise automatic continuation', () => {
  const now = Date.parse('2026-12-02T10:00:00Z');
  for (const language of ['fr', 'en']) {
    for (const phase of ['paused', 'stopped', 'error']) {
      const state = { phase, canResume: true, retryUntil: now + 600000, retryAttempts: 3, retryReason: 'HTTP_500' };
      const wait = waitInfo(state, now, language);
      assert.equal(wait.automatic, false);
      assert.equal(wait.kind, 'manual');
      assert.match(wait.description, /Aucune reprise automatique|No automatic resume/);
      assert.equal(primaryCommand(state), 'FFC_RESUME');
    }
  }
  const unknown = waitInfo({ phase: 'waiting', retryUntil: now + 30000, retryReason: '<script>private-api-body</script>' }, now, 'en');
  assert.ok(!unknown.description.includes('private-api-body'));
  assert.match(progressCopy({ phase: 'error', failed: 1 }, 'en').description, /will not continue without your action/);
});

test('recap links are rebuilt from strict IDs and ignore hostile URLs, while text stays literal', () => {
  const uid = 'c6f6bf49-5311-4cbf-a2e4-db3f63b1256e';
  const hostileTitle = '<img src=x onerror=alert(1)> & a title';
  const record = reviewRecord({ uid, title: hostileTitle, status: 'pending', url: 'javascript:alert(1)', reason: '<script>secret</script>' }, 'en');
  assert.equal(record.title, hostileTitle);
  assert.equal(record.url, `https://www.fab.com/listings/${uid}`);
  assert.ok(!record.reason.includes('secret'));
  assert.equal(reviewRecord({ uid: 'https://evil.invalid/', url: 'https://www.fab.com/unsafe' }, 'en').url, null);
  assert.equal(reviewRecord({ uid: `${uid}/../../checkout` }, 'en').url, null);
  assert.equal(typeof reviewRecord({ reason: '__proto__' }, 'en').reason, 'string');
  assert.equal(typeof reviewRecord({ reason: 'constructor' }, 'en').reason, 'string');
});

test('recap translates manual bundle/promotion steps and failed/pending ownership states', () => {
  const uid = 'c6f6bf49-5311-4cbf-a2e4-db3f63b1256e';
  for (const language of ['fr', 'en']) {
    const bundle = reviewRecord({ uid, status: 'skipped', reason: 'BUNDLE_REQUIRES_SITE_FLOW' }, language);
    const promotion = reviewRecord({ uid, status: 'skipped', reason: 'PROMOTION_REQUIRES_SITE_FLOW' }, language);
    const failed = reviewRecord({ uid, status: 'failed', reason: 'ACQUISITION_UNCONFIRMED' }, language);
    assert.equal(bundle.url, `https://www.fab.com/bundles/${uid}`);
    assert.equal(promotion.url, `https://www.fab.com/listings/${uid}`);
    assert.match(bundle.reason, /Fab/);
    assert.match(promotion.reason, /Promotion|promotion/);
    assert.match(failed.reason, /confirm/);
    assert.notEqual(reviewRecord({ uid, status: 'verifying' }, language).label, reviewRecord({ uid, status: 'pending' }, language).label);
  }
});

test('recap navigation stays bounded to fifty records and disables unavailable pages', () => {
  const first = reviewPageInfo(0, 50, true);
  assert.equal(first.canPrevious, false);
  assert.equal(first.canNext, true);
  assert.equal(first.nextOffset, 50);
  assert.deepEqual([first.start, first.end], [1, 50]);
  const last = reviewPageInfo(50, 1, false);
  assert.equal(last.canPrevious, true);
  assert.equal(last.canNext, false);
  assert.equal(last.previousOffset, 0);
  assert.deepEqual([last.start, last.end], [51, 51]);
  assert.equal(reviewPageInfo(-50, 500, 'true').end, 50);
  assert.equal(reviewPageInfo(0, 0, true).canNext, false);
});

test('scan progress follows the active pass, with a specific reason and a three-retry limit', () => {
  const scan = {scope: 'all', unique: 24000, expected: 48408, pages: 1000, restarts: 2};
  assert.equal(scanProgress(scan, 'en').percent, 49);
  assert.equal(scanProgress({...scan, expected: null}, 'fr').percent, null);
  assert.equal(scanProgress({...scan, expected: 100}, 'en').percent, null);
  for (const language of ['en', 'fr']) {
    const reasons = new Set();
    for (const retryReason of ['SCAN_TOTAL_CHANGED', 'INCOMPLETE_SCAN', 'CATALOG_NO_PROGRESS', 'CURSOR_LOOP']) {
      const wait = waitInfo({phase: 'waiting', retryAttempts: 2, retryReason, retryUntil: 10000}, 1, language);
      assert.match(wait.attempts, /2 \/ 3/);
      const {description} = progressCopy({phase: 'scanning', scan: {...scan, restartReason: retryReason}}, language);
      assert.match(description, /2\/3/);
      assert.ok(description.includes(wait.description));
      reasons.add(description);
    }
    assert.equal(reasons.size, 4);
  }
});

test('inactivity starts after the latest deadline and never overrides manual pauses', () => {
  const state = {phase: 'scanning', lastUpdated: 1000, cooldownUntil: 601000, retryUntil: 301000, nextRunAt: 2000};
  assert.doesNotMatch(progressCopy(state, 'en', 720999).title, /No activity/);
  assert.match(progressCopy(state, 'en', 721000).title, /No activity/);
  assert.match(progressCopy({...state, phase: 'collecting'}, 'fr', 721000).title, /Aucune activité/);
  for (const phase of ['paused', 'stopped', 'complete', 'error', 'idle']) {
    assert.doesNotMatch(progressCopy({...state, phase}, 'en', 800000).title, /No activity/);
  }
});

test('a missing listing has a translated reason in the review', () => {
  const record = {status: 'skipped', reason: 'LISTING_NOT_FOUND'};
  assert.match(reviewRecord(record, 'fr').reason, /indisponible.*404/);
  assert.match(reviewRecord(record, 'en').reason, /unavailable.*404/);
});

test('retry exhaustion explains each supported cause and limit in both languages', () => {
  for (const language of ['en', 'fr']) {
    const fallback = describeError('UNKNOWN', language);
    for (const code of ['NETWORK_ERROR', 'VALIDATION_EXPIRED', 'HTTP_408', 'HTTP_500', 'HTTP_502', 'HTTP_503', 'HTTP_504']) {
      const [title, help] = describeError('RETRY_EXHAUSTED_' + code, language);
      assert.match(help, /6/);
      if (code.startsWith('HTTP')) assert.ok(title.includes(code.slice(5)));
      else assert.equal(title, describeError(code, language)[0]);
    }
    const explanations = new Set();
    for (const code of ['SCAN_TOTAL_CHANGED', 'INCOMPLETE_SCAN', 'CATALOG_NO_PROGRESS', 'CURSOR_LOOP']) {
      const [title, help] = describeError('SCAN_RETRY_EXHAUSTED_' + code, language);
      assert.match(title, /3/);
      assert.match(help, /Resume|Reprendre/);
      explanations.add(help);
    }
    assert.equal(explanations.size, 4);
    assert.deepEqual(describeError('RETRY_EXHAUSTED_UNKNOWN', language), fallback);
  }
});
