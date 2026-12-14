/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-tag-sample.test.ts                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/12 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// A value outside the 50-row sampled options is still shown: options grow with
// the rows, and past the ceiling the column reads as text with every value intact.

import assert from "node:assert/strict";
import test, { afterEach, beforeEach } from "node:test";

import { columnViewStore } from "../../src/shared/notion-database-sys/src/store/live/columnViewStore.ts";
import { LiveMountAdapter } from "../../src/shared/notion-database-sys/src/store/live/liveMountAdapter.ts";

import {
  buildLiveDatabase,
  buildLivePage,
} from "../../src/shared/notion-database-sys/src/store/live/liveStateBuilder.ts";
import { growTagOptions } from "../../src/shared/notion-database-sys/src/store/live/liveTagColumns.ts";
import type { LiveColumnSchema, LiveTableSchema } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";

const MOUNT = { dbId: "db-1", table: "tickets" };

const DATABASE_ID = "baas:db-1:tickets";

beforeEach(() => columnViewStore.setMode(DATABASE_ID, "smart"));
afterEach(() => columnViewStore.setMode(DATABASE_ID, "raw"));

const col = (name: string, overrides: Partial<LiveColumnSchema> = {}): LiveColumnSchema => ({
  name,
  native_type: "text",
  normalized_type: "text",
  nullable: true,
  default: null,
  enum_values: null,
  references: null,
  inferred: false,
  ...overrides,
});

const TICKETS: LiveTableSchema = {
  name: "tickets",
  primary_key: ["id"],
  columns: [
    col("id", { native_type: "integer", normalized_type: "integer", nullable: false }),
    col("title"),
    col("status"),
  ],
};

const rowsOf = (status: (index: number) => string | null) =>
  Array.from({ length: 200 }, (_, index) => ({ id: index + 1, title: `t-${index}`, status: status(index) }));

const abcRows = () => rowsOf((index) => (index === 120 ? "C" : index % 2 === 0 ? "A" : "B"));

const optionIds = (database: ReturnType<typeof buildLiveDatabase>, name: string) =>
  database.properties[name].options?.map((option) => option.id) ?? [];

test("a value past the 50-row sample decodes and joins the options", () => {
  const rows = abcRows();
  const database = buildLiveDatabase(TICKETS, MOUNT, rows);
  assert.equal(database.properties.status.type, "select");
  assert.deepEqual(optionIds(database, "status"), ["A", "B", "C"], "sampled options first, then first-seen");
  const page = buildLivePage(rows[120], TICKETS, database, MOUNT);
  assert.equal(page.properties.status, "C", "row 120 keeps the engine's value");
});

test("a later page adds its value without touching earlier option ids or colours", () => {
  const rows = abcRows();
  const database = buildLiveDatabase(TICKETS, MOUNT, rows);
  const before = database.properties.status.options;
  assert.ok(before);

  growTagOptions(database.properties, [{ id: 201, title: "t-200", status: "D" }], TICKETS.columns);
  assert.deepEqual(database.properties.status.options?.slice(0, before.length), before);
  assert.deepEqual(optionIds(database, "status"), ["A", "B", "C", "D"]);

  // A poll reload rebuilds from every row: the same prefix, the same colours.
  const reloaded = buildLiveDatabase(TICKETS, MOUNT, [...rows, { id: 201, title: "t-200", status: "D" }]);
  assert.deepEqual(reloaded.properties.status.options?.slice(0, before.length), before);
  assert.deepEqual(optionIds(reloaded, "status"), ["A", "B", "C", "D"]);
});

test("a multi-select list with an unseen tag shows both tags", () => {
  const table: LiveTableSchema = {
    ...TICKETS,
    columns: [
      col("id", { native_type: "integer", normalized_type: "integer", nullable: false }),
      col("title"),
      col("tags", { normalized_type: "array" }),
    ],
  };
  const rows: Record<string, unknown>[] = Array.from({ length: 60 }, (_, index) => ({
    id: index + 1, title: `t-${index}`, tags: ["A", "B"],
  }));
  rows.push({ id: 61, title: "t-60", tags: ["A", "Z"] });
  const database = buildLiveDatabase(table, MOUNT, rows);
  assert.equal(database.properties.tags.type, "multi_select");
  assert.deepEqual(optionIds(database, "tags"), ["A", "B", "Z"]);
  const page = buildLivePage(rows[60], table, database, MOUNT);
  assert.deepEqual(page.properties.tags, ["A", "Z"], "the unseen Z is kept, not dropped");
});

test("past the ceiling the column is text and every value stays intact", () => {
  // 10 repeating values in the sample promote to select; 150 unique values past
  // it push the distinct count over the ceiling → text for the whole table.
  const rows = rowsOf((index) => (index < 50 ? `v${index % 10}` : `unique-${index}`));
  const database = buildLiveDatabase(TICKETS, MOUNT, rows);
  assert.equal(database.properties.status.type, "text");
  assert.equal(database.properties.status.options, undefined);
  for (const row of rows) {
    const page = buildLivePage(row, TICKETS, database, MOUNT);
    assert.equal(page.properties.status, row.status, "no value dropped or emptied");
  }
});

test("null and empty string stay empty and add no option", () => {
  const rows = abcRows();
  rows[5] = { ...rows[5], status: null };
  rows[121] = { ...rows[121], status: "" };
  const database = buildLiveDatabase(TICKETS, MOUNT, rows);
  assert.deepEqual(optionIds(database, "status"), ["A", "B", "C"]);
  assert.equal(buildLivePage(rows[5], TICKETS, database, MOUNT).properties.status, null);
  assert.equal(buildLivePage(rows[121], TICKETS, database, MOUNT).properties.status, "");
});

test("an engine-declared enum keeps its declared options; the stray value still decodes", () => {
  const table: LiveTableSchema = {
    ...TICKETS,
    columns: [
      col("id", { native_type: "integer", normalized_type: "integer", nullable: false }),
      col("title"),
      col("status", { native_type: "ticket_status", normalized_type: "enum", enum_values: ["A", "B"] }),
    ],
  };
  const rows = abcRows();
  const database = buildLiveDatabase(table, MOUNT, rows);
  assert.equal(database.properties.status.type, "select");
  assert.deepEqual(optionIds(database, "status"), ["A", "B"], "the engine enforces its own enum");
  assert.equal(buildLivePage(rows[120], table, database, MOUNT).properties.status, "C");
});

test("Raw preserves list text verbatim and keeps declared choices identical to Smart", () => {
  const table: LiveTableSchema = {
    ...TICKETS,
    columns: [
      ...TICKETS.columns,
      col("tags"),
      col("labels", { native_type: "text[]", normalized_type: "array" }),
      col("priority", { native_type: "priority", normalized_type: "enum", enum_values: ["low", "high"] }),
      col("flags", { native_type: "set('a','b')" }),
    ],
  };
  const rows = abcRows().map(row => ({
    ...row, tags: '["red", "blue"]', labels: ["red", "blue"], priority: "low", flags: "a,b",
  }));
  const smart = buildLiveDatabase(table, MOUNT, rows);
  assert.equal(smart.properties.tags.type, "multi_select");
  assert.equal(smart.properties.status.type, "select");

  columnViewStore.setMode(DATABASE_ID, "raw");
  const raw = buildLiveDatabase(table, MOUNT, rows);
  assert.equal(raw.properties.tags.type, "text");
  assert.equal(raw.properties.status.type, "text");
  assert.equal(buildLivePage(rows[0], table, raw, MOUNT).properties.tags, '["red", "blue"]');
  for (const name of ["labels", "priority", "flags"]) {
    assert.equal(raw.properties[name].type, name === "priority" ? "select" : "multi_select");
    assert.deepEqual(raw.properties[name], smart.properties[name]);
  }
});

test("each subscriber gets one reload per connection mode flip", async (t) => {
  const adapter = new LiveMountAdapter(DATABASE_ID);
  const first: string[] = [];
  const second: string[] = [];
  t.after(adapter.subscribe(event => first.push(event.type)));
  t.after(adapter.subscribe(event => second.push(event.type)));
  t.after(() => columnViewStore.setAsText(DATABASE_ID, "tags", false));
  t.after(() => columnViewStore.setMode("baas:other:tickets", "raw"));

  columnViewStore.setAsText(DATABASE_ID, "tags", true);
  columnViewStore.setMode("baas:other:tickets", "smart");
  await Promise.resolve();
  assert.deepEqual(first, []);
  assert.deepEqual(second, []);

  columnViewStore.setMode("baas:db-1:orders", "raw");
  await Promise.resolve();
  assert.deepEqual(first, ["state-replaced"]);
  assert.deepEqual(second, first);
  columnViewStore.setMode(DATABASE_ID, "smart");
  await Promise.resolve();
  assert.deepEqual(first, ["state-replaced", "state-replaced"]);
  assert.deepEqual(second, first);
});
