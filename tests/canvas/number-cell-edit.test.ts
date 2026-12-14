/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   number-cell-edit.test.ts                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/09 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/09 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { NumberStepInput } from "../../src/shared/notion-database-sys/src/components/views/table/cellRenderers/NumberStepInput.tsx";
import { startHoldRepeat } from "../../src/shared/notion-database-sys/src/components/views/table/cellRenderers/useHoldRepeat.ts";
import { resolveColumnTool, type ColumnTool, type ToolView } from "../../src/shared/notion-database-sys/src/store/live/columnTool.ts";
import type { LiveColumnSchema } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";
import {
  commitNumberText, editableNumberText, isLockedNumber, isNumberTool, numberRefusalText, numberRuleOf,
  stepTypedNumber, usesNumberEditor,
} from "../../src/shared/notion-database-sys/src/store/live/numberCellEdit.ts";
import { formatCellValue } from "../../src/shared/notion-database-sys/src/utils/format.ts";
import { validatePropertyValue } from "../../src/shared/notion-database-sys/src/store/validation.ts";

type Contract = NonNullable<LiveColumnSchema["contract"]>;

function resolve(typeContract: Contract, view: ToolView = { mode: "raw" }) {
  const tool = resolveColumnTool({ typeContract }, view);
  assert.ok(tool);
  return tool;
}

const contract = { family: "integer", affinity: "integer" } as const;
const integer = resolve(contract);
const decimal2 = resolve({ family: "decimal", affinity: "numeric", precision: 10, scale: 2 });
const real = resolve({ family: "float", affinity: "real" });
const shown = resolve({ ...contract, min: "1", max: "10" }, { mode: "raw", asText: true });
const big = "9007199254740993";

test("the number editor follows both the property type and the tool", () => {
  for (const tool of [integer, decimal2, real, resolve({ family: "year" })]) {
    assert.equal(isNumberTool(tool), true);
    assert.equal(usesNumberEditor("number", tool), true);
    assert.equal(usesNumberEditor("text", tool), true);
  }
  assert.equal(usesNumberEditor("number", shown), true);
  for (const tool of [resolve({ family: "text" }), shown, undefined]) {
    assert.equal(isNumberTool(tool), false);
    assert.equal(usesNumberEditor("text", tool), false);
  }
  for (const type of ["title", "relation", "checkbox"]) assert.equal(usesNumberEditor(type, integer), false);
  for (const tool of [undefined, resolve({ family: "boolean" }), resolve({ family: "date" })]) {
    assert.equal(usesNumberEditor("number", tool), false);
  }
});

test("shown as text removes numeric constraints", () => {
  assert.equal(numberRuleOf(integer, true).scale, 0);
  assert.equal(numberRuleOf(decimal2, true).scale, 2);
  assert.equal(numberRuleOf(real, true).scale, null);
  assert.deepEqual(numberRuleOf(shown, false), { scale: null, min: null, max: null, nullable: false });
  const year = resolve({ family: "year", min: "1", max: "9999" });
  assert.deepEqual(numberRuleOf(year, true), { scale: 0, min: "1", max: "9999", nullable: true, allowZero: true });
  assert.deepEqual(commitNumberText("0", 5, year, true), { kind: "write", value: 0 });
});

test("only a deliberate nullable clear writes null", () => {
  assert.deepEqual(commitNumberText("", 5, integer, true), { kind: "write", value: null });
  assert.deepEqual(commitNumberText("", 5, integer, false), { kind: "refused", reason: "required" });
  for (const input of ["-", "1e", "1,5", "12abc", "٣", "0x10"]) {
    assert.deepEqual(commitNumberText(input, 5, integer, true), { kind: "refused", reason: "not_a_number" });
  }
  assert.deepEqual(commitNumberText("1.5", 5, integer, true), { kind: "refused", reason: "too_many_decimals" });
  assert.deepEqual(stepTypedNumber("abc", 1, integer, true), { reason: "not_a_number" });
});

test("integer writes normalize whitespace, exponents and negative zero", () => {
  assert.deepEqual(commitNumberText(" 12 ", 5, integer, true), { kind: "write", value: 12 });
  assert.deepEqual(commitNumberText("1e3", 5, integer, true), { kind: "write", value: 1000 });
  const zero = commitNumberText("-0", 5, integer, true);
  assert.ok(zero.kind === "write" && Object.is(zero.value, 0));
});

test("NUMERIC(10,2) refuses overflow and accepts its exact maximum", () => {
  const commit = (input: string) => commitNumberText(input, "0.00", decimal2, true);
  assert.deepEqual(commit("123456789012.5"), { kind: "refused", reason: "out_of_range" });
  assert.deepEqual(commit("99999999.99"), { kind: "write", value: "99999999.99" });
});

test("equivalent text is unchanged even when existing data breaks the rule", () => {
  for (const input of ["5", " 5 ", "5.0"]) {
    assert.deepEqual(commitNumberText(input, 5, integer, true), { kind: "unchanged" });
  }
  for (const previous of [null, ""]) {
    assert.deepEqual(commitNumberText("", previous, integer, false), { kind: "unchanged" });
  }
  assert.deepEqual(commitNumberText("0.125", 0.125, decimal2, true), { kind: "unchanged" });
  assert.deepEqual(stepTypedNumber("0.125", 1, decimal2, true), { text: "0.135" });
  assert.deepEqual(commitNumberText("0.135", 0.125, decimal2, true),
    { kind: "refused", reason: "too_many_decimals" });
});

test("unsafe loaded integers stay read-only while exact text can step and write", () => {
  assert.equal(editableNumberText("", integer), null);
  assert.equal(editableNumberText("abc", integer), undefined);
  assert.equal(typeof editableNumberText(1e300, real), "string");
  assert.equal(editableNumberText(2 ** 53 + 2, integer), undefined);
  assert.deepEqual(commitNumberText("7", 2 ** 53 + 2, integer, true), { kind: "unchanged" });
  assert.equal(editableNumberText(big, integer), big);
  assert.deepEqual(stepTypedNumber(big, 1, integer, true), { text: "9007199254740994" });
  assert.deepEqual(commitNumberText("9007199254740995", big, integer, true),
    { kind: "write", value: "9007199254740995" });
  assert.deepEqual(commitNumberText(big, 5, integer, true), { kind: "refused", reason: "not_exact" });
});

test("64-bit integers and decimals write exact digit strings when a double would round", () => {
  const bigint = resolve({ family: "integer", min: "-9223372036854775808", max: "9223372036854775807" });
  const decimal20 = resolve({ family: "decimal", precision: 20, scale: 6 });

  assert.deepEqual(commitNumberText("9007199254740995", 5, bigint, true),
    { kind: "write", value: "9007199254740995" });
  assert.deepEqual(commitNumberText("42", 5, bigint, true), { kind: "write", value: 42 });
  assert.deepEqual(commitNumberText("9223372036854775808", 5, bigint, true),
    { kind: "refused", reason: "out_of_range" });
  assert.deepEqual(commitNumberText("-9223372036854775808", 5, bigint, true),
    { kind: "write", value: "-9223372036854775808" });
  assert.deepEqual(commitNumberText("12345678901234.123456", 5, decimal20, true),
    { kind: "write", value: "12345678901234.123456" });
  assert.deepEqual(commitNumberText("9007199254740993", 5, real, true),
    { kind: "refused", reason: "not_exact" });

  const stepped = stepTypedNumber("9007199254740993", 1, bigint, true);
  assert.deepEqual(stepped, { text: "9007199254740994" });
  assert.deepEqual(commitNumberText(stepped.text, "9007199254740993", bigint, true),
    { kind: "write", value: "9007199254740994" });
});

test("text that is not a number can be replaced, and reopening it writes nothing", () => {
  assert.equal(isLockedNumber("n/a", integer), false);
  assert.equal(isLockedNumber(2 ** 53 + 2, integer), true);
  assert.deepEqual(commitNumberText("n/a", "n/a", integer, true), { kind: "unchanged" });
  assert.deepEqual(commitNumberText("n/b", "n/a", integer, true), { kind: "refused", reason: "not_a_number" });
  assert.deepEqual(commitNumberText("12", "n/a", integer, true), { kind: "write", value: "12" });
  assert.deepEqual(commitNumberText("", "n/a", integer, true), { kind: "write", value: null });
});

test("twenty local steps produce one exact commit in the previous encoding", () => {
  let text = editableNumberText(0.1, decimal2);
  assert.ok(typeof text === "string");
  for (let i = 0; i < 20; i++) {
    const next = stepTypedNumber(text, 1, decimal2, true);
    assert.ok("text" in next);
    text = next.text;
  }
  assert.equal(text, "0.30");
  assert.deepEqual(commitNumberText(text, 0.1, decimal2, true), { kind: "write", value: 0.3 });
  assert.deepEqual(commitNumberText(text, "0.10", decimal2, true), { kind: "write", value: "0.30" });
});

test("refusal messages explain the applicable column rule", () => {
  const whole = numberRuleOf(integer, false);
  const decimal = numberRuleOf(decimal2, true);
  assert.equal(numberRefusalText("not_a_number", whole), "Enter a whole number, for example 12.");
  assert.equal(numberRefusalText("not_a_number", decimal), "Enter a number, for example 12.5.");
  assert.equal(numberRefusalText("too_many_decimals", whole), "This column holds whole numbers only.");
  assert.equal(numberRefusalText("too_many_decimals", decimal), "This column keeps at most 2 decimals.");
  assert.equal(numberRefusalText("too_many_decimals", { ...decimal, scale: 1 }), "This column keeps at most 1 decimal.");
  assert.equal(numberRefusalText("out_of_range", { ...whole, min: "1", max: "5" }), "Enter a number between 1 and 5.");
  assert.equal(numberRefusalText("out_of_range", { ...whole, min: "1" }), "Enter a number of at least 1.");
  assert.equal(numberRefusalText("out_of_range", { ...whole, max: "5" }), "Enter a number of at most 5.");
  assert.equal(numberRefusalText("required", whole), "This column cannot be empty.");
  assert.equal(numberRefusalText("not_exact", whole), "This number has more digits than can be saved exactly from here.");
});

test("validation preserves inexact text only for contract numbers", () => {
  const plain = { id: "n", name: "Count", type: "number" } as const;
  const live = { ...plain, typeContract: contract };
  assert.deepEqual(validatePropertyValue(big, live), { ok: true, value: big });
  assert.deepEqual(validatePropertyValue("12", live), { ok: true, value: 12 });
  assert.deepEqual(validatePropertyValue(big, plain), { ok: true, value: Number(big) });
});

function markup(value: number | string, tool: ColumnTool) {
  return renderToStaticMarkup(React.createElement(NumberStepInput, {
    value, tool, nullable: true, label: "Count", tableRef: React.createRef<HTMLDivElement>(),
    onChange: () => assert.fail("unexpected write"), onStop: () => assert.fail("unexpected stop"),
  }));
}

test("only editable numeric tools show step buttons", () => {
  const html = markup(5, integer);
  assert.equal(html.match(/<input/g)?.length, 1);
  assert.match(html, /role="spinbutton"/);
  assert.match(html, /value="5"/);
  assert.equal(html.match(/<button/g)?.length, 2);
  assert.match(html, /aria-label="Increase"/);
  assert.match(html, /aria-label="Decrease"/);
  const unsafe = markup(2 ** 53 + 2, integer);
  assert.match(unsafe, /<input[^>]*readonly/i);
  assert.doesNotMatch(unsafe, /<button/);
  const words = markup("n/a", integer);
  assert.match(words, /value="n\/a"/);
  assert.doesNotMatch(words, /readonly/i);
  const plain = markup(5, shown);
  assert.match(plain, /<input[^>]*type="text"/);
  assert.doesNotMatch(plain, /<button/);
});

const hinted = resolve({ family: "text", affinity: "text" }, { mode: "smart", hint: "integer" });

test("a guessed number editor writes new text verbatim", () => {
  assert.equal(usesNumberEditor("text", hinted), true);
  for (const input of ["13", " 13 ", "1e3", "1.5", "n/a", "", "12.00", "007", "+7", "abc", "  "]) {
    assert.deepEqual(commitNumberText(input, "5", hinted, true), { kind: "write", value: input });
  }
  assert.deepEqual(commitNumberText("  ", "", hinted, true), { kind: "write", value: "  " });
  assert.deepEqual(commitNumberText("", "12", hinted, false), { kind: "write", value: "" });
  assert.deepEqual(commitNumberText("5", null, hinted, true), { kind: "write", value: "5" });
});

test("reopening guessed text or matching its canonical form never writes", () => {
  for (const [input, previous] of [
    ["12", "12"], [" 12 ", " 12 "], ["", null], [" 12 ", "12"], ["n/a", "n/a"], ["12", 12],
  ] as const) {
    assert.deepEqual(commitNumberText(input, previous, hinted, true), { kind: "unchanged" });
  }
  const decimal = resolve({ family: "text", affinity: "text" }, { mode: "smart", hint: "decimal" });
  assert.deepEqual(commitNumberText("12.5", "12.50", decimal, true), { kind: "unchanged" });
  assert.deepEqual(commitNumberText("12.6", "12.50", decimal, true), { kind: "write", value: "12.6" });
});

test("stepping hinted text writes the spelling supplied by the stepper", () => {
  const next = stepTypedNumber("007", 1, hinted, true);
  assert.ok("text" in next);
  assert.deepEqual(commitNumberText(next.text, "007", hinted, true), { kind: "write", value: "8" });
});

test("F1: year column enforces MySQL/MariaDB 1901–2155 + 0000 range, formats without commas", () => {
  for (const mysqlYear of [resolve({ family: "year" }), resolve({ family: "year", min: "1901", max: "2155" })]) {
    assert.deepEqual(commitNumberText("2024", 2023, mysqlYear, true), { kind: "write", value: 2024 });
    for (const input of ["0", "00", "0000"]) {
      assert.deepEqual(commitNumberText(input, 2023, mysqlYear, true), { kind: "write", value: 0 });
    }
    assert.deepEqual(commitNumberText("1901", 2023, mysqlYear, true), { kind: "write", value: 1901 });
    assert.deepEqual(commitNumberText("2155", 2023, mysqlYear, true), { kind: "write", value: 2155 });
    assert.deepEqual(commitNumberText("1900", 2023, mysqlYear, true), { kind: "refused", reason: "out_of_range" });
    assert.deepEqual(commitNumberText("2156", 2023, mysqlYear, true), { kind: "refused", reason: "out_of_range" });
    assert.deepEqual(commitNumberText("2024.5", 2023, mysqlYear, true), { kind: "refused", reason: "too_many_decimals" });

    assert.deepEqual(commitNumberText("1850", 2023, mysqlYear, true), { kind: "refused", reason: "out_of_range" });
    assert.equal(numberRefusalText("out_of_range", numberRuleOf(mysqlYear, true)),
      "Enter 0000 or a year between 1901 and 2155.");
    assert.equal(editableNumberText(0, mysqlYear), "0000");
    assert.deepEqual(stepTypedNumber("0000", 1, mysqlYear, true), { text: "1901" });
    assert.deepEqual(stepTypedNumber("0000", -1, mysqlYear, true), { text: "1901" });
    assert.deepEqual(stepTypedNumber("1901", -1, mysqlYear, true), { reason: "out_of_range" });
  }

  const sqliteYear = resolve({ family: "year", affinity: "integer" });
  // SQLite advisory year keeps today's unbounded integer behaviour.
  assert.deepEqual(commitNumberText("1800", 2023, sqliteYear, true), { kind: "write", value: 1800 });

  // Hinted year on a text contract keeps text/unbounded integer behaviour.
  const hintedYear = resolve({ family: "text" }, { mode: "smart", hint: "year" });
  assert.deepEqual(commitNumberText("1850", "2024", hintedYear, true), { kind: "write", value: "1850" });
  assert.deepEqual(stepTypedNumber("1850", 1, hintedYear, true), { text: "1851" });
  assert.equal(editableNumberText("0", hintedYear), "0");

  const yrProp = { id: "yr", name: "Year", type: "number" as const, typeContract: { family: "year" as const } };
  assert.equal(formatCellValue(2024, yrProp, true), "2024");
  assert.equal(formatCellValue(0, yrProp, true), "0000");
});

test("either arrow starts empty declared and Smart years at the current year", () => {
  const view = { mode: "smart", hint: "year" } as const;
  const years = [resolve({ family: "year" }), resolve({ family: "text" }, view), resolve(contract, view)];
  for (const year of years) {
    assert.deepEqual(stepTypedNumber("", 1, year, true, 2037), { text: "2037" });
    assert.deepEqual(stepTypedNumber("", -1, year, true, 2037), { text: "2037" });
  }
});

test("empty numbers start at the allowed value nearest zero and refuse a step past the bound", () => {
  const unsigned = resolveColumnTool({
    nativeType: "INT UNSIGNED", typeContract: { family: "integer", min: "5" },
  }, { mode: "raw" });
  assert.ok(unsigned);
  for (const direction of [1, -1] as const) {
    assert.deepEqual(stepTypedNumber("", direction, integer, false), { text: "0" });
    assert.deepEqual(stepTypedNumber("", direction, unsigned, true), { text: "5" });
    assert.deepEqual(stepTypedNumber("", direction, resolve({ ...contract, max: "-2" }), true), { text: "-2" });
  }
  assert.deepEqual(stepTypedNumber("5", -1, unsigned, true), { reason: "out_of_range" });
});

test("holding steps immediately, waits 400 ms, then repeats every 60 ms until refusal", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let calls = 0;
  startHoldRepeat(() => ++calls < 4);
  assert.equal(calls, 1);
  for (const [elapsed, expected] of [[399, 1], [1, 2], [59, 2], [1, 3], [60, 4], [600, 4]] as const) {
    t.mock.timers.tick(elapsed);
    assert.equal(calls, expected);
  }
});

test("release cancels both the initial delay and active repeats", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  for (const delay of [100, 400]) {
    const step = t.mock.fn(() => true);
    const release = startHoldRepeat(step);
    t.mock.timers.tick(delay);
    release();
    t.mock.timers.tick(600);
    assert.equal(step.mock.callCount(), delay === 100 ? 1 : 2);
  }
});
