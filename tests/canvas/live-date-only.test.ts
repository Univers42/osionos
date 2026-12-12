/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-date-only.test.ts                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/12 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { formatDateValue } from "../../src/shared/notion-database-sys/src/components/views/timeline/timelineDatePickerTypes.ts";
import {
  formatCalendarDate,
  formatClock,
  isTimestampColumn,
  parseCalendarDate,
  serializeCalendarEdit,
} from "../../src/shared/notion-database-sys/src/store/live/calendarDate.ts";
import { mapLiveColumn } from "../../src/shared/notion-database-sys/src/store/live/liveSchemaMapper.ts";
import type { LiveColumnSchema } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";
import { encodeDateValue } from "../../src/shared/notion-database-sys/src/store/live/liveValueCodec.ts";

function column(native: string, normalized: LiveColumnSchema["normalized_type"]): LiveColumnSchema {
  return {
    name: "d",
    native_type: native,
    normalized_type: normalized,
    nullable: true,
    default: null,
    enum_values: null,
    references: null,
    inferred: false,
  };
}

function render(value: string, schema: LiveColumnSchema): string | null {
  const prop = mapLiveColumn(schema, "trips");
  assert.equal(prop.type, "date");
  return formatDateValue(value, { includeTime: prop.dateIncludeTime });
}

test("SQLite DATE columns never grow a time of day or shift day across timezones", () => {
  for (const native of ["DATE", "date", "Date"]) {
    const schema = column(native, "datetime");
    const prop = mapLiveColumn(schema, "trips");
    assert.equal(prop.type, "date");

    for (const [iso, expected] of [
      ["1900-01-01", "Jan 1, 1900"],
      ["0001-01-01", "Jan 1, 1"],
      ["9999-12-31", "Dec 31, 9999"],
    ] as const) {
      const label = render(iso, schema);
      assert.equal(label, expected);
      assert.ok(!label.includes(":"));
      assert.equal(formatClock(iso), "");
      const parsed = parseCalendarDate(iso);
      assert.ok(parsed);
      assert.equal(formatCalendarDate(parsed), iso);
    }
  }
});

test("SQLite DATETIME shows no time for date-only cells and keeps time for timestamps", () => {
  const schema = column("DATETIME", "datetime");
  assert.equal(isTimestampColumn(schema), true);
  assert.equal(mapLiveColumn(schema, "trips").dateIncludeTime, true);

  const dateOnly = render("2024-05-06", schema);
  assert.equal(dateOnly, "May 6, 2024");
  assert.ok(!dateOnly.includes(":"));
  assert.equal(formatClock("2024-05-06"), "");

  assert.equal(render("2024-05-06 07:08:09", schema), "May 6, 2024 07:08:09");
  assert.equal(formatDateValue("2024-05-06", { includeTime: true }), "May 6, 2024");
});

test("PostgreSQL date, timestamp, and timestamptz preserve 0.6.4 formatting", () => {
  const pgDate = column("date", "date");
  assert.ok(!mapLiveColumn(pgDate, "trips").dateIncludeTime);
  assert.equal(render("1900-01-01", pgDate), "Jan 1, 1900");

  const pgTs = column("timestamp", "datetime");
  assert.equal(mapLiveColumn(pgTs, "trips").dateIncludeTime, true);
  assert.equal(render("2000-02-29 23:59:59", pgTs), "Feb 29, 2000 23:59:59");
  assert.equal(render("2000-02-29 23:59:59.123", pgTs), "Feb 29, 2000 23:59:59");

  const pgTsz = column("timestamptz", "datetime");
  assert.equal(mapLiveColumn(pgTsz, "trips").dateIncludeTime, true);
  const pad = (n: number) => String(n).padStart(2, "0");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  for (const iso of ["2000-02-29T23:59:59Z", "2000-02-29T23:59:59+02:00"]) {
    const d = new Date(iso);
    const sec = d.getSeconds();
    const clock = `${d.getHours() % 12 || 12}:${pad(d.getMinutes())}${sec ? `:${pad(sec)}` : ""} ${d.getHours() < 12 ? "AM" : "PM"}`;
    const expected = `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} ${clock}`;
    assert.equal(render(iso, pgTsz), expected);
  }
});

test("editing a date-only cell writes YYYY-MM-DD without inventing midnight", () => {
  const sqliteDate = column("DATE", "datetime");
  const d1 = parseCalendarDate("1900-01-01");
  assert.ok(d1);
  d1.setDate(d1.getDate() + 1);
  const editedSqliteDate = serializeCalendarEdit(d1, "1900-01-01", !!mapLiveColumn(sqliteDate, "trips").dateIncludeTime);
  assert.equal(editedSqliteDate, "1900-01-02");
  assert.equal(encodeDateValue(editedSqliteDate, sqliteDate), "1900-01-02");

  const sqliteDatetime = column("DATETIME", "datetime");
  const d2 = parseCalendarDate("2024-05-06");
  assert.ok(d2);
  d2.setDate(d2.getDate() + 1);
  const editedMixed = serializeCalendarEdit(d2, "2024-05-06", !!mapLiveColumn(sqliteDatetime, "trips").dateIncludeTime);
  assert.equal(editedMixed, "2024-05-07");

  const pgDate = column("date", "date");
  const editedPgDate = serializeCalendarEdit(d1, "1900-01-01", !!mapLiveColumn(pgDate, "trips").dateIncludeTime);
  assert.equal(editedPgDate, "1900-01-02");
  assert.equal(encodeDateValue(editedPgDate, pgDate), "1900-01-02");
});
