/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   window-source.test.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/12 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from 'node:assert/strict';
import test from 'node:test';

import { WindowBlockCache } from '../../src/shared/notion-database-sys/src/store/window/blockCache.ts';
import type {
  OpaqueCursor,
  WindowRequest,
  WindowResponse,
} from '../../src/shared/notion-database-sys/src/store/window/windowQuery.ts';
import { WindowSource } from '../../src/shared/notion-database-sys/src/store/window/windowSource.ts';

const rows = Array.from({ length: 5000 }, (_, i) => [i, `row ${i}`]);
const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

function position(cursor: OpaqueCursor): number {
  assert.ok(Array.isArray(cursor));
  return Number(cursor[0]);
}

function page(request: WindowRequest, withCount: boolean): WindowResponse {
  const { after, before, limit, offset = 0 } = request;
  const end = before === undefined ? rows.length : position(before);
  const start = after === undefined ? 0 : position(after) + 1;
  const first = before === undefined ? start + offset : Math.max(0, end - limit - offset);
  const data = rows.slice(first, Math.min(end, first + limit));
  return {
    cols: [{ name: 'id', type: 'INTEGER' }, { name: 'label', type: 'TEXT' }],
    rows: request.fields ? data.map(([id]) => [id]) : data,
    first_key: data.length ? [String(first)] : null,
    last_key: data.length ? [String(first + data.length - 1)] : null,
    has_more: before === undefined ? first + data.length < rows.length : first > 0,
    ...(withCount && request.count === 'exact' && { count: { n: rows.length, exact: true } }),
  };
}

function fixture(
  withCount = true,
  maxBlocks = 1,
  order: WindowRequest['order'] = [['id', 'asc']],
  countNeverResolves = false,
  filter?: unknown,
) {
  const requests: WindowRequest[] = [];
  const signals: AbortSignal[] = [];
  let failure = false;
  let changes = 0;
  const source = new WindowSource({
    resource: 't',
    order,
    filter,
    cache: new WindowBlockCache({ maxBlocks }),
    onChange: () => { changes += 1; },
    fetch(request, signal) {
      requests.push(request);
      signals.push(signal);
      if (failure) return Promise.reject(new Error('offline'));
      if (countNeverResolves && request.count === 'exact') {
        return new Promise<WindowResponse>(() => {});
      }
      return Promise.resolve(page(request, withCount));
    },
  });
  return {
    source, requests, signals,
    changes: () => changes,
    fail: (value: boolean) => { failure = value; },
  };
}

function checkBounds(requests: WindowRequest[]): void {
  for (const { limit, offset = 0 } of requests) {
    assert.ok(offset >= 0 && offset <= 1023);
    assert.ok(limit >= 1 && limit <= 512);
  }
}

test('the first block uses count none and an exact count is asked once separately', async () => {
  const { source, requests } = fixture();
  assert.equal(source.count(), null);
  source.ensureRange(0, 255);
  await flush();
  assert.equal(requests[0].after, undefined);
  assert.equal(requests[0].count, 'none');
  assert.equal(requests[1].limit, 1);
  assert.equal(requests[1].count, 'exact');
  assert.equal(requests[1].count_budget_ms, 2000);
  assert.deepEqual(requests[1].fields, ['id']);
  assert.deepEqual(source.count(), { n: 5000, exact: true });
  source.ensureRange(256, 511);
  await flush();
  const base = { op: 'window', resource: 't', order: [['id', 'asc']] };
  assert.deepEqual(requests.map(request => JSON.stringify(request)), [
    JSON.stringify({ ...base, limit: 256, count: 'none' }),
    JSON.stringify({ ...base, limit: 1, count: 'exact', count_budget_ms: 2000, fields: ['id'] }),
    JSON.stringify({ ...base, limit: 256, count: 'none', after: ['255'] }),
  ]);
  assert.deepEqual(requests[2].after, ['255']);
  assert.equal(requests[2].offset, undefined);
  assert.equal(requests[2].count, 'none');
  assert.deepEqual(source.rowAt(256), rows[256]);
  assert.equal(requests.filter((request) => request.count === 'exact').length, 1);
  checkBounds(requests);
});

test('an unresolved count does not block the first row and dispose aborts it', async () => {
  const { source, requests, signals } = fixture(true, 1, [['id', 'asc']], true);
  source.ensureRange(0, 0);
  await flush();
  assert.equal(requests.length, 2);
  assert.equal(requests[0].count, 'none');
  assert.equal(requests[1].count, 'exact');
  assert.deepEqual(source.rowAt(0), rows[0]);
  source.dispose();
  assert.ok(signals[1].aborted);
});

test('a distant block waits for its anchor and takes one request even after eviction', async () => {
  const { source, requests } = fixture();
  source.ensureRange(4000, 4000);
  assert.equal(source.rowAt(4000), undefined);
  assert.equal(requests.length, 0);
  assert.equal(source.reachableRows(), 1024);
  source.start();
  await flush();
  assert.deepEqual(requests.slice(0, 3).map((r) => r.offset), [1023, 1023, 1023]);
  assert.deepEqual(requests[0].fields, ['id']);
  assert.deepEqual(requests[3].after, ['3071']);
  assert.equal(requests[3].offset, 768);
  assert.equal(requests.filter((r) => r.limit === 256).length, 1);
  assert.deepEqual(source.rowAt(4000), rows[4000]);
  assert.equal(source.reachableRows(), 5000);
  source.ensureRange(0, 0);
  await flush();
  assert.equal(source.rowAt(4000), undefined);
  const previous = requests.length;
  source.ensureRange(4000, 4000);
  await flush();
  assert.equal(requests.length, previous + 1);
  assert.deepEqual(source.rowAt(4000), rows[4000]);
  checkBounds(requests);
});

test('every row agrees in both directions with only one resident block', async () => {
  const { source, requests } = fixture();
  const starts = Array.from({ length: Math.ceil(rows.length / 256) }, (_, i) => i * 256);
  for (const first of [...starts, ...starts.slice(0, -1).reverse()]) {
    const end = Math.min(first + 256, rows.length);
    source.ensureRange(first, end - 1);
    await flush();
    for (let i = first; i < end; i += 1) assert.deepEqual(source.rowAt(i), rows[i]);
  }
  assert.equal(requests.length, 2 * starts.length);
  // Block 0 is read from the start, which needs no cursor, so one backward step carries no `before`.
  assert.equal(requests.filter((r) => r.before !== undefined).length, starts.length - 2);
  assert.equal(requests.at(-1)?.before, undefined);
  assert.equal(requests.at(-1)?.after, undefined);
  assert.equal(source.reachableRows(), rows.length);
  checkBounds(requests);
});

test('missing count grows from loaded rows once and asks exactly once', async () => {
  const { source, requests } = fixture(false);
  source.ensureRange(0, 255);
  await flush();
  assert.deepEqual(source.count(), { n: 256, exact: false });
  source.start();
  await flush();
  assert.deepEqual(source.count(), { n: 5000, exact: true });
  assert.equal(source.reachableRows(), 5000);
  assert.equal(requests.filter((r) => r.count === 'exact').length, 1);
  checkBounds(requests);
});

test('range changes cancel stale reads and coalesce concurrent arrivals', async () => {
  const { source, requests, signals, changes } = fixture(true, 4);
  source.ensureRange(0, 1023);
  assert.equal(requests.length, 3);
  source.ensureRange(512, 1023);
  assert.ok(signals[0].aborted && signals[2].aborted);
  await flush();
  assert.equal(source.rowAt(0), undefined);
  assert.deepEqual(source.rowAt(512), rows[512]);
  assert.deepEqual(source.rowAt(1023), rows[1023]);
  assert.equal(changes(), 1);
  checkBounds(requests);
});

test('failed reads wait for a new range request before retrying', async () => {
  const { source, requests, fail } = fixture();
  fail(true);
  source.ensureRange(0, 0);
  await flush();
  assert.equal(source.blockError(0), 'offline');
  assert.equal(requests.length, 2);
  fail(false);
  source.ensureRange(0, 0);
  await flush();
  assert.equal(source.blockError(0), undefined);
  assert.deepEqual(source.rowAt(0), rows[0]);
  assert.equal(requests.length, 3);
  checkBounds(requests);
});

test('dispose cancels the walk and suppresses late replies', async () => {
  const { source, signals, changes } = fixture();
  source.start();
  source.dispose();
  await flush();
  assert.equal(signals.length, 1);
  assert.ok(signals[0].aborted);
  assert.equal(changes(), 0);
});

test('identity order learns a free anchor and projects the first known column', async () => {
  const { source, requests } = fixture(false, 1, []);
  source.ensureRange(768, 1023);
  await flush();
  assert.deepEqual(source.count(), { n: 1024, exact: false });
  assert.equal(source.reachableRows(), 2048);
  source.start();
  await flush();
  assert.equal(requests[1].count, 'exact');
  assert.equal(requests[1].fields, undefined);
  assert.deepEqual(requests[2].after, ['1023']);
  assert.deepEqual(requests[2].fields, ['id']);
  assert.deepEqual(requests[2].order, []);
  checkBounds(requests);
});

test('pages, counts and anchor probes carry the same filter', async () => {
  const filter = { price: { $gte: 10 } };
  const { source, requests } = fixture(false, 1, [], false, filter);
  source.ensureRange(0, 0);
  source.start();
  await flush();
  source.dispose();
  assert.equal(requests[0].limit, 256);
  assert.equal(requests[1].count, 'exact');
  assert.equal(requests[2].offset, 1023);
  for (const request of requests) assert.deepEqual(request.filter, filter);
});

test('ready reads four absolute pages in scroll order and cancels stale reads', async () => {
  const reads: { request: WindowRequest; signal: AbortSignal }[] = [];
  let seeks = 0;
  const source = new WindowSource({
    resource: 't', order: [], onChange() {},
    async seek() {
      seeks += 1;
      return { anchors: [], scanned: 0, done: true };
    },
    fetch(request, signal) {
      if (request.count === 'exact' || request.offset === undefined) {
        return Promise.resolve<WindowResponse>({ ...page(request, true), order_index: 'ready' });
      }
      reads.push({ request, signal });
      return new Promise<WindowResponse>(() => {});
    },
  });
  source.ensureRange(0, 0);
  source.start();
  await flush();
  assert.equal(source.reachableRows(), 5000);
  source.ensureRange(3840, 3850);
  const pending = () => reads.filter(read => !read.signal.aborted).map(read => read.request.offset);
  assert.deepEqual(pending(), [3840, 4096, 4352, 4608]);
  source.ensureRange(2304, 2310);
  assert.deepEqual(pending(), [2304, 2048, 1792, 1536]);
  assert.ok(reads.every(({ request }) => request.limit === 256 && !request.after && !request.before));
  assert.equal(seeks, 0);
  source.dispose();
  assert.deepEqual(pending(), []);
});
