/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   fixed-table-window.test.ts                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/13 18:30:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/13 18:30:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { computeFixedWindow, sameFixedWindow } from "../../src/shared/notion-database-sys/src/components/views/table/fixedTableWindow.ts";

test("empty table or zero viewport produces an empty window with zero spacers", () => {
  assert.deepEqual(computeFixedWindow(0, 600, 34, 0, 34), {
    paddingTop: 0, paddingBottom: 0, firstIndex: 0, lastIndex: -1,
  });
  assert.deepEqual(computeFixedWindow(100, 0, 34, 500, 34), {
    paddingTop: 0, paddingBottom: 0, firstIndex: 0, lastIndex: -1,
  });
});

test("top of table clamps firstIndex to 0 and computes trailing spacer", () => {
  const win = computeFixedWindow(0, 340, 34, 100, 34, 3);
  assert.equal(win.firstIndex, 0);
  assert.equal(win.lastIndex, 13);
  assert.equal(win.paddingTop, 0);
  assert.equal(win.paddingBottom, (99 - 13) * 34);
});

test("mid-table scroll applies scrollMargin and symmetric overscan", () => {
  const win = computeFixedWindow(340 + 34, 340, 34, 100, 34, 3);
  assert.equal(win.firstIndex, 7);
  assert.equal(win.lastIndex, 23);
  assert.equal(win.paddingTop, 7 * 34);
  assert.equal(win.paddingBottom, (99 - 23) * 34);
});

test("bottom of table clamps lastIndex to count - 1 with zero bottom spacer", () => {
  const win = computeFixedWindow(100 * 34, 340, 34, 100, 34, 3);
  assert.equal(win.lastIndex, 99);
  assert.equal(win.paddingBottom, 0);
});

test("sameFixedWindow detects identical vs changed windows", () => {
  const a = computeFixedWindow(100, 340, 34, 100, 34, 3);
  const b = computeFixedWindow(100, 340, 34, 100, 34, 3);
  const c = computeFixedWindow(500, 340, 34, 100, 34, 3);
  assert.equal(sameFixedWindow(a, b), true);
  assert.equal(sameFixedWindow(a, c), false);
});
