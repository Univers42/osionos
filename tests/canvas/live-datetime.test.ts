/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-datetime.test.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/26 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/26 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { formatDateValue } from "../../src/shared/notion-database-sys/src/components/views/timeline/timelineDatePickerTypes.ts";
import { formatViewerOffset } from "../../src/shared/notion-database-sys/src/store/live/temporalZone.ts";
import {
  formatCalendarDate,
  parseCalendarDate,
  serializeCalendarEdit,
} from "../../src/shared/notion-database-sys/src/store/live/calendarDate.ts";
import { mapLiveColumn } from "../../src/shared/notion-database-sys/src/store/live/liveSchemaMapper.ts";
import type { LiveColumnSchema } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";
import { encodeDateValue } from "../../src/shared/notion-database-sys/src/store/live/liveValueCodec.ts";

function column(native: string, normalized: LiveColumnSchema["normalized_type"]): LiveColumnSchema {
  return {
    name: "departure", native_type: native, normalized_type: normalized,
    nullable: true, default: null, enum_values: null, references: null, inferred: false,
  };
}

function label(value: string, schema: LiveColumnSchema) {
  const prop = mapLiveColumn(schema, "trips");
  assert.equal(prop.type, "date");
  return formatDateValue(value, { format: "Year/Month/Day", includeTime: prop.dateIncludeTime });
}

test("timestamp declarations enable time while DATE and SQLite TEXT keep their types", () => {
  for (const schema of [column("timestamp", "datetime"), column("DATETIME", "text"), column("TIMESTAMP", "date")]) {
    assert.equal(mapLiveColumn(schema, "trips").dateIncludeTime, true);
    assert.equal(label("2024-01-01 00:57:55", schema), "2024/01/01 00:57:55");
    assert.equal(label("2024-01-01T00:58:00", schema), "2024/01/01 00:58");
  }
  assert.equal(mapLiveColumn(column("TEXT", "text"), "trips").type, "text");
  const day = column("date", "date");
  assert.ok(!mapLiveColumn(day, "trips").dateIncludeTime);
  assert.equal(label("1900-01-01", day), "1900/01/01");
});

test("zoned timestamps display the viewer's date and clock", () => {
  const local = new Date(Date.UTC(2024, 5, 1, 12));
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = formatCalendarDate(local).replaceAll("-", "/");
  const expected = `${day} ${local.getHours() % 12 || 12}:${pad(local.getMinutes())} ${local.getHours() < 12 ? "AM" : "PM"}`;
  for (const value of ["2024-06-01T12:00:00Z", "2024-06-01T14:00:00+02:00"]) {
    assert.equal(label(value, column("timestamptz", "datetime")), expected);
  }
});

test("minute edits preserve wall time, source offset and fractional precision on the wire", () => {
  for (const source of ["2024-01-01 00:57:55", "2024-01-01T00:57:55.123456+02:00", "2024-01-01T00:57:55Z"]) {
    const date = parseCalendarDate(source);
    assert.ok(date);
    date.setMinutes(date.getMinutes() + 1);
    const edited = serializeCalendarEdit(date, source, true);
    const schema = column(source.includes("T") ? "timestamptz" : "timestamp", "datetime");
    assert.equal(encodeDateValue(edited, schema), source.replace(":57:", ":58:"));
  }
});

test("F2 & F3: typed datetime/datetime_tz use 24h clock with trimmed fractions and viewer offset", () => {
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = (d: Date) => `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;

  // Civil: 24h clock, non-zero fraction kept with trailing zeros trimmed, zero fraction dropped.
  assert.equal(formatDateValue("2024-02-29 13:45:10.123456", { format: "Year/Month/Day", includeTime: true, typed24h: true }), "2024/02/29 13:45:10.123456");
  assert.equal(formatDateValue("2024-02-29 13:45:10.120000", { format: "Year/Month/Day", includeTime: true, typed24h: true }), "2024/02/29 13:45:10.12");
  assert.equal(formatDateValue("2024-02-29 13:45:10.000000", { format: "Year/Month/Day", includeTime: true, typed24h: true }), "2024/02/29 13:45:10");

  // Instant: 24h clock (no AM/PM) + trimmed fraction + viewer offset helper.
  const iso = "2024-02-29T13:45:10.123456Z";
  const local = new Date(iso);
  assert.equal(
    formatDateValue(iso, { format: "Year/Month/Day", includeTime: true, typed24h: true }),
    `${day(local)} ${pad(local.getHours())}:${pad(local.getMinutes())}:${pad(local.getSeconds())}.123456`,
  );
  assert.equal(formatViewerOffset(0, () => 60), "+01:00");
  assert.equal(formatViewerOffset(0, () => -300), "-05:00");
});
