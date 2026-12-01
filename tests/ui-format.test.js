import test from 'node:test';
import assert from 'node:assert/strict';
import { createCsv, describeError, formatDuration, normalizeState, primaryCommand, progressCopy } from '../extension/dashboard/app.js';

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
