/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   temporal-cell-edit.test.ts                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/13 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/13 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import type { Page, SchemaProperty } from "../../src/shared/notion-database-sys/src/component/types.ts";
import { shiftCivil } from "../../src/shared/notion-database-sys/src/store/live/civilCalendar.ts";
import {
  HINT_MIN_VALUES,
  hintColumns,
  noHints,
} from "../../src/shared/notion-database-sys/src/store/live/columnHints.ts";
import { resolveColumnTool } from "../../src/shared/notion-database-sys/src/store/live/columnTool.ts";
import {
  clampDay,
  commitDecision,
  commitNewTemporal,
  commitTemporal,
  monthGrid,
  monthLabels,
  placeTemporalPanel,
  pushTimeDigit,
  stepDayByKey,
  stepTimeUnit,
  usesTemporalEditor,
  weekdayInitials,
} from "../../src/shared/notion-database-sys/src/store/live/temporalCellEdit.ts";
import {
  detectColumnEncoding,
  readTemporalCell,
} from "../../src/shared/notion-database-sys/src/store/live/temporalEncoding.ts";

const textProp: SchemaProperty = {
  id: "col",
  name: "When",
  type: "text",
  typeContract: { family: "text", affinity: "text" },
};

function makePage(value: unknown, index: number): Page {
  return {
    id: String(index),
    databaseId: "db",
    properties: { col: value },
    content: [],
    createdAt: "",
    updatedAt: "",
    createdBy: "",
    lastEditedBy: "",
  };
}

function hints(...values: unknown[]) {
  return hintColumns({ col: textProp }, values.map(makePage));
}

const five = (value: string) => Array<string>(HINT_MIN_VALUES).fill(value);

test("columnHints detects date, datetime and time on homogeneous text samples", () => {
  assert.equal(hints(...five("2024-03-09")).get("col"), "date");
  assert.equal(hints(...five("2024-03")).get("col"), "date");
  assert.equal(hints(...five("2024-03-09 14:30:00")).get("col"), "datetime");
  assert.equal(hints(...five("14:30")).get("col"), "time");

  assert.equal(hints(...Array<string>(HINT_MIN_VALUES - 1).fill("2024-03-09")), noHints);
  assert.equal(hints(...five("2024-03-09"), "2024-03-09 14:30:00"), noHints);
  assert.equal(hints(...five("14:30"), "90:15"), noHints);
  assert.equal(hints(...five("2024-03-09"), "tbd"), noHints);
});

test("usesTemporalEditor gates on text property, non-text-shown temporal tool, and parseable or blank value", () => {
  const dateTool = resolveColumnTool(textProp, { mode: "smart", hint: "date" }) ?? undefined;
  const shownAsTextTool = resolveColumnTool(textProp, { mode: "smart", hint: "date", asText: true }) ?? undefined;
  assert.ok(dateTool && shownAsTextTool);

  assert.equal(usesTemporalEditor("text", dateTool, "2024-03-09"), true);
  assert.equal(usesTemporalEditor("text", dateTool, "not a date"), false);
  assert.equal(usesTemporalEditor("text", dateTool, ""), true);
  assert.equal(usesTemporalEditor("text", dateTool, "   "), true);
  assert.equal(usesTemporalEditor("text", dateTool, null), true);
  assert.equal(usesTemporalEditor("text", dateTool, undefined), true);
  assert.equal(usesTemporalEditor("text", shownAsTextTool, "2024-03-09"), false);
  assert.equal(usesTemporalEditor("number", dateTool, "2024-03-09"), false);
  assert.equal(usesTemporalEditor("date", dateTool, "2024-03-09"), false);
  assert.equal(usesTemporalEditor("text", undefined, "2024-03-09"), false);
});

test("TC1 & TC2: commitTemporal preserves exact text shape and returns unchanged on no-op", () => {
  const iso = "2024-01-31T10:00:00.250+02:00";
  const isoCell = readTemporalCell(iso, "datetime");
  assert.ok(isoCell);
  assert.deepEqual(commitTemporal(isoCell, isoCell.fields, iso), { kind: "unchanged" });
  const isoNext = shiftCivil(isoCell.fields, "day", 1);
  assert.ok(isoNext);
  assert.deepEqual(commitTemporal(isoCell, isoNext, iso), {
    kind: "write",
    value: "2024-02-01T10:00:00.250+02:00",
  });

  const spaceDt = "2024-03-09 14:30";
  const dtCell = readTemporalCell(spaceDt, "datetime");
  assert.ok(dtCell);
  assert.deepEqual(commitTemporal(dtCell, dtCell.fields, spaceDt), { kind: "unchanged" });
  assert.deepEqual(commitTemporal(dtCell, { ...dtCell.fields, hour: 15 }, spaceDt), {
    kind: "write",
    value: "2024-03-09 15:30",
  });

  const ym = "2024-03";
  const ymCell = readTemporalCell(ym, "date");
  assert.ok(ymCell);
  assert.deepEqual(commitTemporal(ymCell, ymCell.fields, ym), { kind: "unchanged" });
  const ymNext = shiftCivil(ymCell.fields, "month", 1);
  assert.ok(ymNext);
  assert.deepEqual(commitTemporal(ymCell, ymNext, ym), { kind: "write", value: "2024-04" });
});

test("TC3: commitNewTemporal uses canonical shape on empty columns, shared T shape, or null on mixed", () => {
  const fields = { year: 2024, month: 3, day: 9, hour: 14, minute: 30, second: 0 };
  const emptyCol = detectColumnEncoding([], "date");
  assert.deepEqual(commitNewTemporal(emptyCol, "date", fields), { kind: "write", value: "2024-03-09" });
  assert.deepEqual(commitNewTemporal(detectColumnEncoding([], "datetime"), "datetime", fields), {
    kind: "write",
    value: "2024-03-09 14:30:00",
  });

  const tCol = detectColumnEncoding(["2024-01-01T08:00:00", "2024-02-02T09:15:00"], "datetime");
  assert.deepEqual(commitNewTemporal(tCol, "datetime", fields), {
    kind: "write",
    value: "2024-03-09T14:30:00",
  });

  const mixedCol = detectColumnEncoding(["2024-01-01T08:00:00", "2024-02-02 09:15:00"], "datetime");
  assert.equal(commitNewTemporal(mixedCol, "datetime", fields), null);
});

test("monthGrid computes Monday-first leading blanks and day counts across MIN_YEAR..MAX_YEAR", () => {
  assert.deepEqual(monthGrid(2024, 2), { leadingBlanks: 3, days: 29 });
  assert.deepEqual(monthGrid(2024, 1), { leadingBlanks: 0, days: 31 });
  assert.doesNotThrow(() => monthGrid(0, 1));
  assert.doesNotThrow(() => monthGrid(9999, 12));
});

test("clampDay clamps day to the target month length", () => {
  const jan31 = { year: 2024, month: 1, day: 31, hour: 0, minute: 0, second: 0 };
  assert.equal(clampDay({ ...jan31, month: 2 }).day, 29);
});

test("TC2: commitDecision returns none for untouched empty or unchanged filled cells", () => {
  const today = { year: 2026, month: 12, day: 13, hour: 0, minute: 0, second: 0 };
  const ymCol = detectColumnEncoding(["2024-01", "2024-02"], "date");
  // Empty cell + no user change (Done, outside press, Enter on Done, blur) -> never writes.
  assert.deepEqual(
    commitDecision({ cell: null, column: ymCol, kind: "date", draft: today, userChanged: false, original: null }),
    { kind: "none" },
  );
  // Empty cell + user picked a month -> writes in column encoding.
  assert.deepEqual(
    commitDecision({ cell: null, column: ymCol, kind: "date", draft: today, userChanged: true, original: null }),
    { kind: "write", value: "2026-12" },
  );
  // Filled cell + no change -> none; changed -> writes.
  const filled = readTemporalCell("2024-03", "date");
  assert.ok(filled);
  assert.deepEqual(
    commitDecision({ cell: filled, column: null, kind: "date", draft: filled.fields, userChanged: false, original: "2024-03" }),
    { kind: "none" },
  );
  assert.deepEqual(
    commitDecision({ cell: filled, column: null, kind: "date", draft: { ...filled.fields, month: 4 }, userChanged: true, original: "2024-03" }),
    { kind: "write", value: "2024-04" },
  );
});

test("monthLabels and weekdayInitials format in UTC without timezone off-by-one", () => {
  const longMonths = monthLabels("long", "en-US");
  const shortMonths = monthLabels("short", "en-US");
  assert.equal(longMonths[0], "January");
  assert.equal(longMonths[11], "December");
  assert.equal(shortMonths[0], "Jan");
  assert.equal(shortMonths[11], "Dec");
  assert.deepEqual(weekdayInitials("en-US"), ["M", "T", "W", "T", "F", "S", "S"]);
});

test("placeTemporalPanel places below, flips above when tight, and clamps both axes", () => {
  const panel = { width: 252, height: 280 };
  const viewport = { width: 800, height: 600 };

  assert.deepEqual(
    placeTemporalPanel({ top: 100, bottom: 130, left: 120 }, panel, viewport),
    { top: 134, left: 120, above: false },
  );
  assert.deepEqual(
    placeTemporalPanel({ top: 400, bottom: 430, left: 120 }, panel, viewport),
    { top: 116, left: 120, above: true },
  );
  // Clamped to right, left, and top edges.
  assert.deepEqual(
    placeTemporalPanel({ top: 200, bottom: 230, left: 750 }, panel, viewport),
    { top: 234, left: 540, above: false },
  );
  assert.deepEqual(
    placeTemporalPanel({ top: 200, bottom: 230, left: -10 }, panel, viewport),
    { top: 234, left: 8, above: false },
  );
  assert.deepEqual(
    placeTemporalPanel({ top: 50, bottom: 580, left: 100 }, panel, viewport),
    { top: 8, left: 100, above: true },
  );
});

test("stepTimeUnit wraps 23->0, 0->23, 59->0, and 0->59", () => {
  assert.equal(stepTimeUnit(23, 23, 1), 0);
  assert.equal(stepTimeUnit(0, 23, -1), 23);
  assert.equal(stepTimeUnit(59, 59, 1), 0);
  assert.equal(stepTimeUnit(0, 59, -1), 59);
  assert.equal(stepTimeUnit(14, 23, 1), 15);
});

test("pushTimeDigit buffers two digits, rejects out-of-range values, and advances", () => {
  const first = pushTimeDigit("", "1", 23);
  assert.deepEqual(first, { value: 1, nextBuffer: "1", advance: false });
  const second = pushTimeDigit(first.nextBuffer, "4", 23);
  assert.deepEqual(second, { value: 14, nextBuffer: "", advance: true });

  const invalid = pushTimeDigit("2", "9", 23);
  assert.deepEqual(invalid, { value: null, nextBuffer: "", advance: true });

  const nonDigit = pushTimeDigit("1", "a", 23);
  assert.deepEqual(nonDigit, { value: null, nextBuffer: "1", advance: false });
});

test("stepDayByKey navigates days, weeks, months, years, and week boundaries", () => {
  const wed = { year: 2024, month: 3, day: 13, hour: 10, minute: 30, second: 0 };
  assert.equal(stepDayByKey("ArrowRight", false, wed)?.day, 14);
  assert.equal(stepDayByKey("ArrowLeft", false, wed)?.day, 12);
  assert.equal(stepDayByKey("ArrowDown", false, wed)?.day, 20);
  assert.equal(stepDayByKey("ArrowUp", false, wed)?.day, 6);
  assert.equal(stepDayByKey("Home", false, wed)?.day, 11);
  assert.equal(stepDayByKey("End", false, wed)?.day, 17);
  assert.equal(stepDayByKey("PageDown", false, wed)?.month, 4);
  assert.equal(stepDayByKey("PageUp", true, wed)?.year, 2023);
  assert.equal(stepDayByKey("Enter", false, wed), null);
});
