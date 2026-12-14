/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   number-text.test.ts                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/13 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/13 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import {
  cellNumberText,
  compareNumberText,
  isCanonicalNumberText,
  numberTextToCell,
  parseNumberText,
  stepNumberText,
} from "../../src/shared/notion-database-sys/src/store/live/numberText.ts";
import type {
  NumberParse,
  NumberRule,
} from "../../src/shared/notion-database-sys/src/store/live/numberText.ts";

const FREE: NumberRule = { scale: null, min: null, max: null, nullable: true };
const rule = (overrides: Partial<NumberRule>): NumberRule => ({ ...FREE, ...overrides });

type Refusal = Extract<NumberParse, { ok: false }>["reason"];

function expectOk(input: string, text: string | null, r: NumberRule = FREE): void {
  assert.deepEqual(parseNumberText(input, r), { ok: true, text });
}
function expectErr(input: string, reason: Refusal, r: NumberRule = FREE): void {
  assert.deepEqual(parseNumberText(input, r), { ok: false, reason });
}
function stepped(text: string | null, direction: 1 | -1, r: NumberRule, times = 1): string {
  let current = stepNumberText(text, direction, r);
  for (let i = 1; i < times; i += 1) current = stepNumberText(current, direction, r);
  return current;
}

test("parse: empty is an empty cell, never 0; required refuses it", () => {
  expectOk("", null);
  expectOk("   ", null);
  expectErr("", "required", rule({ nullable: false }));
});

test("parse: trims, drops +, leading zeros and a -0 sign", () => {
  expectOk(" 12 ", "12");
  expectOk("+5", "5");
  expectOk("007", "7");
  expectOk("-0", "0");
  expectOk("-0.0", "0");
  expectOk(".5", "0.5");
  expectOk("5.", "5");
  expectOk("1.50", "1.5");
});

test("parse: expands the exponent exactly by moving the point", () => {
  expectOk("1e3", "1000");
  expectOk("1.5e3", "1500");
  expectOk("1e-3", "0.001");
  expectOk("-2.50E1", "-25");
});

test("parse: anything outside the grammar is not_a_number", () => {
  for (const bad of [
    "1e401", "1,5", "12abc", "٣", "１２", "0x10", "1 000", "--1",
    "1.2.3", "e5", ".", "+", "Infinity", "NaN",
  ]) {
    expectErr(bad, "not_a_number");
  }
});

test("parse: fixed scale pads, drops only zero extras, never rounds", () => {
  const two = rule({ scale: 2 });
  expectOk("1.5", "1.50", two);
  expectOk("1", "1.00", two);
  expectOk("1.500", "1.50", two);
  expectOk("-0.00", "0.00", two);
  expectErr("1.505", "too_many_decimals", two);
  expectErr("1e-3", "too_many_decimals", two);
  const zero = rule({ scale: 0 });
  expectOk("12.0", "12", zero);
  expectErr("12.5", "too_many_decimals", zero);
});

test("parse: exact range on 64-bit and fixed-scale bounds", () => {
  const wide = rule({ scale: 0, min: "-9223372036854775808", max: "9223372036854775807" });
  expectOk("9223372036854775807", "9223372036854775807", wide);
  expectErr("9223372036854775808", "out_of_range", wide);
  expectErr("-9223372036854775809", "out_of_range", wide);
  const percent = rule({ scale: 2, min: "0", max: "100" });
  expectOk("100", "100.00", percent);
  expectErr("100.01", "out_of_range", percent);
  expectErr("-0.01", "out_of_range", percent);
});

test("step: exact decimal arithmetic, no float drift", () => {
  const two = rule({ scale: 2 });
  assert.equal(stepped("0.10", 1, two, 20), "0.30");
  assert.equal(stepped("9.99", 1, two), "10.00");
  assert.equal(stepped("0.00", -1, two), "-0.01");
  assert.equal(stepped("-0.01", 1, two), "0.00");
  assert.equal(stepped(null, 1, two), "0.01");
  assert.equal(stepped("9007199254740991", 1, rule({ scale: 0 })), "9007199254740992");
});

test("step: scale null keeps the fraction digits it had", () => {
  assert.equal(stepped("1.5", 1, FREE), "2.5");
  assert.equal(stepped("-0.5", 1, FREE), "0.5");
  assert.equal(stepped(null, 1, FREE), "1");
  assert.equal(stepped(null, -1, FREE), "-1");
});

test("step: stops at the bound inside the range, clamps an empty start", () => {
  const bounded = rule({ scale: 0, min: "0", max: "3" });
  assert.equal(stepped("3", 1, bounded), "3");
  assert.equal(stepped("0", -1, bounded), "0");
  assert.equal(stepped(null, 1, rule({ scale: 0, min: "5" })), "5");
});

test("step: outside the range moves one step toward it, never rewrites away", () => {
  const capped = rule({ scale: 0, max: "10" });
  assert.equal(stepped("15", -1, capped), "14");
  assert.equal(stepped("15", 1, capped), "15");
  const floored = rule({ scale: 0, min: "0" });
  assert.equal(stepped("-5", 1, floored), "-4");
  assert.equal(stepped("-5", -1, floored), "-5");
});

test("compare: exact ordering across scales and huge integers", () => {
  assert.equal(compareNumberText("10", "9"), 1);
  assert.equal(compareNumberText("-10", "-9"), -1);
  assert.equal(compareNumberText("1.50", "1.5"), 0);
  assert.equal(compareNumberText("123456789012345678901", "123456789012345678900"), 1);
  assert.equal(compareNumberText("0.001", "0.0009"), 1);
  assert.equal(compareNumberText("-1", "1"), -1);
});

test("cell → text: a number is read exactly, or not at all", () => {
  assert.equal(cellNumberText(12, false), "12");
  assert.equal(cellNumberText(0.1, false), "0.1");
  assert.equal(cellNumberText(1e-7, false), "0.0000001");
  assert.equal(cellNumberText(-0, false), "0");
  assert.equal(cellNumberText(2 ** 53 - 1, false), "9007199254740991");
  assert.equal(cellNumberText(NaN, true), undefined);
  assert.equal(cellNumberText(Infinity, true), undefined);
  assert.equal(cellNumberText(true, false), undefined);
  assert.equal(cellNumberText({}, false), undefined);
});

test("cell → text: a whole number past 2^53 is read-only unless the column stores floats", () => {
  assert.equal(cellNumberText(2 ** 53, false), undefined);
  assert.equal(cellNumberText(9e18, false), undefined);
  assert.equal(cellNumberText(1e21, false), undefined);
  assert.equal(cellNumberText(2 ** 53, true), "9007199254740992");
  assert.equal(cellNumberText(1e21, true), "1000000000000000000000");
});

test("cell → text: text cells are exact at any length, empty text is not an empty cell", () => {
  assert.equal(cellNumberText("12", false), "12");
  assert.equal(cellNumberText(" 1.50 ", false), "1.5");
  assert.equal(cellNumberText("9007199254740993", false), "9007199254740993");
  assert.equal(cellNumberText("abc", false), undefined);
  assert.equal(cellNumberText("", false), undefined);
  assert.equal(cellNumberText(null, false), null);
  assert.equal(cellNumberText(undefined, false), null);
});

test("text → cell: keeps the cell's encoding, refuses what a number cannot hold", () => {
  assert.equal(numberTextToCell("0.30", 0.1), 0.3);
  assert.equal(typeof numberTextToCell("0.30", 0.1), "number");
  assert.equal(numberTextToCell("0.30", "0.10"), "0.30");
  assert.equal(typeof numberTextToCell("0.30", "0.10"), "string");
  assert.equal(numberTextToCell("12", null), 12);
  assert.equal(numberTextToCell("9007199254740993", 5), undefined);
  assert.equal(numberTextToCell("9007199254740993", "5"), "9007199254740993");
  assert.equal(numberTextToCell("0.1234567890123456789", 1), undefined);
  assert.equal(numberTextToCell("1000000000000000000000", 1), 1e21);
  assert.equal(numberTextToCell("9007199254740995", 5, true), "9007199254740995");
  assert.equal(numberTextToCell("-9223372036854775808", 5, true), "-9223372036854775808");
  assert.equal(numberTextToCell("42", 5, true), 42);
});

test("isCanonicalNumberText: true only for canonical decimal strings", () => {
  for (const ok of ["7", "-2.5", "12345678901234.123456"]) {
    assert.equal(isCanonicalNumberText(ok), true);
  }
  for (const bad of ["007", "1e3", "1.50", "", 7]) {
    assert.equal(isCanonicalNumberText(bad), false);
  }
});
