import assert from "node:assert/strict";
import test from "node:test";

// Set non-UTC timezone before any Date is created (Ruling 3). Works despite
// hoisted ES imports because none of the imported modules construct a Date at load.
process.env.TZ = "Asia/Kolkata";

import type { SchemaProperty } from "../../src/shared/notion-database-sys/src/types/database.ts";
import { parseCalendarDate } from "../../src/shared/notion-database-sys/src/store/live/calendarDate.ts";
import { storedDateText } from "../../src/shared/notion-database-sys/src/store/live/storedDateText.ts";
import { storedNumericDate } from "../../src/shared/notion-database-sys/src/store/live/storedDateWrite.ts";
import { buildCreateProperties } from "../../src/shared/notion-database-sys/src/components/views/calendar/model/calendarDragMath.ts";
import { fromDayKey } from "../../src/shared/notion-database-sys/src/components/views/calendar/model/calendarGrid.ts";
import { applyMoveDrag } from "../../src/shared/notion-database-sys/src/components/views/timeline/timelineDragUtils.ts";

const date: SchemaProperty = {
  id: "when", name: "When", type: "date", nativeType: "DATE",
  typeContract: { family: "date", affinity: "numeric" },
};
const datetime: SchemaProperty = {
  ...date, nativeType: "DATETIME", dateIncludeTime: true,
  typeContract: { family: "datetime", affinity: "numeric" },
};
const workspace: SchemaProperty = { id: "when", name: "When", type: "date" };
const strict: SchemaProperty = { ...date, typeContract: { family: "date" } };

function addLocalDay(d: Date): Date {
  const next = new Date(d.getTime());
  next.setDate(next.getDate() + 1);
  return next;
}

test("numeric cells moved by one day advance by exact numeric unit", () => {
  const sec = 1700000000;
  const secDate = parseCalendarDate(storedDateText(sec, datetime))!;
  const nextSec = storedNumericDate(addLocalDay(secDate), sec, datetime);
  assert.equal(typeof nextSec, "number");
  assert.equal(nextSec, sec + 86400);

  const ms = 1700000000000;
  const msDate = parseCalendarDate(storedDateText(ms, datetime))!;
  const nextMs = storedNumericDate(addLocalDay(msDate), ms, datetime);
  assert.equal(typeof nextMs, "number");
  assert.equal(nextMs, ms + 86400000);

  const jd = 2460262.5;
  const jdDate = parseCalendarDate(storedDateText(jd, date))!;
  const nextJd = storedNumericDate(addLocalDay(jdDate), jd, date);
  assert.equal(typeof nextJd, "number");
  assert.equal(nextJd, jd + 1);
});

test("empty cell in a unix-seconds column writes a number in seconds", () => {
  const colValues = [1700000000, null, 1700086400];
  const d = new Date(2023, 10, 14, 15, 30, 0);

  const writtenDate = storedNumericDate(d, null, date, colValues);
  assert.equal(typeof writtenDate, "number");
  assert.equal(writtenDate, 1699920000); // 2023-11-14T00:00:00Z (kind 'date' writes midnight)

  const writtenDatetime = storedNumericDate(d, undefined, datetime, colValues);
  assert.equal(typeof writtenDatetime, "number");
  assert.equal(writtenDatetime, 1699975800); // 2023-11-14T15:30:00Z
});

test("SQLite text cells, non-advisory, mixed and empty columns return null", () => {
  const d = new Date(2026, 2, 4, 10, 15, 30);

  for (const original of ["2026-03-04", "2026-03-04 10:00:00", "2026-03-04T10:00:00+02:00", "TBD"]) {
    assert.equal(storedNumericDate(d, original, datetime), null);
  }

  for (const prop of [undefined, workspace, strict]) {
    for (const original of [1700000000, "2026-03-04", null]) {
      assert.equal(storedNumericDate(d, original, prop, [1700000000]), null);
    }
  }

  for (const colValues of [[], [null, undefined], [1700000000, "2026-03-04"]]) {
    assert.equal(storedNumericDate(d, null, datetime, colValues), null);
  }
});

test("round trip write(read(x)) === x under non-UTC timezone (Asia/Kolkata)", () => {
  for (const [prop, values] of [
    [date, [1699920000, 1699920000000, 2460262.5]],
    [datetime, [1700000000, 1700000000000, 2460262.5]],
  ] as const) {
    for (const x of values) {
      const readText = storedDateText(x, prop);
      const parsed = parseCalendarDate(readText);
      assert.ok(parsed instanceof Date);
      assert.equal(storedNumericDate(parsed, x, prop), x);
    }
  }
});

test("non-numeric helpers preserve exact Date.toISOString() output without context", () => {
  const base = new Date(2024, 4, 1);
  const bar = { left: 0, width: 40, visible: true, startDay: 0, endDay: 0, hasEndDate: false, isPoint: true };
  const writes: Array<[string, string, string | number]> = [];
  applyMoveDrag(bar, 1, "p1", base, "when", (pid, propId, val) => writes.push([pid, propId, val]), () => null);
  assert.deepEqual(writes, [["p1", "when", addLocalDay(base).toISOString()]]);

  const props = buildCreateProperties({ startKey: "2024-05-01", endKey: "2024-05-01" }, "when", null);
  assert.deepEqual(props, { when: fromDayKey("2024-05-01").toISOString() });
});
