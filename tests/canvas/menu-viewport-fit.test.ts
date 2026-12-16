/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   menu-viewport-fit.test.ts                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The title-bar menu's viewport fit: a panel that reaches past an edge shifts,
// a submenu flips to the roomier side, and a top menu too tall for the window
// caps its height instead of hanging out of it (owner report 2026-12-15, the
// Customize layout menu cut off at the window edge).
import assert from "node:assert/strict";
import test from "node:test";

import { anchoredMenuBox, fitMenuToViewport, MENU_ANCHOR_GAP } from "@/widgets/top-bar/ui/menuViewportFit";
import { MENU_EDGE } from "@/shared/ui/molecules/contextMenuPlace";

const VIEW = { width: 1280, height: 832 };
const trigger = { left: 1158, top: 6, width: 28, height: 28 };
const size = { width: 235, height: 336 };

test("a menu that fits is left exactly where its anchor puts it", () => {
  const box = anchoredMenuBox(trigger, size, 0, "right");
  assert.deepEqual(box, { left: 951, top: 38, width: 235, height: 336 });
  assert.deepEqual(fitMenuToViewport(box, trigger, VIEW, 0), { dx: 0, dy: 0, flipX: false, maxHeight: null });
});

test("a left-aligned menu hanging past the right edge shifts left to the edge margin", () => {
  const anchor = { left: 1200, top: 6, width: 40, height: 28 };
  const box = anchoredMenuBox(anchor, size, 0, "left");
  const fit = fitMenuToViewport(box, anchor, VIEW, 0);
  assert.equal(fit.dx, VIEW.width - MENU_EDGE - (box.left + box.width));
  assert.equal(box.left + fit.dx + box.width, VIEW.width - MENU_EDGE);
});

test("a right-aligned menu wider than the room to the left shifts right to the edge margin", () => {
  const anchor = { left: 100, top: 6, width: 28, height: 28 };
  const wide = { width: 300, height: 336 };
  const box = anchoredMenuBox(anchor, wide, 0, "right");
  assert.ok(box.left < MENU_EDGE);
  const fit = fitMenuToViewport(box, anchor, VIEW, 0);
  assert.equal(fit.dx, MENU_EDGE - box.left);
});

test("a menu taller than the window caps at the bottom margin, measured from its own top", () => {
  const short = { width: 1280, height: 360 };
  const box = anchoredMenuBox(trigger, size, 0, "right");
  const fit = fitMenuToViewport(box, trigger, short, 0);
  assert.equal(fit.maxHeight, short.height - MENU_EDGE - box.top);
  assert.ok(box.top + (fit.maxHeight ?? 0) <= short.height - MENU_EDGE);
});

test("a submenu past the right edge flips to the left of its parent row when the room is there", () => {
  const row = { left: 1000, top: 100, width: 235, height: 28 };
  const box = anchoredMenuBox(row, { width: 210, height: 200 }, 1, "left");
  assert.ok(box.left + box.width > VIEW.width - MENU_EDGE);
  const fit = fitMenuToViewport(box, row, VIEW, 1);
  assert.equal(fit.flipX, true);
  assert.equal(fit.dx, 0);
  const flippedLeft = row.left - MENU_ANCHOR_GAP - box.width;
  assert.ok(flippedLeft >= MENU_EDGE);
  assert.ok(flippedLeft + box.width <= VIEW.width - MENU_EDGE);
});

test("a submenu with no room on either side stays right and shifts inside the edge", () => {
  const row = { left: 600, top: 100, width: 235, height: 28 };
  const box = anchoredMenuBox(row, { width: 600, height: 200 }, 1, "left");
  const fit = fitMenuToViewport(box, row, VIEW, 1);
  assert.equal(fit.flipX, false);
  assert.equal(box.left + fit.dx + box.width, VIEW.width - MENU_EDGE);
});

test("a submenu hanging past the bottom shifts up, and never above the top margin", () => {
  const row = { left: 100, top: 700, width: 235, height: 28 };
  const box = anchoredMenuBox(row, { width: 210, height: 200 }, 1, "left");
  const fit = fitMenuToViewport(box, row, VIEW, 1);
  assert.equal(fit.dy, VIEW.height - MENU_EDGE - (box.top + box.height));
  assert.equal(box.top + fit.dy + box.height, VIEW.height - MENU_EDGE);
  const high = { left: 100, top: 4, width: 235, height: 28 };
  const tallBox = anchoredMenuBox(high, { width: 210, height: 900 }, 1, "left");
  const clamped = fitMenuToViewport(tallBox, high, VIEW, 1);
  assert.equal(clamped.maxHeight, VIEW.height - 2 * MENU_EDGE);
  assert.equal(tallBox.top + clamped.dy, MENU_EDGE);
});
