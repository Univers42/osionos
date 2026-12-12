/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   window-block-cache.test.ts                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/12 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DEFAULT_MAX_BLOCKS,
  DEFAULT_MAX_BYTES,
  WindowBlockCache,
  estimateBlockBytes,
} from '../../src/shared/notion-database-sys/src/store/window/blockCache.ts';
import {
  decodeWindowResponse,
  type DecodedWindowBlock,
} from '../../src/shared/notion-database-sys/src/store/window/windowQuery.ts';

function makeBlock(rows: number, cols: number, payloadLen: number): DecodedWindowBlock {
  const colDefs = Array.from({ length: cols }, (_, c) => ({ name: `c${c}`, type: 'text' }));
  const text = 'x'.repeat(payloadLen);
  const rowData = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, (_, c) => (c === 0 ? text : c)),
  );
  return decodeWindowResponse({
    cols: colDefs,
    rows: rowData,
    first_key: 'k0',
    last_key: 'k1',
    has_more: true,
  });
}

function makeRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state;
  };
}

test('both block count and byte bounds hold under 10,000 random puts', () => {
  const maxBlocks = DEFAULT_MAX_BLOCKS;
  const maxBytes = 256 * 1024;
  const cache = new WindowBlockCache({ maxBlocks, maxBytes });
  const rand = makeRng(0x5eed1234);

  const small = makeBlock(4, 4, 32);
  const medium = makeBlock(16, 8, 128);
  const large = makeBlock(32, 8, 512);
  const pool = [small, medium, large];

  for (let i = 0; i < 10_000; i += 1) {
    const key = rand() % 200;
    const block = pool[rand() % pool.length];
    const stored = cache.put(key, block);
    assert.equal(stored, true);
    assert.ok(cache.size <= maxBlocks, `size ${cache.size} > ${maxBlocks}`);
    assert.ok(cache.byteSize <= maxBytes, `byteSize ${cache.byteSize} > ${maxBytes}`);
    if ((rand() & 3) === 0) {
      cache.get(rand() % 200);
    }
  }
});

test('evicts least recently used block first and promotes on get', () => {
  const cache = new WindowBlockCache({ maxBlocks: 3, maxBytes: DEFAULT_MAX_BYTES });
  const b0 = makeBlock(1, 2, 4);
  const b1 = makeBlock(1, 2, 4);
  const b2 = makeBlock(1, 2, 4);
  const b3 = makeBlock(1, 2, 4);

  cache.put(0, b0);
  cache.put(1, b1);
  cache.put(2, b2);
  // Touch 0 so 1 becomes the least recently used entry.
  assert.equal(cache.get(0), b0);

  cache.put(3, b3);
  assert.equal(cache.peek(1), undefined);
  assert.equal(cache.peek(0), b0);
  assert.equal(cache.peek(2), b2);
  assert.equal(cache.peek(3), b3);
});

test('memoised display strings are cached per block and freed on eviction', () => {
  const cache = new WindowBlockCache({ maxBlocks: 2, maxBytes: DEFAULT_MAX_BYTES });
  const block0 = makeBlock(2, 2, 4);
  const block1 = makeBlock(2, 2, 4);
  const block2 = makeBlock(2, 2, 4);

  cache.put(0, block0);
  cache.put(1, block1);

  let formatCalls = 0;
  const format = (v: unknown) => {
    formatCalls += 1;
    return `fmt:${String(v)}`;
  };

  assert.equal(cache.getOrFormat(0, 0, 0, format), 'fmt:xxxx');
  assert.equal(cache.getOrFormat(0, 0, 0, format), 'fmt:xxxx');
  assert.equal(formatCalls, 1);

  // Touch block 1 so block 0 is evicted when block 2 is inserted.
  cache.get(1);
  cache.put(2, block2);
  assert.equal(cache.peek(0), undefined);
  assert.equal(cache.getOrFormat(0, 0, 0, format), undefined);

  // Re-inserting block 0 must recompute because its memoised map was released.
  cache.put(0, block0);
  assert.equal(cache.getOrFormat(0, 0, 0, format), 'fmt:xxxx');
  assert.equal(formatCalls, 2);
});

test('refuses a block larger than the byte bound without evicting existing blocks', () => {
  const maxBytes = 4096;
  const cache = new WindowBlockCache({ maxBlocks: 64, maxBytes });
  const small = makeBlock(2, 2, 8);
  const oversized = makeBlock(8, 8, 256);

  assert.ok(estimateBlockBytes(oversized) > maxBytes);
  assert.equal(cache.put(1, small), true);
  const beforeBytes = cache.byteSize;

  assert.equal(cache.put(2, oversized), false);
  assert.equal(cache.size, 1);
  assert.equal(cache.byteSize, beforeBytes);
  assert.equal(cache.peek(1), small);
  assert.equal(cache.peek(2), undefined);
});
