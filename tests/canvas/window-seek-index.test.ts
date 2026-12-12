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

import { SeekIndex } from '../../src/shared/notion-database-sys/src/store/window/seekIndex.ts';

test('returns null when empty or when target precedes the first anchor', () => {
  const index = new SeekIndex();
  assert.equal(index.lookup(0), null);
  assert.equal(index.lookup(500), null);

  index.set(1024, 'opaque:fp1:1024');
  assert.equal(index.lookup(0), null);
  assert.equal(index.lookup(1023), null);
});

test('resolves nearest anchor at or before target row with exact distance', () => {
  const index = new SeekIndex();
  index.set(0, 'cur:0');
  index.set(2048, 'cur:2048');
  index.set(1024, 'cur:1024');
  index.set(4096, 'cur:4096');

  assert.deepEqual(index.lookup(0), { row: 0, cursor: 'cur:0', distance: 0 });
  assert.deepEqual(index.lookup(1023), { row: 0, cursor: 'cur:0', distance: 1023 });
  assert.deepEqual(index.lookup(1024), { row: 1024, cursor: 'cur:1024', distance: 0 });
  assert.deepEqual(index.lookup(3500), { row: 2048, cursor: 'cur:2048', distance: 1452 });
  assert.deepEqual(index.lookup(9_999_999), {
    row: 4096,
    cursor: 'cur:4096',
    distance: 9_999_999 - 4096,
  });
});

test('updates existing anchor in place and preserves opaque cursor strings verbatim', () => {
  const index = new SeekIndex();
  const rawCursor = 'v1|fp=abc123|k=["2026-12-12","a:b",42]';
  index.set(1024, 'old-cursor');
  index.set(1024, rawCursor);

  assert.equal(index.size, 1);
  assert.equal(index.lookup(1500)?.cursor, rawCursor);

  index.clear();
  assert.equal(index.size, 0);
  assert.equal(index.lookup(1500), null);
});

test('rejects negative or non-integer anchor rows', () => {
  const index = new SeekIndex();
  assert.throws(() => index.set(-1, 'cur'), RangeError);
  assert.throws(() => index.set(1.5, 'cur'), RangeError);
});
