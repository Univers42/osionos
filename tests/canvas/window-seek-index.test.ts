/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   window-seek-index.test.ts                          :+:      :+:    :+:   */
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
  SeekIndexRequest,
  SeekIndexResponse,
  WindowRequest,
  WindowResponse,
} from '../../src/shared/notion-database-sys/src/store/window/windowQuery.ts';
import { WindowSource } from '../../src/shared/notion-database-sys/src/store/window/windowSource.ts';

const STRIDE = 1024;
const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

function position(cursor: OpaqueCursor): number {
  assert.ok(Array.isArray(cursor));
  return Number(cursor[0]);
}

function makePage(request: WindowRequest, totalRows: number, withCount = false): WindowResponse {
  const { after, before, limit, offset = 0 } = request;
  const end = before === undefined ? totalRows : position(before);
  const start = after === undefined ? 0 : position(after) + 1;
  const first = before === undefined ? start + offset : Math.max(0, end - limit - offset);
  const stop = Math.min(end, first + limit);
  const data = Array.from({ length: Math.max(0, stop - first) }, (_, i) => {
    const idx = first + i;
    return [idx, `row ${idx}`] as const;
  });
  return {
    cols: [{ name: 'id', type: 'INTEGER' }, { name: 'label', type: 'TEXT' }],
    rows: request.fields ? data.map(([id]) => [id]) : data,
    first_key: data.length ? [String(first)] : null,
    last_key: data.length ? [String(first + data.length - 1)] : null,
    has_more: before === undefined ? first + data.length < totalRows : first > 0,
    ...(withCount && request.count === 'exact' && { count: { n: totalRows, exact: true } }),
  };
}

function makeAnchors(base: number, count: number): OpaqueCursor[] {
  return Array.from({ length: count }, (_, i) => [String(base + (i + 1) * STRIDE - 1)]);
}

function createFixture(
  totalRows: number,
  seekHandler?: (request: SeekIndexRequest, signal: AbortSignal) => Promise<SeekIndexResponse>,
  withCount = false,
) {
  const fetchRequests: WindowRequest[] = [];
  const seekRequests: SeekIndexRequest[] = [];
  const seekSignals: AbortSignal[] = [];
  let changes = 0;

  const source = new WindowSource({
    resource: 't',
    order: [['id', 'asc']],
    cache: new WindowBlockCache({ maxBlocks: 2 }),
    onChange: () => { changes += 1; },
    fetch(request) {
      fetchRequests.push(request);
      return Promise.resolve(makePage(request, totalRows, withCount));
    },
    ...(seekHandler && {
      seek(request, signal) {
        seekRequests.push(request);
        seekSignals.push(signal);
        return seekHandler(request, signal);
      },
    }),
  });

  return {
    source,
    fetchRequests,
    seekRequests,
    seekSignals,
    changes: () => changes,
  };
}

test('seek_index loads a far row after two seek calls and zero walk probes, setting exact total', async () => {
  let call = 0;
  const { source, fetchRequests, seekRequests, changes } = createFixture(501_000, () => {
    call += 1;
    if (call === 1) {
      return Promise.resolve({
        anchors: makeAnchors(0, 250),
        scanned: 256_000,
        done: false,
      });
    }
    return Promise.resolve({
      anchors: makeAnchors(256_000, 239),
      scanned: 245_000,
      done: true,
    });
  });

  source.ensureRange(500_000, 500_000);
  source.start();
  await flush();

  assert.equal(seekRequests.length, 2);
  assert.equal(seekRequests[0].op, 'seek_index');
  assert.equal(seekRequests[0].stride, STRIDE);
  assert.equal(seekRequests[0].budget_ms, 250);
  assert.equal(seekRequests[0].after, undefined);
  assert.deepEqual(seekRequests[1].after, ['255999']);

  const walkProbes = fetchRequests.filter((r) => r.offset === STRIDE - 1);
  assert.equal(walkProbes.length, 0);

  const blockReq = fetchRequests.find((r) => r.limit === 256);
  assert.ok(blockReq);
  assert.deepEqual(blockReq.after, ['499711']);
  assert.equal(blockReq.offset, 256);
  assert.deepEqual(source.rowAt(500_000), [500_000, 'row 500000']);
  assert.deepEqual(source.count(), { n: 501_000, exact: true });
  assert.equal(changes(), 3);
});

test('seek error falls back to walk from current frontier with no further seek calls', async () => {
  let call = 0;
  const { source, fetchRequests, seekRequests } = createFixture(4000, () => {
    call += 1;
    if (call === 1) {
      return Promise.resolve({
        anchors: makeAnchors(0, 1),
        scanned: STRIDE,
        done: false,
      });
    }
    return Promise.reject(new Error('429 window_busy'));
  });

  source.ensureRange(3000, 3000);
  source.start();
  await flush();

  assert.equal(seekRequests.length, 2);
  const walkProbes = fetchRequests.filter((r) => r.offset === STRIDE - 1);
  assert.ok(walkProbes.length >= 1);
  assert.deepEqual(walkProbes[0].after, ['1023']);
  assert.deepEqual(source.rowAt(3000), [3000, 'row 3000']);
});

test('two empty done:false seek responses fall back to walk from current frontier', async () => {
  const { source, fetchRequests, seekRequests } = createFixture(4000, () =>
    Promise.resolve({ anchors: [], scanned: 0, done: false }),
  );

  source.ensureRange(2000, 2000);
  source.start();
  await flush();

  assert.equal(seekRequests.length, 2);
  const walkProbes = fetchRequests.filter((r) => r.offset === STRIDE - 1);
  assert.ok(walkProbes.length >= 1);
  assert.equal(walkProbes[0].after, undefined);
  assert.deepEqual(source.rowAt(2000), [2000, 'row 2000']);
});

test('dispose aborts in-flight seek and suppresses late onChange', async () => {
  let resolveSeek!: (value: SeekIndexResponse) => void;
  const { source, seekSignals, changes } = createFixture(
    5000,
    () => new Promise<SeekIndexResponse>((resolve) => { resolveSeek = resolve; }),
  );

  source.start();
  source.dispose();
  assert.equal(seekSignals.length, 1);
  assert.ok(seekSignals[0].aborted);

  resolveSeek({ anchors: makeAnchors(0, 1), scanned: STRIDE, done: false });
  await flush();
  assert.equal(changes(), 0);
});

test('without seek option, request sequence matches the existing walk', async () => {
  const { source, fetchRequests } = createFixture(5000, undefined, true);
  source.ensureRange(4000, 4000);
  source.start();
  await flush();

  assert.deepEqual(fetchRequests.slice(0, 3).map((r) => r.offset), [1023, 1023, 1023]);
  assert.deepEqual(fetchRequests[0].fields, ['id']);
  assert.deepEqual(fetchRequests[3].after, ['3071']);
  assert.equal(fetchRequests[3].offset, 768);
  assert.deepEqual(source.rowAt(4000), [4000, 'row 4000']);
});
