/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   sqlite-temporal.test.ts                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 01:45:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 01:45:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import type { SchemaProperty } from "../../src/shared/notion-database-sys/src/component/types.ts";
import { formatDateValue } from "../../src/shared/notion-database-sys/src/components/views/timeline/timelineDatePickerTypes.ts";
import { advisoryDateDisplaySource, advisoryDateLabel } from "../../src/shared/notion-database-sys/src/store/live/calendarDate.ts";
import { shiftCivil } from "../../src/shared/notion-database-sys/src/store/live/civilCalendar.ts";
import { resolveColumnTool, type FamilyName } from "../../src/shared/notion-database-sys/src/store/live/columnTool.ts";
import type { LiveColumnSchema } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";
import { decodeLiveValue, encodeDateValue } from "../../src/shared/notion-database-sys/src/store/live/liveValueCodec.ts";
import {
  commitNewTemporal,
  readTemporalCellForTool,
  usesTemporalEditor,
} from "../../src/shared/notion-database-sys/src/store/live/temporalCellEdit.ts";
import {
  detectColumnEncoding,
  writeTemporalCell,
} from "../../src/shared/notion-database-sys/src/store/live/temporalEncoding.ts";
import { validatePropertyValue } from "../../src/shared/notion-database-sys/src/store/validation.ts";

const MOUNT = { dbId: "db-1", table: "events" };

function sqliteProp(family: FamilyName = "date", nativeType = "DATE"): SchemaProperty {
  return {
    id: "when",
    name: "When",
    type: "date",
    nativeType,
    typeContract: { family, affinity: "numeric" },
  };
}

function sqliteCol(
  family: FamilyName = "date",
  normalized: LiveColumnSchema["normalized_type"] = "date",
  nativeType = "DATE",
): LiveColumnSchema {
  return {
    name: "when",
    native_type: nativeType,
    normalized_type: normalized,
    nullable: true,
    default: null,
    enum_values: null,
    references: null,
    inferred: false,
    contract: { family, affinity: "numeric" },
  };
}

test("gate: usesTemporalEditor accepts advisory date cells in raw and smart mode, rejects shownAsText and free text", () => {
  const prop = sqliteProp("date", "DATE");
  for (const mode of ["raw", "smart"] as const) {
    const tool = resolveColumnTool(prop, { mode }) ?? undefined;
    assert.ok(tool);
    assert.equal(tool.advisory, true);
    assert.equal(tool.hinted, false);

    assert.equal(usesTemporalEditor("date", tool, null), true);
    assert.equal(usesTemporalEditor("date", tool, ""), true);
    assert.equal(usesTemporalEditor("date", tool, "2024-05-01"), true);
    assert.equal(usesTemporalEditor("date", tool, "2024-05-01 13:45:00"), true);
    assert.equal(usesTemporalEditor("date", tool, "2024-05-01T13:45:00.123Z"), true);
    assert.equal(usesTemporalEditor("date", tool, "1714571100"), true);
    assert.equal(usesTemporalEditor("date", tool, "TBD"), false);
    assert.equal(usesTemporalEditor("date", tool, "May 1, 2024"), false);

    const asText = resolveColumnTool(prop, { mode, asText: true }) ?? undefined;
    assert.ok(asText);
    assert.equal(usesTemporalEditor("date", asText, "2024-05-01"), false);
    assert.equal(usesTemporalEditor("date", asText, null), false);
  }
});

test("kind follows the cell: DATE column holding datetime edits as date_time and keeps full string on wire", () => {
  const tool = resolveColumnTool(sqliteProp("date", "DATE"), { mode: "raw" }) ?? undefined;
  assert.ok(tool);
  const cell = readTemporalCellForTool("2024-05-01 13:45:00", tool);
  assert.ok(cell && cell.encoding === "text");
  assert.equal(cell.shape.parts, "date_time");
  assert.equal(cell.shape.separator, " ");

  const col = sqliteCol("date", "date", "DATE");
  assert.equal(encodeDateValue("2024-05-01 13:45:00", col), "2024-05-01 13:45:00");
});

test("round trip: edit -> writeTemporalCell -> encodeDateValue preserves shape, separator, fraction, zone, and JS type", () => {
  const tool = resolveColumnTool(sqliteProp("date", "DATE"), { mode: "raw" }) ?? undefined;
  assert.ok(tool);
  const col = sqliteCol("date", "date", "DATE");

  const textCases: ReadonlyArray<readonly [string, string]> = [
    ["2024-05-01", "2024-05-02"],
    ["2024-05-01 13:45:00", "2024-05-02 13:45:00"],
    ["2024-05-01T13:45:00.123Z", "2024-05-02T13:45:00.123Z"],
    ["2024-05-01T13:45:00+02:00", "2024-05-02T13:45:00+02:00"],
  ];
  for (const [initial, expected] of textCases) {
    const cell = readTemporalCellForTool(initial, tool);
    assert.ok(cell, `expected cell for ${initial}`);
    const next = shiftCivil(cell.fields, "day", 1);
    const written = writeTemporalCell(cell, next);
    assert.equal(written, expected);
    assert.equal(encodeDateValue(written, col), expected);
  }

  assert.equal(encodeDateValue("  ", col), "  ");
  assert.equal(encodeDateValue("TBD", col), "TBD");
  assert.equal(encodeDateValue("May 1, 2024", col), "May 1, 2024");
});

test("SQLite DATETIME keeps Unix seconds and Julian days as text through day edits", () => {
  const prop = sqliteProp("datetime", "DATETIME");
  const col = sqliteCol("datetime", "datetime", "DATETIME");
  const tool = resolveColumnTool(prop, { mode: "raw" }) ?? undefined;
  assert.ok(tool);
  const decoded = decodeLiveValue(1714571100, prop, col, MOUNT);
  assert.equal(decoded, "1714571100");
  const unix = readTemporalCellForTool(decoded, tool);
  assert.ok(unix && unix.encoding === "unix_seconds");
  assert.deepEqual(unix.fields, { year: 2024, month: 5, day: 1, hour: 13, minute: 45, second: 0 });
  const julian = readTemporalCellForTool("2460432.5", tool);
  assert.ok(julian && julian.encoding === "julian_day");
  assert.deepEqual(julian.fields, { year: 2024, month: 5, day: 2, hour: 0, minute: 0, second: 0 });
  for (const [cell, expected] of [[unix, "1714657500"], [julian, "2460433.5"]] as const) {
    const written = writeTemporalCell(cell, shiftCivil(cell.fields, "day", 1));
    assert.equal(written, expected);
    assert.equal(encodeDateValue(written, col), expected);
  }
});

test("year text takes precedence and only unhinted advisory tools infer numeric dates", () => {
  const tool = resolveColumnTool(sqliteProp(), { mode: "raw" }) ?? undefined;
  const year = readTemporalCellForTool("2024", tool);
  assert.ok(year && year.encoding === "text");
  assert.equal(year.shape.parts, "year");
  assert.equal(year.fields.year, 2024);
  const hinted = resolveColumnTool(sqliteProp("text", "TEXT"), { mode: "smart", hint: "date" });
  assert.ok(hinted?.hinted && hinted.advisory);
  assert.equal(readTemporalCellForTool("1714571100", hinted), null);
  const pg = resolveColumnTool({ ...sqliteProp(), typeContract: { family: "date" } }, { mode: "raw" });
  assert.ok(pg && !pg.advisory);
  assert.equal(readTemporalCellForTool("1714571100", pg), null);
});

test("only affinity dates accept arbitrary strings unchanged", () => {
  const prop = sqliteProp("datetime", "DATETIME");
  for (const value of ["1714657500", "TBD", "May 1, 2024", "2024-05-02 13:45:00"]) {
    assert.deepEqual(validatePropertyValue(value, prop), { ok: true, value });
  }
  assert.equal(validatePropertyValue("TBD", { id: "when", name: "When", type: "date" }).ok, false);
  assert.equal(validatePropertyValue("TBD", { ...prop, typeContract: { family: "date" } }).ok, false);
});

test("blank cell: uniform column copies shape, empty column uses canonical, mixed falls back to text", () => {
  const sample = { year: 2024, month: 5, day: 1, hour: 13, minute: 45, second: 0 };

  const uniform = detectColumnEncoding(["2024-04-01 09:00:00", null, "2024-04-02 10:30:00"], "date");
  assert.deepEqual(commitNewTemporal(uniform, "date", sample), {
    kind: "write",
    value: "2024-05-01 13:45:00",
  });

  const empty = detectColumnEncoding([null, undefined], "date");
  assert.deepEqual(commitNewTemporal(empty, "date", sample), {
    kind: "write",
    value: "2024-05-01",
  });
  assert.deepEqual(commitNewTemporal(empty, "datetime", sample), {
    kind: "write",
    value: "2024-05-01 13:45:00",
  });

  const mixed = detectColumnEncoding(["2024-04-01", "2024-04-02 10:30:00"], "date");
  assert.equal(commitNewTemporal(mixed, "date", sample), null);

  const mixedWithText = detectColumnEncoding(["2024-04-01", "TBD"], "date");
  assert.equal(commitNewTemporal(mixedWithText, "date", sample), null);
});

test("display: numeric unix seconds and Julian days format as 2024 dates; ambiguous numbers stay raw", () => {
  const tool = resolveColumnTool(sqliteProp("date", "DATE"), { mode: "raw" }) ?? undefined;
  assert.ok(tool);

  const unixLabel = formatDateValue(advisoryDateDisplaySource("1714571100", tool), { includeTime: true });
  assert.ok(unixLabel && unixLabel.includes("2024"), `expected 2024 in ${unixLabel}`);

  const julianLabel = formatDateValue(advisoryDateDisplaySource("2460432.5", tool), { includeTime: true });
  assert.ok(julianLabel && julianLabel.includes("2024"), `expected 2024 in ${julianLabel}`);

  assert.equal(advisoryDateDisplaySource(42, tool), null);
  assert.equal(formatDateValue(advisoryDateDisplaySource(42, tool)), null);
});

test("advisory display uses declared labels for temporal text and preserves free text", () => {
  const tool = resolveColumnTool(sqliteProp("datetime", "DATETIME"), { mode: "raw" }) ?? undefined;
  assert.ok(tool);
  const label = (value: string) => advisoryDateLabel(value, tool, (source, opts) =>
    formatDateValue(source, { includeTime: true, ...opts }));
  assert.equal(label("2024-05-01 13:45:00"), "May 1, 2024 13:45");
  const zoned = "2024-05-01T13:45:00.123Z";
  assert.equal(label(zoned), formatDateValue(zoned, { includeTime: true, typed24h: true }));
  assert.equal(label("May 1, 2024"), "May 1, 2024");
  assert.equal(label("TBD"), "TBD");
});

test("non-SQLite PostgreSQL date column without affinity keeps normalizing datetime to date", () => {
  const pgDate: LiveColumnSchema = {
    name: "when",
    native_type: "date",
    normalized_type: "date",
    nullable: true,
    default: null,
    enum_values: null,
    references: null,
    inferred: false,
    contract: { family: "date" },
  };
  assert.equal(encodeDateValue("2024-05-01 13:45:00", pgDate), "2024-05-01");
});
