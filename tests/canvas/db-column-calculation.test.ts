// Footer calculations: what each per-column summary returns over the rows'
// semantic values, which calculations each column type offers, and that a
// stale stored choice is dropped when the column changes type.

import assert from "node:assert/strict";
import test from "node:test";

import {
  activeCalculation, calculateColumn, calculationsFor,
} from "../../src/shared/notion-database-sys/src/components/views/table/columnCalculation.ts";
import type { SchemaProperty } from "../../src/shared/notion-database-sys/src/types/database.ts";

const prop = (type: string) => ({ id: "p", name: "p", type }) as SchemaProperty;
const n = (x: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(x);
const pct = (x: number) => new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 }).format(x);

test("counts treat empty strings, nulls and empty lists as empty", () => {
  const values = ["a", "", null, undefined, [], ["x", "y"], ["x"], "a"];
  assert.equal(calculateColumn("count_all", values), n(8));
  assert.equal(calculateColumn("count_empty", values), n(4));
  assert.equal(calculateColumn("count_not_empty", values), n(4));
  assert.equal(calculateColumn("count_values", values), n(5), "each multi-select tag counts");
  assert.equal(calculateColumn("count_unique", values), n(3), "a, x, y");
  assert.equal(calculateColumn("percent_empty", values), pct(0.5));
  assert.equal(calculateColumn("percent_not_empty", []), pct(0), "no rows is 0 %, not NaN");
});

test("numeric calculations count canonical number strings and skip non-numbers", () => {
  const values = [3, null, 1, "7", 10, Number.NaN, 2, "abc"];
  assert.equal(calculateColumn("sum", values), n(23));
  assert.equal(calculateColumn("average", values), n(4.6));
  assert.equal(calculateColumn("median", values), n(3));
  assert.equal(calculateColumn("min", values), n(1));
  assert.equal(calculateColumn("max", values), n(10));
  assert.equal(calculateColumn("range", values), n(9));
  assert.equal(calculateColumn("sum", [null]), n(0));
  assert.equal(calculateColumn("average", [null, ""]), "—");
});

test("dates: earliest, latest and the span in days", () => {
  const values = [new Date(2026, 9, 20), null, new Date(2026, 9, 1), new Date("bad")];
  const fmt = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
  assert.equal(calculateColumn("earliest", values), fmt.format(new Date(2026, 9, 1)));
  assert.equal(calculateColumn("latest", values), fmt.format(new Date(2026, 9, 20)));
  assert.equal(calculateColumn("date_range", values), `${n(19)} days`);
  assert.equal(calculateColumn("date_range", [new Date(2026, 0, 1), new Date(2026, 0, 2)]), `${n(1)} day`);
  assert.equal(calculateColumn("latest", [null]), "—");
});

test("checkbox calculations count checked rows", () => {
  const values = [true, false, true, false, false];
  assert.equal(calculateColumn("checked", values), n(2));
  assert.equal(calculateColumn("unchecked", values), n(3));
  assert.equal(calculateColumn("percent_checked", values), pct(0.4));
  assert.equal(calculateColumn("percent_unchecked", values), pct(0.6));
  assert.equal(calculateColumn("count_all", values), n(5));
});

test("each type offers its calculations; a stale choice is dropped", () => {
  assert.ok(calculationsFor(prop("number")).includes("median"));
  assert.ok(calculationsFor(prop("formula")).includes("sum"));
  assert.ok(calculationsFor(prop("created_time")).includes("earliest"));
  assert.ok(!calculationsFor(prop("text")).includes("sum"));
  assert.ok(!calculationsFor(prop("checkbox")).includes("count_empty"), "a checkbox is never empty");
  assert.equal(activeCalculation(prop("number"), "sum"), "sum");
  assert.equal(activeCalculation(prop("text"), "sum"), null);
  assert.equal(activeCalculation(prop("text"), undefined), null);
});

test("a large column stays well under a frame", () => {
  const values = Array.from({ length: 100_000 }, (_, i) => (i % 7 ? i : null));
  const t0 = performance.now();
  for (const fn of ["sum", "median", "count_unique", "percent_empty"] as const) calculateColumn(fn, values);
  assert.ok(performance.now() - t0 < 200, "4 calculations over 100k rows");
});

test("a large mixed column stays well under a frame", () => {
  const values = Array.from({ length: 100_000 }, (_, i) => (i % 1000 === 0 ? String(i) : i % 7 ? i : null));
  const t0 = performance.now();
  for (const fn of ["sum", "median", "count_unique", "percent_empty"] as const) calculateColumn(fn, values);
  assert.ok(performance.now() - t0 < 200, "4 calculations over 100k mixed rows");
});

test("numeric calculations include number strings and show exact min/max endpoints", () => {
  const values = [1, "2.5", "9007199254740993"];
  assert.equal(calculateColumn("count_values", values), n(3));
  assert.equal(calculateColumn("min", values), n(1));
  assert.equal(calculateColumn("max", values), "9007199254740993");
});
