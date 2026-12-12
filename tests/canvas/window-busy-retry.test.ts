import assert from 'node:assert/strict';
import { test } from 'node:test';
import { retryWhileBusy } from '../../src/shared/notion-database-sys/src/store/live/liveWindowClient.ts';

const busy = () => Object.assign(new Error('window_busy'), { status: 429 });
const noWait = async () => {};

test('a busy answer is asked again and the later answer is the result', async () => {
  let calls = 0;
  const waits: number[] = [];
  const result = await retryWhileBusy(async () => { if (++calls < 3) throw busy(); return 'rows'; },
    new AbortController().signal, async (ms) => { waits.push(ms); });
  assert.equal(result, 'rows');
  assert.equal(calls, 3);
  assert.deepEqual(waits, [150, 400]);
});

test('a table that stays busy fails after four tries with the busy error', async () => {
  let calls = 0;
  await assert.rejects(retryWhileBusy(async () => { calls += 1; throw busy(); }, new AbortController().signal, noWait), { status: 429 });
  assert.equal(calls, 4);
});

test('any other failure, and a cancelled request, are not asked again', async () => {
  let calls = 0;
  await assert.rejects(retryWhileBusy(async () => { calls += 1; throw Object.assign(new Error('bad'), { status: 422 }); }, new AbortController().signal, noWait));
  assert.equal(calls, 1);
  const cancelled = new AbortController();
  cancelled.abort();
  await assert.rejects(retryWhileBusy(async () => { calls += 1; throw busy(); }, cancelled.signal, noWait));
  assert.equal(calls, 2);
});
