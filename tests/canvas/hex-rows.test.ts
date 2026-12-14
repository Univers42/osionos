/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   hex-rows.test.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The Explorer's hex view (any-file): rows of 16 bytes like VS Code's hex editor, only the rows in
// view rendered, an offset typed in hex or decimal, and the keys that move the selected byte.
import assert from "node:assert/strict";
import test from "node:test";

import {
  COMPACT_BELOW,
  asciiOf,
  bytesPerRowFor,
  describeByte,
  formatOffset,
  hexOfRange,
  hexRow,
  nextSelection,
  parseOffset,
  rowCount,
  visibleRows,
} from "../../src/features/ide/model/hexRows.ts";

const bytes = Uint8Array.from({ length: 40 }, (_, i) => i * 7);

test("a row is 16 bytes, the last one short, and an empty file has no rows", () => {
  assert.equal(rowCount(0, 16), 0);
  assert.equal(rowCount(16, 16), 1);
  assert.equal(rowCount(17, 16), 2);
});

// At a 470 px pane a 16-byte row cut the ASCII column off (0.6.42).
test("a pane narrower than a 16-byte row shows 8 bytes a row, and the row count follows", () => {
  assert.equal(COMPACT_BELOW, 576);
  assert.equal(bytesPerRowFor(0), 16, "not measured yet, or a server render");
  assert.equal(bytesPerRowFor(470), 8);
  assert.equal(bytesPerRowFor(300), 8);
  assert.equal(bytesPerRowFor(COMPACT_BELOW - 1), 8);
  assert.equal(bytesPerRowFor(COMPACT_BELOW), 16);
  assert.equal(rowCount(16, 8), 2);
  assert.equal(rowCount(17, 8), 3);
  assert.equal(rowCount(8 * 1024 * 1024, 8) * 20, 20_971_520, "under Chromium's ~33.5 M px element height");
});

test("offsets are at least 8 hex digits, longer when the file needs it", () => {
  assert.equal(formatOffset(0), "00000000");
  assert.equal(formatOffset(0x1f0), "000001F0");
  assert.equal(formatOffset(0x1_0000_0000), "100000000");
});

test("a row is its hex bytes in two groups of 8 and an ASCII column", () => {
  const text = new TextEncoder().encode("Hello, world!\n\u0001~ tail");
  assert.deepEqual(hexRow(text, 0, 16), {
    offset: "00000000",
    left: ["48", "65", "6C", "6C", "6F", "2C", "20", "77"],
    right: ["6F", "72", "6C", "64", "21", "0A", "01", "7E"],
    ascii: "Hello, world!..~",
  });
  assert.deepEqual(hexRow(text, 1, 16), { offset: "00000010", left: ["20", "74", "61", "69", "6C"], right: [], ascii: " tail" });
  assert.deepEqual(hexRow(text, 1, 8), { offset: "00000008", left: ["6F", "72", "6C", "64"], right: ["21", "0A", "01", "7E"], ascii: "orld!..~" });
  assert.equal(asciiOf(0x7f), ".");
  assert.equal(asciiOf(0x20), " ");
  assert.equal(asciiOf(0xe9), ".");
});

test("only the rows in view, plus overscan, are rendered", () => {
  const view = (scrollTop: number) => visibleRows({ scrollTop, viewport: 200, rowHeight: 20, total: 524_288, overscan: 4 });
  assert.deepEqual(view(0), { first: 0, last: 14 });
  assert.deepEqual(view(2000), { first: 96, last: 114 });
  assert.deepEqual(view(524_288 * 20), { first: 524_284, last: 524_287 }, "clamped at the end of an 8 MiB file");
  const { first, last } = view(10_000_000);
  assert.ok(last - first + 1 <= 19, "an 8 MiB file renders 19 rows, not 524 288");
  assert.deepEqual(visibleRows({ scrollTop: 0, viewport: 200, rowHeight: 20, total: 0, overscan: 4 }), { first: 0, last: -1 });
});

test("a typed offset reads as hex with 0x or letters, decimal otherwise, and must be inside the file", () => {
  assert.equal(parseOffset("0x1F", 100), 31);
  assert.equal(parseOffset("1f", 100), 31);
  assert.equal(parseOffset("31", 100), 31);
  assert.equal(parseOffset("  0X0a ", 100), 10);
  assert.equal(parseOffset("100", 100), null, "one past the end");
  assert.equal(parseOffset("-1", 100), null);
  assert.equal(parseOffset("", 100), null);
  assert.equal(parseOffset("0xZZ", 100), null);
  assert.equal(parseOffset("1.5", 100), null);
});

test("the selected byte reads as offset, decimal, hex and binary", () => {
  assert.equal(describeByte(bytes, 3), "Offset 0x00000003 (3) · 21 · 0x15 · 0b00010101");
  assert.equal(describeByte(bytes, 99), "");
});

test("a selection copies as spaced hex, in either drag direction", () => {
  assert.equal(hexOfRange(bytes, 1, 3), "07 0E 15");
  assert.equal(hexOfRange(bytes, 3, 1), "07 0E 15");
  assert.equal(hexOfRange(bytes, 39, 39), "11");
});

test("keys move the selection by a byte, a row, a page, or to either end", () => {
  const move = (key: string, at: number) => nextSelection(key, at, 40, { row: 16, pageRows: 2 });
  assert.equal(move("ArrowRight", 5), 6);
  assert.equal(move("ArrowLeft", 0), 0);
  assert.equal(move("ArrowDown", 5), 21);
  assert.equal(move("ArrowDown", 30), 39, "clamped to the last byte");
  assert.equal(move("ArrowUp", 5), 0);
  assert.equal(move("PageDown", 0), 32);
  assert.equal(move("PageUp", 39), 7);
  assert.equal(move("Home", 20), 0);
  assert.equal(move("End", 0), 39);
  assert.equal(move("x", 9), null, "not a key the grid handles");
  const narrow = (key: string, at: number) => nextSelection(key, at, 40, { row: 8, pageRows: 2 });
  assert.equal(narrow("ArrowDown", 5), 13, "a row down is the row actually shown");
  assert.equal(narrow("ArrowUp", 13), 5);
  assert.equal(narrow("PageDown", 0), 16);
});
