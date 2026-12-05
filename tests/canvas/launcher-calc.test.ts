/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-calc.test.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


import assert from "node:assert/strict";
import { test } from "node:test";

import { calculate, MAX_CALC_DEPTH, MAX_CALC_LENGTH } from "../../src/widgets/top-bar/model/launcher/calc.ts";

// The edge-case table (ruling LC19): input → the text the row shows, or null for no row.
const TABLE: ReadonlyArray<readonly [string, string | null]> = [
  ["1+2", "3"],
  ["2 * 3 + 4", "10"],
  ["2 + 3 * 4", "14"],
  ["(2 + 3) * 4", "20"],
  ["0.1+0.2", "0.3"],
  [".5 * 4", "2"],
  ["3.", null],
  ["2^-1", "0.5"],
  ["2^3^2", "512"],
  ["-2^2", "-4"],
  ["--1", "1"],
  ["-(-1)", "1"],
  ["7 % 3", "1"],
  ["-7 % 3", "-1"],
  ["5.5 % 2", "1.5"],
  ["6 × 7", "42"],
  ["8 ÷ 2", "4"],
  ["10 − 4", "6"],
  ["1/3", "0.333333333333"],
  ["2/3", "0.666666666667"],
  ["1/0", null],
  ["0/0", null],
  ["9^9^9", null],
  ["10^400", null],
  ["2026-12-05", "2009"],
  ["(".repeat(10_000), null],
  ["(".repeat(MAX_CALC_DEPTH) + "1" + ")".repeat(MAX_CALC_DEPTH), "1"],
  ["(".repeat(MAX_CALC_DEPTH + 1) + "1" + ")".repeat(MAX_CALC_DEPTH + 1), null],
  ["-".repeat(MAX_CALC_DEPTH + 1) + "1", null],
  [`1+${"1+".repeat(62)}1`, "64"],
  [`1+${"1+".repeat(64)}1`, null],
  ["1e3", null],
  ["2 2", null],
  ["(1+2", null],
  ["1+2)", null],
  ["", null],
  ["42", null],
  ["-5", "-5"],
  ["(7)", "7"],
  ["notes", null],
  ["1 + x", null],
  ["1_000 + 1", null],
  ["0.1 * 3", "0.3"],
  ["-0 * 1", "0"],
  ["123456789 * 123456789", "1.52415787502e+16"],
];

test("the calculator edge-case table (LC19)", () => {
  for (const [input, expected] of TABLE) {
    assert.equal(calculate(input)?.text ?? null, expected, `calculate(${JSON.stringify(input.slice(0, 40))})`);
  }
});

test("input over the length cap is refused before parsing", () => {
  const long = `1${"+1".repeat(MAX_CALC_LENGTH)}`;
  assert.ok(long.length > MAX_CALC_LENGTH);
  assert.equal(calculate(long), null);
});

test("the value is kept for copying and agrees with the shown text", () => {
  const result = calculate("1/4 + 2");
  assert.deepEqual(result, { value: 2.25, text: "2.25" });
});
