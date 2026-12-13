/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   temporal-text.test.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/09 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/09 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import {
  shiftCivil,
  type CivilUnit,
} from "../../src/shared/notion-database-sys/src/store/live/civilCalendar.ts";
import {
  blankShape,
  formatTemporalText,
  parseTemporalText,
  shapeKey,
} from "../../src/shared/notion-database-sys/src/store/live/temporalText.ts";

const ROUND_TRIP_CASES = [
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

const REFUSED_CASES = [
  "", " 2024-01-01", "2024-01-01 ", "2024-1-1", "24-01-01", "2024-13-01", "2024-00-10",
  "2024-02-30", "1900-02-29", "2023-02-29", "2024-04-31", "2024-01-01T24:00:00",
  "2024-01-01 12:60:00", "2024-01-01 12:00:60", "2024-01-01T12", "2024-01-01 12:00:00.",
  "2024-01-01 12:00:00.1234567890", "2024-01-01 12:00.5", "2024-01-01 12:00:00 +02:00",
  "2024-01-01 12:00:00z", "2024-01-01 12:00:00+2", "2024-01-01 12:00:00+24:00",
  "2024-01-01 12:00:00+02:60", "2024/01/01", "01/02/2024", "20240101", "2024-W01",
  "+2024-01-01", "-2024-01-01", "12345", "202", "٢٠٢٤-٠١-٠١", "2024-01-01x12:00:00",
  "12:34:56,789", "now", "2024-01-01  12:00:00",
] as const;

const SHIFT_CASES: ReadonlyArray<readonly [string, CivilUnit, number, string | null]> = [
  ["2024-03-30 02:30:00", "day", 1, "2024-03-31 02:30:00"],
  ["2024-03-30T12:00:00", "hour", 24, "2024-03-31T12:00:00"],
  ["2024-01-31", "month", 1, "2024-02-29"],
  ["2023-01-31", "month", 1, "2023-02-28"],
  ["2024-11-30", "month", 3, "2025-02-28"],
  ["2024-01-15", "month", -1, "2023-12-15"],
  ["2024-02-29", "year", 1, "2025-02-28"],
  ["2024-02-29", "year", 4, "2028-02-29"],
  ["2024-12-31", "day", 1, "2025-01-01"],
  ["2024-03-01", "day", -1, "2024-02-29"],
  ["0099-12-31", "day", 1, "0100-01-01"],
  ["0100-01-01", "day", -1, "0099-12-31"],
  ["9999-12-31", "day", 1, null],
  ["0000-01-01", "day", -1, null],
  ["2024-06-01T23:59:59.999999-12:00", "second", 1, "2024-06-02T00:00:00.999999-12:00"],
  ["2024-06-01 12:34Z", "minute", 30, "2024-06-01 13:04Z"],
  ["23:59:59", "second", 1, "00:00:00"],
  ["2024", "year", 1, "2025"],
  ["2024-02", "month", 11, "2025-01"],
];

function withTz(tz: string, fn: () => void): void {
  const prev = process.env.TZ;
  process.env.TZ = tz;
  try {
    fn();
  } finally {
    if (prev === undefined) delete process.env.TZ;
    else process.env.TZ = prev;
  }
}

test("parseTemporalText and formatTemporalText round-trip byte for byte across timezones", () => {
  assert.equal(ROUND_TRIP_CASES.length, 57);
  for (const tz of ["Europe/Paris", "America/New_York"]) {
    withTz(tz, () => {
      for (const text of ROUND_TRIP_CASES) {
        const parsed = parseTemporalText(text);
        assert.ok(parsed, `expected ${text} to parse in ${tz}`);
        assert.equal(formatTemporalText(parsed.fields, parsed.shape), text);
      }
    });
  }
});

test("parseTemporalText refuses malformed or non-ISO inputs", () => {
  for (const text of REFUSED_CASES) {
    assert.equal(parseTemporalText(text), null, `expected ${JSON.stringify(text)} to be refused`);
  }
});

test("shiftCivil preserves shape across DST transitions and bounds across timezones", () => {
  for (const tz of ["Europe/Paris", "America/New_York"]) {
    withTz(tz, () => {
      for (const [text, unit, amount, expected] of SHIFT_CASES) {
        const parsed = parseTemporalText(text);
        assert.ok(parsed);
        const shifted = shiftCivil(parsed.fields, unit, amount);
        if (expected === null) {
          assert.equal(shifted, null);
        } else {
          assert.ok(shifted);
          assert.equal(formatTemporalText(shifted, parsed.shape), expected);
        }
      }
    });
  }
});

test("shapeKey and blankShape distinguish format details", () => {
  const a = parseTemporalText("2024-06-01T12:34:56.789Z");
  const b = parseTemporalText("2025-01-01T00:00:00.000Z");
  const c = parseTemporalText("2024-06-01T12:34:56.78Z");
  const d = parseTemporalText("2024-06-01T12:34:56.789+00:00");
  const e = parseTemporalText("2024-06-01 12:34:56.789Z");
  const f = parseTemporalText("12:00");
  const g = parseTemporalText("12:00:00");
  assert.ok(a && b && c && d && e && f && g);

  assert.equal(shapeKey(a.shape), shapeKey(b.shape));
  assert.notEqual(shapeKey(a.shape), shapeKey(c.shape));
  assert.notEqual(shapeKey(a.shape), shapeKey(d.shape));
  assert.notEqual(shapeKey(a.shape), shapeKey(e.shape));
  assert.notEqual(shapeKey(f.shape), shapeKey(g.shape));

  assert.equal(
    formatTemporalText(
      { year: 2026, month: 3, day: 4, hour: 5, minute: 6, second: 7 },
      blankShape(a.shape),
    ),
    "2026-03-04T05:06:07.000Z",
  );
});
