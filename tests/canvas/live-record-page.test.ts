/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-record-page.test.ts                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/12 01:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 01:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import { test } from "node:test";
import { formatEditedLabel } from "../../src/entities/page/model/editedAge.ts";
import { recordDateTool } from "../../src/shared/notion-database-sys/src/store/live/columnTool.ts";
import { RAW_COLUMN_VIEW } from "../../src/shared/notion-database-sys/src/store/live/columnViewStore.ts";
import { readRecordRelations, recordRelationIds } from "../../src/shared/notion-database-sys/src/store/live/liveRecordRelations.ts";
import { buildLiveDatabase, buildLivePage } from "../../src/shared/notion-database-sys/src/store/live/liveStateBuilder.ts";
import type { LiveColumnSchema, LiveSchemaResponse } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";
import {
  commitTemporal, readTemporalCellForTool, temporalKindOf, usesTemporalEditor,
} from "../../src/shared/notion-database-sys/src/store/live/temporalCellEdit.ts";

function column(name: string, overrides: Partial<LiveColumnSchema> = {}): LiveColumnSchema {
  return {
    name, native_type: "INTEGER", normalized_type: "integer", nullable: false,
    default: null, enum_values: null, references: null, inferred: false, ...overrides,
  };
}

const references = { table: "country", column: "country_id" };
const text = { native_type: "TEXT", normalized_type: "text" } as const;
const schema: LiveSchemaResponse = {
  dbId: "sakila", engine: "sqlite", capabilities: null,
  tables: [
    {
      name: "city", primary_key: ["city_id"],
      columns: [
        column("city_id"), column("city", text), column("country_id", { references }),
        column("other", { references }), column("duplicate", { references }),
        column("last_update", { native_type: "TIMESTAMP", normalized_type: "datetime" }),
        column("day", { native_type: "DATE", normalized_type: "date" }),
      ],
    },
    { name: "country", primary_key: ["country_id"], columns: [column("country_id"), column("country", text)] },
  ],
};
const mount = { dbId: "sakila", table: "city" };
const timestamp = "2020-12-23 07:12:17";
const row = { city_id: 300, city: "Lethbridge", country_id: 20, other: 31, duplicate: 20, last_update: timestamp };
const database = buildLiveDatabase(schema.tables[0], mount, [row]);
const page = buildLivePage(row, schema.tables[0], database, mount);

test("opening a city batches only missing country keys and retains the target row for navigation", async () => {
  const calls: unknown[] = [];
  const reader = {
    schema: async () => schema,
    rows: async (...args: unknown[]) => {
      calls.push(args);
      return { rows: [{ country_id: 20, country: "Canada" }, { country_id: 31, country: "China" }] };
    },
  };
  const ids = recordRelationIds(page, database);
  assert.deepEqual(ids, ["baas:sakila:country:20", "baas:sakila:country:31"]);
  const related = await readRecordRelations(ids, {}, reader);
  assert.deepEqual(calls, [["sakila", "country", { filter: { country_id: { $in: [20, 31] } }, limit: 2 }]]);
  const canada = related["baas:sakila:country:20"];
  assert.equal(canada.page.properties[canada.database.titlePropertyId], "Canada");
  const loaded = Object.fromEntries(Object.entries(related).map(([id, record]) => [id, record.page]));
  assert.deepEqual(await readRecordRelations(ids, loaded, reader), {});
  assert.equal(calls.length, 1);
});

test("the record panel retains timestamp precision and storage shape, and dates stay day-only", () => {
  const prop = database.properties.last_update;
  for (const typeContract of [undefined, { family: "datetime", affinity: "numeric" } as const]) {
    const tool = recordDateTool({ ...prop, typeContract }, RAW_COLUMN_VIEW);
    assert.equal(temporalKindOf(tool), "datetime");
    assert.ok(usesTemporalEditor(prop.type, tool, timestamp));
    const cell = readTemporalCellForTool(timestamp, tool);
    assert.ok(cell);
    assert.equal(cell.fields.hour, 7);
    assert.deepEqual(commitTemporal(cell, { ...cell.fields, minute: 13 }, timestamp),
      { kind: "write", value: "2020-12-23 07:13:17" });
  }
  assert.equal(temporalKindOf(recordDateTool(database.properties.day, RAW_COLUMN_VIEW)), "date");
  const zoned = { ...prop, typeContract: { family: "datetime_tz" } };
  assert.equal(recordDateTool(zoned, RAW_COLUMN_VIEW)?.family, "datetime_tz");
});

test("a missing edit time ignores last_update while ordinary page ages remain visible", () => {
  const now = Date.parse("2026-12-14T12:00:00Z");
  assert.equal(formatEditedLabel(page.updatedAt, now), "");
  assert.equal(formatEditedLabel(undefined, now), "");
  assert.equal(formatEditedLabel("2026-12-12T12:00:00Z", now), "Edited 2 days ago");
});
