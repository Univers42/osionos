import assert from 'node:assert/strict';
import { test } from 'node:test';
import { retryWhileBusy } from '../../src/shared/notion-database-sys/src/store/live/liveWindowClient.ts';
import { WindowSource } from '../../src/shared/notion-database-sys/src/store/window/windowSource.ts';
import { orderIndex, type WindowResponse } from '../../src/shared/notion-database-sys/src/store/window/windowQuery.ts';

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

const flush = () => new Promise<void>(resolve => setImmediate(resolve));
const timeout = (state = 'building') =>
  Object.assign(new Error('window_page_timeout'), { status: 422, order_index: state });

function retryFixture(send: () => Promise<WindowResponse>) {
  let calls = 0;
  const source = new WindowSource({
    resource: 't', order: [], filter: { name: 'Madrid' }, onChange() {},
    fetch(request, signal) {
      if (request.limit === 1) return new Promise<WindowResponse>(() => {});
      return retryWhileBusy(() => {
        calls += 1;
        return send();
      }, signal);
    },
  });
  source.ensureRange(0, 0);
  source.start();
  return { source, calls: () => calls };
}

test('building timeouts and busy replies retry each second until the page arrives', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const errors = [timeout(), Object.assign(busy(), { order_index: 'building' })];
  const { source, calls } = retryFixture(async () => {
    if (errors.length) throw errors.shift();
    return {
      order_index: 'ready', cols: [{ name: 'id', type: 'INTEGER' }], rows: [[7]],
      first_key: [7], last_key: [7], has_more: false, count: { n: 1, exact: true },
    };
  });
  await flush();
  for (let expected = 1; expected <= 2; expected += 1) {
    t.mock.timers.tick(999);
    await flush();
    assert.equal(calls(), expected);
    assert.equal(source.orderState, 'building');
    assert.equal(source.blockError(0), undefined);
    t.mock.timers.tick(1);
    await flush();
  }
  assert.equal(calls(), 3);
  assert.deepEqual(source.rowAt(0), [7]);
  source.dispose();
});

test('refused or missing order state ends build retries with the original error', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const failure of [timeout('refused'), busy()]) {
    const errors = [timeout(), failure];
    const { source, calls } = retryFixture(async () => { throw errors.shift(); });
    await flush();
    t.mock.timers.tick(1000);
    await flush();
    assert.equal(source.blockError(0), failure.message);
    assert.equal(source.orderState, orderIndex(failure));
    source.dispose();
    assert.equal(calls(), 2);
  }
  assert.equal(orderIndex({ order_index: 'future' }), undefined);
});

test('a build still pending at 90 seconds stops with Retry', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { source, calls } = retryFixture(async () => { throw timeout(); });
  await flush();
  t.mock.timers.tick(90_000);
  await flush();
  assert.equal(source.blockError(0), 'window_page_timeout');
  const stopped = calls();
  t.mock.timers.tick(5000);
  await flush();
  assert.equal(calls(), stopped);
  source.dispose();
});

test('disposing the previous query cancels the build retry', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { source, calls } = retryFixture(async () => { throw timeout(); });
  await flush();
  source.dispose();
  t.mock.timers.tick(1000);
  await flush();
  assert.equal(calls(), 1);
  assert.equal(source.blockError(0), undefined);
});
