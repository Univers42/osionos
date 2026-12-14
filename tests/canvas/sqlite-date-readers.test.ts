import assert from "node:assert/strict";
import test from "node:test";

import type { Filter, Page, SchemaProperty } from "../../src/shared/notion-database-sys/src/types/database.ts";
import { pageToEvent } from "../../src/shared/notion-database-sys/src/components/views/calendar/model/calendarEvents.ts";
import { calculateColumn } from "../../src/shared/notion-database-sys/src/components/views/table/columnCalculation.ts";
import { getBarGeometry } from "../../src/shared/notion-database-sys/src/components/views/timeline/timelineBarGeometry.ts";
import { compareValues } from "../../src/shared/notion-database-sys/src/lib/filter/compareValues.ts";
import { evaluateFilter, matchesPropertyFilter } from "../../src/shared/notion-database-sys/src/lib/filter/evaluateFilter.ts";
import { storedDateText } from "../../src/shared/notion-database-sys/src/store/live/storedDateText.ts";
import { cellValue, semanticValue, sortKey } from "../../src/shared/notion-database-sys/src/store/slices/cellValues.ts";

const day = "2023-11-14";
const stamp = day + "T22:13:20";
const date: SchemaProperty = {
  id: "when", name: "When", type: "date", nativeType: "DATE",
  typeContract: { family: "date", affinity: "numeric" },
};
const datetime: SchemaProperty = {
  ...date, nativeType: "DATETIME", dateIncludeTime: true,
  typeContract: { family: "datetime", affinity: "numeric" },
};
const source = { pages: {}, databases: {} };
function row(id: string, when: string | null, end: string | null = null): Page {
  return { id, databaseId: "db", properties: { when, end } } as Page;
}
const rows = [
  row("seconds", "1700000000"),
  row("millis", "1700000000000"),
  row("julian", "2460262.5"),
  row("iso", day),
  row("empty", null),
];
const filter: Filter = { id: "f", propertyId: "when", operator: "equals", value: day };
const config = { cellWidth: 20, daysToShow: 30, rowHeight: 24, label: () => "", headerLabel: () => "" };
function bar(page: Page, when: SchemaProperty) {
  return getBarGeometry(page, "when", "end", new Date(2023, 10, 13), config, "day",
    { when, end: { ...when, id: "end" } });
}

test("the loader's strings and native numbers use the cell's UTC civil fields", () => {
  const before = rows.map(p => p.properties.when);
  assert.deepEqual(rows.map(p => cellValue(source, p, date)), [day, day, day, day, null]);
  assert.deepEqual(rows.map(p => cellValue(source, p, datetime)), [stamp, stamp, day + "T00:00:00", day, null]);
  for (const p of rows.slice(0, 3)) {
    assert.equal(storedDateText(Number(p.properties.when), datetime), cellValue(source, p, datetime));
  }
  for (const value of ["2023", "TBD", "", null, undefined, "2023-11-14 08:15:00Z"]) {
    assert.equal(storedDateText(value, datetime), value);
  }
  assert.deepEqual(rows.map(p => p.properties.when), before);
});

test("view filters and direct filters agree on day equality, bounds and blanks", () => {
  for (const prop of [date, datetime]) {
    for (const [operator, value, count] of [
      ["equals", day, 4], ["is_before", day, 0], ["is_after", day, 0],
      ["is_before", "2023-11-15", 4], ["is_after", "2023-11-13", 4],
      ["is_on_or_before", day, 4], ["is_on_or_after", day, 4],
      ["is_between", [day, day], 4], ["is_empty", "", 1], ["is_not_empty", "", 4],
    ] as const) {
      const rule = { ...filter, operator, value };
      const direct = rows.filter(p => evaluateFilter(p, rule, prop));
      assert.equal(direct.length, count, operator);
      assert.deepEqual(rows.filter(p => matchesPropertyFilter(cellValue(source, p, prop), rule, prop)), direct);
    }
  }
});

test("calendar and timeline place all four dates and skip null", () => {
  for (const when of [date, datetime]) {
    const events = rows.map(p => pageToEvent(p, "when", null, { when }));
    assert.deepEqual(events.map(e => e?.startKey ?? null), [day, day, day, day, null]);
    assert.equal(events[0]?.startIso, when === date ? day : stamp);
    assert.deepEqual(rows.map(p => bar(p, when)?.startDay ?? null), [1, 1, 1, 1, null]);
    const range = row("range", "1700000000", "1700172800000");
    const event = pageToEvent(range, "when", "end", { when, end: { ...when, id: "end" } });
    assert.equal(event?.endKey, "2023-11-16");
    assert.equal(bar(range, when)?.endDay, 3);
  }
});

test("footer calculations receive real dates for each numeric encoding", () => {
  const expected = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(2023, 10, 14));
  for (const prop of [date, datetime]) {
    const values = rows.map(p => semanticValue(source, p, prop));
    for (const value of values.slice(0, 3)) {
      assert.ok(value instanceof Date);
      assert.equal(calculateColumn("earliest", [value]), expected);
      assert.equal(calculateColumn("latest", [value]), expected);
    }
    assert.equal(values[4], null);
    assert.equal(calculateColumn("date_range", values.slice(0, 3)), prop === date ? "0 days" : "1 day");
  }
});

test("mixed dates sort by instant, with stable ties and null last both ways", () => {
  for (const prop of [date, datetime]) {
    for (const direction of ["asc", "desc"] as const) {
      const sorted = (pages: Page[]) => [...pages].sort((a, b) =>
        compareValues(sortKey(source, a, prop), sortKey(source, b, prop), direction));
      assert.deepEqual(sorted(rows).map(p => p.id), direction === "asc"
        ? ["julian", "iso", "seconds", "millis", "empty"]
        : ["seconds", "millis", "julian", "iso", "empty"]);
      const precise = [row("fraction", "1700000000123"), rows[0], row("offset", "2023-11-14T23:13:19+01:00")];
      assert.deepEqual(sorted(precise).map(p => p.id), direction === "asc"
        ? ["offset", "seconds", "fraction"] : ["fraction", "seconds", "offset"]);
      const seconds = [row("later", "1700000001"), rows[0], row("earlier", "1699999999")];
      assert.deepEqual(sorted(seconds), [...seconds].sort((a, b) =>
        compareValues(a.properties.when, b.properties.when, direction)));
    }
  }
});

test("workspace and strict engine dates keep numeric strings untouched across readers", () => {
  const workspace: SchemaProperty = { id: "when", name: "When", type: "date" };
  const strict: SchemaProperty = { ...date, typeContract: { family: "date" } };
  const p = rows[0];
  for (const when of [workspace, strict]) {
    assert.equal(storedDateText("1700000000", when), "1700000000");
    assert.equal(cellValue(source, p, when), "1700000000");
    assert.equal(sortKey(source, p, when), "1700000000");
    assert.equal(evaluateFilter(p, filter, when), false);
    assert.equal(semanticValue(source, p, when), null);
    assert.equal(calculateColumn("earliest", [semanticValue(source, p, when)]), "—");
    assert.equal(pageToEvent(p, "when", null, { when }), null);
    assert.equal(bar(p, when), null);
  }
});
