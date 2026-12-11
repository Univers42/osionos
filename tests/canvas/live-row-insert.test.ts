// Which attached tables take a one-click empty row, and how typed text becomes an insert value.
import assert from "node:assert/strict";
import test from "node:test";

import {
  liveInsertColumns,
  liveInsertRequiresValue,
  liveInsertValue,
  liveTableTakesEmptyRow,
} from "../../src/shared/notion-database-sys/src/store/live/liveRowInsert.ts";
import type { LiveColumnSchema, LiveTableSchema } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";

function column(name: string, over: Partial<LiveColumnSchema> = {}): LiveColumnSchema {
  return { name, native_type: "text", normalized_type: "text", nullable: true, default: null, enum_values: null, references: null, inferred: false, ...over };
}
const table = (columns: LiveColumnSchema[]): LiveTableSchema => ({ name: "t", primary_key: ["id"], columns });

test("a key the engine generates and nullable columns take an empty row", () => {
  const serial = table([column("id", { normalized_type: "integer", nullable: false, default: "nextval('t_id_seq')" }), column("note")]);
  assert.equal(liveTableTakesEmptyRow(serial), true);
});

test("a required column without a default asks for a value", () => {
  const typedKey = table([column("id", { normalized_type: "integer", nullable: false }), column("note")]);
  assert.equal(liveTableTakesEmptyRow(typedKey), false);
  assert.deepEqual(typedKey.columns.filter(liveInsertRequiresValue).map((c) => c.name), ["id"]);
});

test("sampled document fields are never required, and scope columns are not offered", () => {
  const documents = table([column("_id", { nullable: false, inferred: true }), column("name", { nullable: false, inferred: true }), column("owner_id", { nullable: false })]);
  assert.equal(liveTableTakesEmptyRow(documents), true);
  assert.deepEqual(liveInsertColumns(documents).map((c) => c.name), ["name"]);
});

test("typed text becomes the column's wire value, or an error the owner can act on", () => {
  assert.equal(liveInsertValue(column("n", { normalized_type: "integer" }), "42"), 42);
  assert.equal(liveInsertValue(column("b", { normalized_type: "boolean" }), "true"), true);
  assert.equal(liveInsertValue(column("big", { normalized_type: "bigint" }), "9007199254740993"), "9007199254740993");
  assert.deepEqual(liveInsertValue(column("j", { normalized_type: "json" }), '{"a":1}'), { a: 1 });
  assert.equal(liveInsertValue(column("d", { normalized_type: "date" }), "2026-12-11"), "2026-12-11");
  assert.throws(() => liveInsertValue(column("n", { normalized_type: "integer" }), "4.5"), /valid integer value for n/);
  assert.throws(() => liveInsertValue(column("a", { normalized_type: "array" }), '{"a":1}'), /valid array value for a/);
});
