/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   window-scroll-map.test.ts                          :+:      :+:    :+:   */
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
  MAX_SCROLL_HEIGHT_PX,
  createScrollMap,
} from '../../src/shared/notion-database-sys/src/store/window/scrollMap.ts';

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

const ROW_HEIGHT = 34;
const ROW_COUNTS = [0, 1, 1_000, 1_000_000, 1_000_000_000];

test('scrollMap round-trips row -> px -> row and stays bounded and monotonic', () => {
  const rand = makeSeededRng(0xdeadbeef);

  for (const n of ROW_COUNTS) {
    const map = createScrollMap(n, ROW_HEIGHT);
    assert.ok(map.totalHeightPx <= MAX_SCROLL_HEIGHT_PX);
    assert.equal(map.pxToRow(0), 0);

    if (n === 0) {
      assert.equal(map.totalHeightPx, 0);
      assert.equal(map.rowToPx(0), 0);
      continue;
    }

    assert.equal(map.pxToRow(map.totalHeightPx), n - 1);
    assert.equal(map.pxToRow(map.rowToPx(n - 1)), n - 1);

    const sampleRows: number[] = [0, n - 1];
    for (let i = 0; i < 10_000; i += 1) {
      const row = Math.floor(rand() * n);
      sampleRows.push(row);
      const px = map.rowToPx(row);
      assert.equal(map.pxToRow(px), row, `round-trip failed for N=${n}, row=${row}`);
    }

    sampleRows.sort((a, b) => a - b);
    let prevPx = -1;
    let prevRowFromPx = -1;
    for (let i = 0; i < sampleRows.length; i += 1) {
      const r = sampleRows[i];
      const px = map.rowToPx(r);
      const back = map.pxToRow(px);
      assert.ok(px >= prevPx, `non-monotonic px at N=${n}, row=${r}`);
      assert.ok(back >= prevRowFromPx, `non-monotonic row at N=${n}, px=${px}`);
      prevPx = px;
      prevRowFromPx = back;
    }
  }
});
