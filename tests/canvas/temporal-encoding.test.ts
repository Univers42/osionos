/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   temporal-encoding.test.ts                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/09 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/09 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { shiftCivil } from "../../src/shared/notion-database-sys/src/store/live/civilCalendar.ts";
import {
  detectColumnEncoding,
  newTemporalValue,
  readTemporalCell,
  writeTemporalCell,
} from "../../src/shared/notion-database-sys/src/store/live/temporalEncoding.ts";
import { parseTemporalText } from "../../src/shared/notion-database-sys/src/store/live/temporalText.ts";

const ROUND_TRIP_STRINGS = [
  "2024", "0001", "9999", "0000", "2024-02", "1999-12", "0099-01",
  "2024-02-29", "2000-02-29", "1900-02-28", "0000-02-29", "0099-12-31", "9999-12-31", "1970-01-01",
  "1969-12-31", "2024-03-31", "2024-03-10", "2024-10-27", "2024-11-03",
  "2024-03-31 02:30:00", "2024-03-10 02:30:00", "2024-10-27 02:30:00", "2024-11-03 01:30:00",
  "2024-01-01 00:00:00", "2024-12-31 23:59:59", "2024-01-01 12:00", "0099-06-15 08:05:09",
  "1970-01-01 00:00:00", "1969-12-31 23:59:59",
  "2024-03-31T02:30:00", "2024-01-01T12:00", "2024-06-01T00:00:00Z",
  "2024-06-01T12:34:56.789Z", "2024-06-01T12:34:56.000Z", "2024-06-01T12:34:56.5",
  "2024-06-01T12:34:56.123456", "2024-06-01T12:34:56.123456789",
  "2024-06-01T12:34:56+02:00", "2024-06-01T12:34:56-05:00", "2024-06-01T12:34:56+0200",
  "2024-06-01T12:34:56+02", "2024-06-01 12:34:56+00", "2024-06-01 12:34:56.120+05:30",
  "2024-06-01 12:34:56-08", "2024-06-01 12:34Z", "2024-06-01T23:59:59.999999-12:00",
  "2024-06-01 00:00:00.0",
  "00:00", "23:59", "12:34:56", "00:00:00", "23:59:59", "12:34:56.789", "02:30:00", "12:00:00+02",
  "12:00:00Z", "08:05:09.000001",
] as const;

test("readTemporalCell and writeTemporalCell preserve numeric encodings", () => {
  const sec = readTemporalCell(1700000000, "datetime");
  assert.ok(sec && sec.encoding === "unix_seconds");
  assert.deepEqual(sec.fields, { year: 2023, month: 11, day: 14, hour: 22, minute: 13, second: 20 });
  const secShifted = shiftCivil(sec.fields, "day", 1);
  assert.ok(secShifted);
  const secOut = writeTemporalCell(sec, secShifted);
  assert.equal(secOut, 1700086400);
  assert.equal(Number.isInteger(secOut), true);

  const fracSec = readTemporalCell(1700000000.5, "datetime");
  assert.ok(fracSec && fracSec.encoding === "unix_seconds");
  assert.deepEqual(fracSec.fields, sec.fields);
  assert.equal(writeTemporalCell(fracSec, secShifted), 1700086400.5);

  const ms = readTemporalCell(1700000000123, "datetime");
  assert.ok(ms && ms.encoding === "unix_millis");
  assert.deepEqual(ms.fields, sec.fields);
  assert.equal(writeTemporalCell(ms, secShifted), 1700086400123);
  assert.equal(readTemporalCell(1700000000000.5, "datetime"), null);

  const jd = readTemporalCell(2460263.5, "datetime");
  assert.ok(jd && jd.encoding === "julian_day");
  assert.deepEqual(jd.fields, { year: 2023, month: 11, day: 15, hour: 0, minute: 0, second: 0 });
  const jdShifted = shiftCivil(jd.fields, "day", 1);
  assert.ok(jdShifted);
  assert.equal(writeTemporalCell(jd, jdShifted), 2460264.5);

  const jdFrac = readTemporalCell(2460263.75, "datetime");
  assert.ok(jdFrac && jdFrac.encoding === "julian_day");
  assert.deepEqual(jdFrac.fields, { year: 2023, month: 11, day: 15, hour: 6, minute: 0, second: 0 });

  const yrNum = readTemporalCell(2024, "year");
  assert.ok(yrNum && yrNum.encoding === "year_integer");
  const yrNumNext = shiftCivil(yrNum.fields, "year", 1);
  assert.ok(yrNumNext);
  assert.equal(writeTemporalCell(yrNum, yrNumNext), 2025);

  const yrStr = readTemporalCell("2024", "year");
  assert.ok(yrStr && yrStr.encoding === "text");
  assert.equal(writeTemporalCell(yrStr, yrNumNext), "2025");

  assert.equal(readTemporalCell(2024.5, "year"), null);
  assert.equal(readTemporalCell(10000, "year"), null);
});

test("readTemporalCell handles SQLite auto boundaries and kind rules", () => {
  assert.equal(readTemporalCell(86400, "date"), null);
  assert.equal(readTemporalCell(5373484.499999, "date")?.encoding, "julian_day");
  assert.equal(readTemporalCell(5373485, "date")?.encoding, "unix_seconds");
  assert.equal(readTemporalCell(99999999999, "date")?.encoding, "unix_seconds");
  assert.equal(readTemporalCell(1e11, "date")?.encoding, "unix_millis");

  const neg = readTemporalCell(-1, "date");
  assert.ok(neg && neg.encoding === "unix_seconds");
  assert.deepEqual(neg.fields, { year: 1969, month: 12, day: 31, hour: 23, minute: 59, second: 59 });

  for (const bad of [Number.NaN, Infinity, true, {}, 1e16]) {
    assert.equal(readTemporalCell(bad, "date"), null);
  }

  assert.equal(readTemporalCell("12:34:56", "time")?.encoding, "text");
  assert.equal(readTemporalCell("2024-01-01", "time"), null);
  assert.equal(readTemporalCell(45296, "time"), null);
  assert.equal(readTemporalCell("12:34:56", "date"), null);
});

test("writeTemporalCell with unchanged fields returns strictly equal value", () => {
  const numericSamples: ReadonlyArray<readonly [number, "datetime" | "year"]> = [
    [1700000000.5, "datetime"],
    [1700000000123, "datetime"],
    [2460263.75, "datetime"],
    [2024, "year"],
  ];
  for (const [val, kind] of numericSamples) {
    const cell = readTemporalCell(val, kind);
    assert.ok(cell);
    assert.strictEqual(writeTemporalCell(cell, cell.fields), val);
  }
  for (const text of ROUND_TRIP_STRINGS) {
    const parsed = parseTemporalText(text);
    assert.ok(parsed);
    const kind = parsed.shape.parts === "time" ? "time" : "datetime";
    const cell = readTemporalCell(text, kind);
    assert.ok(cell);
    assert.strictEqual(writeTemporalCell(cell, cell.fields), text);
  }
});

test("detectColumnEncoding and newTemporalValue handle empty, uniform, and mixed columns", () => {
  assert.deepEqual(detectColumnEncoding([], "date"), { kind: "empty" });
  assert.deepEqual(detectColumnEncoding([null, undefined], "date"), { kind: "empty" });

  const dateCol = detectColumnEncoding(["2024-01-01", null, "2024-02-01"], "date");
  assert.equal(dateCol.kind, "text");
  assert.ok(dateCol.kind === "text" && dateCol.shape?.parts === "date");

  const diffShape = detectColumnEncoding(["2024-01-01", "2024-02-01 10:00:00"], "datetime");
  assert.deepEqual(diffShape, { kind: "text", shape: null });

  assert.deepEqual(detectColumnEncoding(["2024-01-01", 1700000000], "datetime"), { kind: "mixed" });
  assert.deepEqual(detectColumnEncoding(["2024-01-01", "soon"], "date"), { kind: "mixed" });
  assert.deepEqual(detectColumnEncoding([1700000000, 1700000000000], "datetime"), { kind: "mixed" });
  assert.deepEqual(detectColumnEncoding([1700000000, 1700000001], "datetime"), { kind: "unix_seconds" });

  const fields = { year: 2026, month: 3, day: 4, hour: 5, minute: 6, second: 7 };
  assert.equal(newTemporalValue({ kind: "empty" }, "date", fields), "2026-03-04");
  assert.equal(newTemporalValue({ kind: "empty" }, "datetime", fields), "2026-03-04 05:06:07");
  assert.equal(newTemporalValue({ kind: "empty" }, "time", fields), "05:06:07");
  assert.equal(newTemporalValue({ kind: "empty" }, "year", fields), 2026);
  assert.equal(newTemporalValue({ kind: "mixed" }, "date", fields), null);
  assert.equal(newTemporalValue({ kind: "text", shape: null }, "date", fields), null);

  const fracCol = detectColumnEncoding(
    ["2024-06-01T12:34:56.789Z", "2025-01-01T00:00:00.000Z"],
    "datetime",
  );
  assert.equal(newTemporalValue(fracCol, "datetime", fields), "2026-03-04T05:06:07.000Z");

  assert.equal(newTemporalValue({ kind: "unix_seconds" }, "datetime", fields), 1772600767);
  assert.equal(newTemporalValue({ kind: "unix_millis" }, "datetime", fields), 1772600767000);
  assert.equal(newTemporalValue({ kind: "year_integer" }, "year", fields), 2026);
  assert.equal(
    newTemporalValue({ kind: "julian_day" }, "date", {
      year: 2026, month: 3, day: 4, hour: 0, minute: 0, second: 0,
    }),
    2461103.5,
  );
});

test("temporal core modules never touch JS Date", () => {
  const base = "src/shared/notion-database-sys/src/store/live";
  for (const name of ["civilCalendar.ts", "temporalText.ts", "temporalEncoding.ts"]) {
    const source = readFileSync(new URL(`../../${base}/${name}`, import.meta.url), "utf8");
    for (const forbidden of ["new Date", "Date.now", "Date.UTC", "Date.parse"]) {
      assert.equal(source.includes(forbidden), false, `${name} must not contain ${forbidden}`);
    }
  }
});
