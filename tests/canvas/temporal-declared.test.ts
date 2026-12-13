/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   temporal-declared.test.ts                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/13 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/13 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import type { SchemaProperty } from "../../src/shared/notion-database-sys/src/component/types.ts";
import {
  resolveColumnTool,
  type FamilyName,
} from "../../src/shared/notion-database-sys/src/store/live/columnTool.ts";
import type { LiveColumnSchema } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";
import { encodeDateValue } from "../../src/shared/notion-database-sys/src/store/live/liveValueCodec.ts";
import {
  commitDecision,
  commitTemporal,
  declaredEmptyShape,
  newDeclaredTemporalValue,
  NO_ZONE_ERROR,
  readTemporalCellForTool,
  usesTemporalEditor,
  validateTemporalTextInput,
} from "../../src/shared/notion-database-sys/src/store/live/temporalCellEdit.ts";
import { readTemporalCell } from "../../src/shared/notion-database-sys/src/store/live/temporalEncoding.ts";

const PLUS_TWO = () => 120;
const MINUS_FIVE = () => -300;

type Affinity = NonNullable<LiveColumnSchema["contract"]>["affinity"];

function declaredProp(family: FamilyName, affinity?: Affinity): SchemaProperty {
  return {
    id: "col",
    name: "When",
    type: family === "time" ? "text" : "date",
    typeContract: affinity ? { family, affinity } : { family },
  };
}

function liveCol(
  family: FamilyName | undefined,
  normalized: LiveColumnSchema["normalized_type"] = "datetime",
  native = "datetime",
  affinity?: Affinity,
): LiveColumnSchema {
  return {
    name: "col",
    native_type: native,
    normalized_type: normalized,
    nullable: true,
    default: null,
    enum_values: null,
    references: null,
    inferred: false,
    ...(family ? { contract: affinity ? { family, affinity } : { family } } : {}),
  };
}

test("D6.1: usesTemporalEditor accepts declared temporal families in raw and smart mode", () => {
  const samples: ReadonlyArray<readonly [FamilyName, string]> = [
    ["date", "2024-02-29"],
    ["datetime", "2024-02-29T13:45:10"],
    ["datetime_tz", "2024-02-29T13:45:10+00:00"],
    ["time", "13:45:10"],
  ];
  for (const [family, sample] of samples) {
    const prop = declaredProp(family);
    for (const mode of ["raw", "smart"] as const) {
      const tool = resolveColumnTool(prop, { mode }) ?? undefined;
      assert.ok(tool, `expected tool for ${family} in ${mode}`);
      assert.equal(usesTemporalEditor("date", tool, sample), true);
      assert.equal(usesTemporalEditor("date", tool, null), true);
      assert.equal(usesTemporalEditor("date", tool, "not a date"), false);
      assert.equal(usesTemporalEditor("text", tool, sample), true);

      const asTextTool = resolveColumnTool(prop, { mode, asText: true }) ?? undefined;
      assert.ok(asTextTool);
      assert.equal(usesTemporalEditor("date", asTextTool, sample), false);
    }
  }
  assert.equal(usesTemporalEditor("date", undefined, "2024-02-29"), false);
  assert.equal(usesTemporalEditor("date", resolveColumnTool(declaredProp("time"), { mode: "raw" }) ?? undefined, "-838:59:59"), false);

  const advisoryDate = resolveColumnTool(declaredProp("date", "text"), { mode: "raw" }) ?? undefined;
  assert.ok(advisoryDate);
  assert.equal(advisoryDate.advisory, true);
  assert.equal(usesTemporalEditor("date", advisoryDate, null), false);
  assert.equal(usesTemporalEditor("date", advisoryDate, "2024-02-29"), false);
});

test("D6.2: civil datetime round trip keeps separator, seconds, and fraction", () => {
  const civilCell = readTemporalCell("2024-02-29T13:45:10", "datetime");
  assert.ok(civilCell);
  assert.deepEqual(
    commitTemporal(civilCell, { ...civilCell.fields, hour: 14 }, "2024-02-29T13:45:10"),
    { kind: "write", value: "2024-02-29T14:45:10" },
  );

  const spaceFrac = "2024-02-29 13:45:10.500";
  const spaceCell = readTemporalCell(spaceFrac, "datetime");
  assert.ok(spaceCell);
  assert.deepEqual(commitTemporal(spaceCell, spaceCell.fields, spaceFrac), { kind: "unchanged" });
});

test("D6.3: instant round trip displays viewer wall clock and writes back in cell shape and offset", () => {
  const tzTool = resolveColumnTool(declaredProp("datetime_tz"), { mode: "raw" }) ?? undefined;
  assert.ok(tzTool);

  const utcText = "2024-02-29T13:45:10.123456+00:00";
  const cellPlus2 = readTemporalCellForTool(utcText, tzTool, PLUS_TWO);
  assert.ok(cellPlus2);
  assert.deepEqual(cellPlus2.fields, { year: 2024, month: 2, day: 29, hour: 15, minute: 45, second: 10 });
  assert.deepEqual(commitTemporal(cellPlus2, cellPlus2.fields, utcText), { kind: "unchanged" });
  assert.deepEqual(
    commitTemporal(cellPlus2, { ...cellPlus2.fields, hour: 16 }, utcText),
    { kind: "write", value: "2024-02-29T14:45:10.123456+00:00" },
  );

  const cellMinus5 = readTemporalCellForTool(utcText, tzTool, MINUS_FIVE);
  assert.ok(cellMinus5);
  assert.deepEqual(cellMinus5.fields, { year: 2024, month: 2, day: 29, hour: 8, minute: 45, second: 10 });
  assert.deepEqual(
    commitTemporal(cellMinus5, { ...cellMinus5.fields, hour: 9 }, utcText),
    { kind: "write", value: "2024-02-29T14:45:10.123456+00:00" },
  );

  const zText = "2024-02-29T13:45:10Z";
  const zCell = readTemporalCellForTool(zText, tzTool, PLUS_TWO);
  assert.ok(zCell);
  assert.deepEqual(commitTemporal(zCell, zCell.fields, zText), { kind: "unchanged" });
  assert.deepEqual(
    commitTemporal(zCell, { ...zCell.fields, hour: 16 }, zText),
    { kind: "write", value: "2024-02-29T14:45:10Z" },
  );

  const offsetText = "2024-02-29T19:15:10+05:30";
  const offsetCell = readTemporalCellForTool(offsetText, tzTool, PLUS_TWO);
  assert.ok(offsetCell);
  assert.deepEqual(offsetCell.fields, { year: 2024, month: 2, day: 29, hour: 15, minute: 45, second: 10 });
  assert.deepEqual(
    commitTemporal(offsetCell, { ...offsetCell.fields, hour: 16 }, offsetText),
    { kind: "write", value: "2024-02-29T20:15:10+05:30" },
  );
  assert.deepEqual(
    commitDecision({
      cell: offsetCell,
      column: null,
      kind: "datetime",
      draft: offsetCell.fields,
      userChanged: false,
      original: offsetText,
    }),
    { kind: "none" },
  );
});

test("D6.4: day change across midnight in the viewer's zone writes the right UTC date", () => {
  const tzTool = resolveColumnTool(declaredProp("datetime_tz"), { mode: "raw" }) ?? undefined;
  assert.ok(tzTool);

  const utcText = "2024-02-29T23:30:00+00:00";
  const cell = readTemporalCellForTool(utcText, tzTool, PLUS_TWO);
  assert.ok(cell);
  assert.deepEqual(cell.fields, { year: 2024, month: 3, day: 1, hour: 1, minute: 30, second: 0 });
  assert.deepEqual(
    commitTemporal(cell, { ...cell.fields, hour: 0 }, utcText),
    { kind: "write", value: "2024-02-29T22:30:00+00:00" },
  );
  assert.deepEqual(
    commitTemporal(cell, { ...cell.fields, day: 2 }, utcText),
    { kind: "write", value: "2024-03-01T23:30:00+00:00" },
  );
});

test("D6.5: empty cell output shapes for declared temporal columns", () => {
  const picked = { year: 2024, month: 2, day: 29, hour: 15, minute: 45, second: 10 };

  const dateShape = declaredEmptyShape("date", []);
  assert.ok(dateShape);
  assert.equal(newDeclaredTemporalValue("date", dateShape, picked, PLUS_TWO), "2024-02-29");

  const dtShape = declaredEmptyShape("datetime", []);
  assert.ok(dtShape);
  assert.equal(newDeclaredTemporalValue("datetime", dtShape, picked, PLUS_TWO), "2024-02-29T15:45:10");

  const timeShape = declaredEmptyShape("time", []);
  assert.ok(timeShape);
  assert.equal(newDeclaredTemporalValue("time", timeShape, picked, PLUS_TWO), "15:45:10");

  const tzSharedZ = declaredEmptyShape("datetime_tz", ["2024-01-01T00:00:00Z", "2024-01-02T12:00:00Z"]);
  assert.ok(tzSharedZ);
  assert.equal(newDeclaredTemporalValue("datetime_tz", tzSharedZ, picked, PLUS_TWO), "2024-02-29T13:45:10Z");

  const tzMixed = declaredEmptyShape("datetime_tz", ["2024-01-01T00:00:00Z", "2024-01-02T12:00:00+05:30"]);
  assert.ok(tzMixed);
  assert.equal(newDeclaredTemporalValue("datetime_tz", tzMixed, picked, PLUS_TWO), "2024-02-29T13:45:10+00:00");

  const tzEmpty = declaredEmptyShape("datetime_tz", []);
  assert.ok(tzEmpty);
  assert.equal(newDeclaredTemporalValue("datetime_tz", tzEmpty, picked, MINUS_FIVE), "2024-02-29T20:45:10+00:00");
});

test("D6.6: encodeDateValue preserves fitting text, normalizes misfits, and leaves legacy columns unchanged", () => {
  const dateCol = liveCol("date", "date", "date");
  const civilCol = liveCol("datetime", "datetime", "datetime");
  const tzCol = liveCol("datetime_tz", "datetime", "timestamptz");
  const timeCol = liveCol("time", "time", "time");

  // Fitting text goes out verbatim.
  assert.equal(encodeDateValue("2024-02-29", dateCol, PLUS_TWO), "2024-02-29");
  assert.equal(encodeDateValue("2024-02-29T13:45:10", civilCol, PLUS_TWO), "2024-02-29T13:45:10");
  assert.equal(encodeDateValue("2024-02-29 13:45:10.5", civilCol, PLUS_TWO), "2024-02-29 13:45:10.5");
  assert.equal(encodeDateValue("2024-02-29T13:45:10Z", tzCol, PLUS_TWO), "2024-02-29T13:45:10Z");
  assert.equal(encodeDateValue("13:45:10.123456", timeCol, PLUS_TWO), "13:45:10.123456");

  // Misfits:
  // zoned -> datetime (viewer wall clock as civil)
  assert.equal(encodeDateValue("2024-02-29T23:30:00Z", civilCol, PLUS_TWO), "2024-03-01T01:30:00");
  assert.equal(encodeDateValue("2024-02-29T01:30:00Z", civilCol, MINUS_FIVE), "2024-02-28T20:30:00");
  // civil or date-only -> datetime_tz (viewer wall clock as +00:00 instant)
  assert.equal(encodeDateValue("2024-03-01T01:30:00", tzCol, PLUS_TWO), "2024-02-29T23:30:00+00:00");
  assert.equal(encodeDateValue("2024-02-29", tzCol, PLUS_TWO), "2024-02-28T22:00:00+00:00");
  // date-only -> datetime
  assert.equal(encodeDateValue("2024-02-29", civilCol, PLUS_TWO), "2024-02-29T00:00:00");
  // date-time -> date (first 10 chars when civil; viewer local date when zoned)
  assert.equal(encodeDateValue("2024-02-29T23:30:00", dateCol, PLUS_TWO), "2024-02-29");
  assert.equal(encodeDateValue("2024-02-29T23:30:00Z", dateCol, PLUS_TWO), "2024-03-01");

  // Unparseable passes through verbatim.
  assert.equal(encodeDateValue("not-a-date", civilCol, PLUS_TWO), "not-a-date");

  // Column without a typeContract keeps legacy behaviour.
  const legacyDt = liveCol(undefined, "datetime", "datetime");
  const legacyDate = liveCol(undefined, "date", "date");
  assert.equal(encodeDateValue("2024-02-29T13:45:10", legacyDt), "2024-02-29T13:45:10");
  assert.equal(encodeDateValue("2024-02-29", legacyDate), "2024-02-29");
  assert.equal(encodeDateValue("2024-02-29T13:45:10", legacyDate), "2024-02-29");
  assert.equal(encodeDateValue("not-a-date", legacyDt), "not-a-date");

  // Advisory contracts (SQLite affinity) take the legacy path, identical to no contract.
  assert.equal(
    encodeDateValue("2024-02-29 13:45:10", liveCol("date", "datetime", "datetime", "numeric")),
    encodeDateValue("2024-02-29 13:45:10", legacyDt),
  );
  assert.equal(
    encodeDateValue("2024-02-29", liveCol("datetime", "datetime", "date", "numeric")),
    encodeDateValue("2024-02-29", liveCol(undefined, "datetime", "date")),
  );
  assert.equal(
    encodeDateValue("2024-02-29T13:45:10", liveCol("date", "date", "date", "text")),
    encodeDateValue("2024-02-29T13:45:10", legacyDate),
  );
});

test("F4: explicit zone suffixes are refused on civil, date, time and year; allowed on datetime_tz and SQLite", () => {
  for (const family of ["datetime", "date", "time", "year"] as const) {
    const tool = resolveColumnTool(declaredProp(family), { mode: "raw" }) ?? undefined;
    assert.equal(validateTemporalTextInput("2025-03-09T16:45:10Z", tool), NO_ZONE_ERROR);
    assert.equal(validateTemporalTextInput("2025-03-09T16:45:10+02:00", tool), NO_ZONE_ERROR);
    assert.equal(validateTemporalTextInput("2025-03-09T16:45:10-05:00", tool), NO_ZONE_ERROR);
    assert.equal(validateTemporalTextInput("2025-03-09T16:45:10+0200", tool), NO_ZONE_ERROR);
    assert.equal(validateTemporalTextInput("2025-03-09T16:45:10", tool), null);
  }
  const tzTool = resolveColumnTool(declaredProp("datetime_tz"), { mode: "raw" }) ?? undefined;
  assert.equal(validateTemporalTextInput("2025-03-09T16:45:10Z", tzTool), null);
  const sqliteTool = resolveColumnTool(declaredProp("datetime", "text"), { mode: "raw" }) ?? undefined;
  assert.equal(validateTemporalTextInput("2025-03-09T16:45:10Z", sqliteTool), null);
  assert.equal(validateTemporalTextInput("2025-03-09T16:45:10Z", undefined), null);
});
