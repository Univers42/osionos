/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   window-order-build.test.ts                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/12 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from 'node:assert/strict';
import test from 'node:test';

import type { WindowRequest, WindowResponse } from '../../src/shared/notion-database-sys/src/store/window/windowQuery.ts';
import { WindowSource } from '../../src/shared/notion-database-sys/src/store/window/windowSource.ts';

const flush = () => new Promise<void>(resolve => setImmediate(resolve));
const first = '18446744073709551614';
const second = '18446744073709551615';

function page(id: number, tag?: string): WindowResponse {
  return {
    cols: [{ name: 'id', type: 'INTEGER' }], rows: [[id]],
    first_key: [id], last_key: [id], has_more: true,
    count: { n: 8192, exact: true },
    order_index: 'ready', ...(tag && { order_index_build: tag }),
  };
}

test('only a new ready build invalidates visible rows and rejects late blocks', async t => {
  const reads: { offset?: number; answer: (value: WindowResponse) => void }[] = [];
  let changes = 0;
  const source = new WindowSource({
    resource: 't', blockRows: 128, order: [], onChange() { changes += 1; },
    fetch(request) {
      if (request.count === 'exact') return Promise.resolve(page(0, first));
      return new Promise<WindowResponse>(answer => reads.push({ offset: request.offset, answer }));
    },
  });
  t.after(() => source.dispose());
  source.ensureRange(0, 0);
  reads[0].answer(page(0, first));
  await flush();
  reads[1].answer(page(128, first));
  await flush();
  assert.deepEqual(source.rowAt(0), [0]);
  reads[2].answer(page(256));
  await flush();
  assert.deepEqual(source.rowAt(128), [128]);
  source.ensureRange(0, 384);
  await flush();
  const late = reads.find(read => read.offset === 512);
  const before = changes;
  reads[3].answer(page(384, second));
  await flush();
  assert.equal(changes, before + 1);
  assert.equal(source.rowAt(0), undefined);
  assert.equal(source.rowAt(128), undefined);
  assert.equal(source.rowAt(256), undefined);
  const replacement = reads.find(read => read.offset === 0);
  assert.ok(replacement);
  replacement.answer(page(7, second));
  await flush();
  assert.deepEqual(source.rowAt(0), [7]);
  assert.ok(late);
  late.answer(page(512, first));
  await flush();
  assert.equal(source.rowAt(512), undefined);
  assert.deepEqual(source.rowAt(0), [7]);
});

function rejected(state?: 'waiting' | 'building') {
  return Object.assign(new Error('window: window_offset: request at most 1023 rows'), {
    status: 422, ...(state && { order_index: state }),
  });
}

test('waiting resumes the saved walk and only retries deep offsets after ready', async t => {
  const requests: WindowRequest[] = [];
  const source = new WindowSource({
    resource: 't', order: [], onChange() {},
    async fetch(request) {
      requests.push(request);
      if (requests.length === 1) return { ...page(1023), order_index: 'waiting' };
      if (requests.length === 3) throw rejected('waiting');
      if (requests.length === 4) return { ...page(2047), order_index: 'waiting' };
      return page(request.offset ?? 0, first);
    },
  });
  t.after(() => source.dispose());
  source.start();
  await flush();
  source.ensureRange(4096, 4096);
  await flush();
  assert.equal(requests[2].offset, 4096);
  assert.deepEqual(requests.slice(3, 5).map(r => [r.after, r.offset]), [[[1023], 1023], [[2047], 1023]]);
  assert.equal(requests[5].offset, 4096);
  assert.equal(source.blockError(4096), undefined);
  assert.deepEqual(source.rowAt(4096), [4096]);
});

test('untagged offset failure remains a block error', async t => {
  const source = new WindowSource({
    resource: 't', order: [], onChange() {},
    async fetch(request) {
      if ((request.offset ?? 0) >= 1024) throw rejected();
      return page(0, first);
    },
  });
  t.after(() => source.dispose());
  source.ensureRange(0, 0);
  await flush();
  source.ensureRange(4096, 4096);
  await flush();
  assert.equal(source.blockError(4096), rejected().message);
});

test('building polls a shallow count once a second and stops at the deadline', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const requests: WindowRequest[] = [];
  const source = new WindowSource({
    resource: 't', order: [], onChange() {},
    async fetch(request) {
      requests.push(request);
      if (requests.length === 1) return page(0, first);
      if (requests.length === 2) throw rejected('building');
      return { ...page(0), order_index: 'building' };
    },
  });
  t.after(() => source.dispose());
  source.start();
  await flush();
  source.ensureRange(4096, 4096);
  await flush();
  t.mock.timers.tick(999);
  await flush();
  assert.equal(requests.length, 2);
  t.mock.timers.tick(1);
  await flush();
  assert.equal(requests[2].count, 'exact');
  assert.equal(requests[2].offset, undefined);
  t.mock.timers.tick(89_000);
  await flush();
  t.mock.timers.tick(2000);
  await flush();
  assert.equal(requests.length, 3);
  assert.equal(source.blockError(4096), undefined);
});

test('ready seek followed by refusal sends one deep read and resumes scanning', async t => {
  const reads: WindowRequest[] = [];
  let scans = 0;
  const source = new WindowSource({
    resource: 't', order: [], onChange() {},
    async seek() {
      scans += 1;
      if (scans === 1) {
        return { order_index: 'ready', anchors: [], scanned: 0, done: false, count: { n: 8192, exact: true } };
      }
      return new Promise<never>(() => {});
    },
    async fetch(request) {
      reads.push(request);
      throw Object.assign(rejected(), { order_index: 'refused' });
    },
  });
  t.after(() => source.dispose());
  source.start();
  await flush();
  source.ensureRange(4096, 4608);
  await flush();
  assert.deepEqual(reads.map(request => request.offset), [4096]);
  assert.equal(scans, 2);
  assert.equal(source.orderState, 'refused');
  assert.equal(source.blockError(4096), undefined);
});
