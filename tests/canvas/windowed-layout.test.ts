/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   windowed-layout.test.ts                            :+:      :+:    :+:   */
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
  columnWindow, keyPosition, rowLayout, scrollBounds, wheelRows,
} from '../../src/shared/notion-database-sys/src/components/views/windowed/windowedLayout.ts';

test('fractional positions translate a constant pool with eight spare rows on both sides', () => {
  assert.deepEqual(rowLayout(19.5, 341), { first: 11, translate: -289, visible: 11, slots: 27 });
  assert.equal(rowLayout(0, 340).slots, 26);
  assert.equal(rowLayout(1000, 340).slots, 26);
});

test('column windows include partial columns and two neighbours, bounded by the table', () => {
  assert.deepEqual(columnWindow(0, 432, 20), { first: 0, end: 4, offset: 0 });
  assert.deepEqual(columnWindow(973, 360, 20), { first: 3, end: 10, offset: 540 });
  assert.deepEqual(columnWindow(3312, 360, 20), { first: 16, end: 20, offset: 2880 });
  assert.deepEqual(columnWindow(0, 600, 1), { first: 0, end: 1, offset: 0 });
});

test('wheel units and key movement stay in row space', () => {
  assert.equal(wheelRows(17, 0, 340), 0.5);
  assert.equal(wheelRows(-1, 1, 340), -1);
  assert.equal(wheelRows(1, 2, 340), 10);
  assert.equal(keyPosition('ArrowDown', 2.5, 340), 3.5);
  assert.equal(keyPosition('ArrowUp', 2.5, 340), 1.5);
  assert.equal(keyPosition('PageDown', 2, 340), 12);
  assert.equal(keyPosition('PageUp', 12, 340), 2);
});

test('Home and End clamp to reachable viewports even with an exact larger count', () => {
  const bounds = scrollBounds({ n: 13_000_000, exact: true }, 1024, 340);
  assert.equal(bounds.clamp(keyPosition('Home', 100, 340)!), 0);
  assert.equal(bounds.clamp(keyPosition('End', 100, 340)!), 1014);
  assert.equal(bounds.toRow(bounds.height), 1014);
  assert.equal(scrollBounds({ n: 10, exact: false }, 1024, 340).height, 1024 * 34);
});

test('growing the count remaps the same fractional top row under the height cap', () => {
  const before = scrollBounds({ n: 1_000_000, exact: false }, 900_000, 340);
  const after = scrollBounds({ n: 13_000_000, exact: true }, 13_000_000, 340);
  const row = 800_000.5;
  assert.equal(before.height, 15_000_000);
  assert.equal(after.height, before.height);
  assert.ok(before.toPixel(row) > after.toPixel(row));
  assert.ok(Math.abs(after.toRow(after.toPixel(before.clamp(row))) - row) < 1e-8);
  assert.equal(after.toRow(after.height - 340), 12_999_990);
  assert.equal(after.toPixel(12_999_990), after.height - 340);
});
