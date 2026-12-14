/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   text-cells.test.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 02:34:41 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 02:34:41 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import {
  columnToolFor,
  describeColumnTool,
  TOOL,
} from "../../src/shared/notion-database-sys/src/store/live/columnTool.ts";
import {
  isJsonCellReadOnly,
  validateJsonCellText,
} from "../../src/shared/notion-database-sys/src/store/live/jsonCellEdit.ts";
import {
  encodeLiveCellData,
  selectReturnedColumnsToApply,
} from "../../src/shared/notion-database-sys/src/store/live/liveCellWrites.ts";
import { mapLiveColumn } from "../../src/shared/notion-database-sys/src/store/live/liveSchemaMapper.ts";
import type {
  LiveColumnSchema,
  LiveSchemaResponse,
  LiveTableSchema,
} from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";
import {
  decodeLiveValue,
  encodeLiveValue,
} from "../../src/shared/notion-database-sys/src/store/live/liveValueCodec.ts";
import { setLiveWriteNotifier } from "../../src/shared/notion-database-sys/src/store/live/liveNotice.ts";
import { LiveWritePublisher } from "../../src/shared/notion-database-sys/src/store/live/liveWritePublisher.ts";
import { LiveWriteQueue, type LiveWriteEntry } from "../../src/shared/notion-database-sys/src/store/live/liveWriteQueue.ts";

const MOUNT = { dbId: "db-1", table: "items" };

const col = (overrides: Partial<LiveColumnSchema>): LiveColumnSchema => ({
  name: "c",
  native_type: "text",
  normalized_type: "text",
  nullable: true,
  default: null,
  enum_values: null,
  references: null,
  inferred: false,
  ...overrides,
});

test("mapper: text_input boolean and non-inferred json map to text; mixed/inferred/unannotated stay id", () => {
  const unknownCol = (overrides: Partial<LiveColumnSchema>) =>
    col({ name: "ip", native_type: "inet", normalized_type: "unknown", ...overrides });

  assert.equal(mapLiveColumn(unknownCol({ contract: { family: "network", text_input: true } }), "db-1").type, "text");
  assert.equal(mapLiveColumn(unknownCol({ contract: { family: "network" } }), "db-1").type, "id");
  assert.equal(mapLiveColumn(unknownCol({ contract: { family: "network", modifiers: ["text_input"] } }), "db-1").type, "id");
  assert.equal(mapLiveColumn(unknownCol({ contract: { family: "network", text_input: "true" as unknown as boolean } }), "db-1").type, "id");
  assert.equal(mapLiveColumn(unknownCol({ contract: { family: "network", text_input: false } }), "db-1").type, "id");
  assert.equal(mapLiveColumn(unknownCol({ inferred: true, contract: { family: "network", text_input: true } }), "db-1").type, "id");
  assert.equal(mapLiveColumn(col({ name: "doc", native_type: "jsonb", normalized_type: "json", contract: { family: "json" } }), "db-1").type, "text");
  assert.equal(mapLiveColumn(col({ name: "doc", native_type: "jsonb", normalized_type: "json", inferred: true, contract: { family: "json" } }), "db-1").type, "id");

  for (const normalized_type of ["interval", "unknown", "geometry"] as const) {
    assert.equal(mapLiveColumn(col({
      name: `col_${normalized_type}`, native_type: normalized_type, normalized_type, contract: { family: "unknown", text_input: true },
    }), "db-1").type, "text");
  }
});

test("columnTool: text_input uses plain text in raw and smart modes; notes appear per column", () => {
  const moneyCol = col({
    name: "price",
    native_type: "money",
    normalized_type: "unknown",
    contract: { family: "money", text_input: true },
  });
  const tsCol = col({
    name: "lexemes",
    native_type: "tsvector",
    normalized_type: "unknown",
    contract: { family: "text_search", text_input: true },
  });
  const jsonNativeCol = col({
    name: "raw_json",
    native_type: "json",
    normalized_type: "json",
    contract: { family: "json" },
  });
  const jsonbCol = col({
    name: "bin_json",
    native_type: "jsonb",
    normalized_type: "json",
    contract: { family: "json" },
  });

  for (const column of [moneyCol, tsCol]) {
    const prop = mapLiveColumn(column, "db-1");
    for (const mode of ["raw", "smart"] as const) {
      const tool = columnToolFor(prop, { mode, asText: new Set() });
      assert.ok(tool);
      assert.equal(tool.kind, TOOL.text);
      assert.equal(tool.readOnly, false);
    }
  }

  const moneyTool = columnToolFor(mapLiveColumn(moneyCol, "db-1"), { mode: "raw", asText: new Set() });
  const tsTool = columnToolFor(mapLiveColumn(tsCol, "db-1"), { mode: "raw", asText: new Set() });
  const jsonTool = columnToolFor(mapLiveColumn(jsonNativeCol, "db-1"), { mode: "raw", asText: new Set() });
  const jsonbTool = columnToolFor(mapLiveColumn(jsonbCol, "db-1"), { mode: "raw", asText: new Set() });
  assert.ok(moneyTool && tsTool && jsonTool && jsonbTool);

  assert.match(describeColumnTool(moneyTool), /The server formats and rounds the amount\./);
  assert.match(describeColumnTool(tsTool), /Stored as written lexemes\./);
  assert.match(
    describeColumnTool(jsonTool),
    /Saving rewrites this value: key order, spacing and duplicate keys are not kept\./,
  );
  assert.doesNotMatch(describeColumnTool(jsonbTool), /Saving rewrites this value/);
});

test("JSON commit: parses valid JSON, refuses invalid JSON, maps empty to null, locks unsafe integers", () => {
  const jsonCol = col({
    name: "doc",
    native_type: "jsonb",
    normalized_type: "json",
    contract: { family: "json" },
  });
  const jsonProp = mapLiveColumn(jsonCol, "db-1");
  const table: LiveTableSchema = {
    name: "items",
    primary_key: ["id"],
    columns: [col({ name: "id", native_type: "int", normalized_type: "integer", nullable: false }), jsonCol],
  };

  assert.deepEqual(encodeLiveValue('{"a":1}', jsonProp, jsonCol), { a: 1 });
  assert.deepEqual(encodeLiveValue("[1,2]", jsonProp, jsonCol), [1, 2]);
  assert.equal(encodeLiveValue('"x"', jsonProp, jsonCol), "x");
  assert.equal(encodeLiveValue("", jsonProp, jsonCol), null);
  assert.equal(encodeLiveValue("x", jsonProp, jsonCol), undefined);
  assert.deepEqual(encodeLiveCellData("db-1", table, { doc: "x" }), {});

  assert.equal(validateJsonCellText('{"a":1}'), null);
  assert.equal(validateJsonCellText(""), null);
  const err = validateJsonCellText("x");
  assert.ok(err && err.startsWith("Not valid JSON: "));

  assert.equal(decodeLiveValue("x", jsonProp, jsonCol, MOUNT), '"x"');

  assert.equal(isJsonCellReadOnly(9007199254740993), true);
  assert.equal(isJsonCellReadOnly("9007199254740993"), true);
  assert.equal(isJsonCellReadOnly('{"n":9007199254740993}'), true);
  assert.equal(isJsonCellReadOnly('{"n":"9007199254740993"}'), false);
  assert.equal(isJsonCellReadOnly('{"n":42}'), false);
});

test("encode for a text_input column sends the string unchanged (no trim, no parse)", () => {
  const moneyCol = col({
    name: "price",
    native_type: "money",
    normalized_type: "unknown",
    contract: { family: "money", text_input: true },
  });
  const prop = mapLiveColumn(moneyCol, "db-1");
  assert.equal(encodeLiveValue("  12.345  ", prop, moneyCol), "  12.345  ");
  assert.equal(encodeLiveValue('{"a":1}', prop, moneyCol), '{"a":1}');
});

async function runMoneyCellWrite(
  typed: string,
  replies: Array<{ status: number; body: unknown }>,
) {
  const moneyCol = col({ name: "price", native_type: "money", normalized_type: "unknown", contract: { family: "money", text_input: true } });
  const schema: LiveSchemaResponse = {
    dbId: "db-1", engine: "postgresql", capabilities: { transactions: true },
    tables: [{ name: "items", primary_key: ["id"], columns: [col({ name: "id", native_type: "int", normalized_type: "integer", nullable: false }), moneyCol] }],
  };
  const storage = new Map<string, string>();
  const queue = new LiveWriteQueue("baas:db-1:items", {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => { storage.set(key, value); },
  });
  const events: Array<{ type: string; pageId?: string; changes?: Record<string, unknown> }> = [];
  const notices: string[] = [];
  setLiveWriteNotifier(({ message }) => { notices.push(message); });
  const publisher = new LiveWritePublisher({
    mount: MOUNT, queue, getSchema: async () => schema,
    emit: (event) => events.push(event as { type: string; pageId?: string; changes?: Record<string, unknown> }),
  });
  const prevFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    const next = replies.shift() ?? { status: 500, body: {} };
    return { status: next.status, text: async () => JSON.stringify(next.body) };
  }) as unknown as typeof fetch;
  try {
    queue.enqueueCell("items", "1", { price: typed });
    await publisher.drain();
  } finally {
    publisher.stop();
    setLiveWriteNotifier(null);
    globalThis.fetch = prevFetch;
  }
  return { queue, events, notices };
}

test("successful cell update applies the returned row (e.g. money rounding)", async () => {
  const { queue, events } = await runMoneyCellWrite("12.345", [
    { status: 200, body: { rows: [{ id: 1, price: "$12.35" }], affected_rows: 1 } },
  ]);
  assert.equal(queue.size(), 0);
  const changed = events.find((event) => event.type === "page-changed");
  assert.ok(changed);
  assert.equal(changed.pageId, "baas:db-1:items:1");
  assert.equal(changed.changes?.price, "$12.35");
});

test("refused save (409) resets row to previous value and emits notice with router message and typed text", async () => {
  const { queue, events, notices } = await runMoneyCellWrite("bad", [
    { status: 409, body: { message: 'invalid input syntax for type money: "bad"' } },
    { status: 200, body: { rows: [{ id: 1, price: "$12.00" }], affected_rows: 1 } },
  ]);
  assert.equal(queue.size(), 0);
  const changed = events.find((event) => event.type === "page-changed");
  assert.ok(changed);
  assert.equal(changed.changes?.price, "$12.00");
  assert.equal(notices.length, 1);
  assert.match(notices[0], /invalid input syntax for type money: "bad"/);
  assert.match(notices[0], /You typed: bad/);
});

test("selectReturnedColumnsToApply: scopes to edited columns and yields to newer pending edits on same pk", () => {
  const row = { id: 1, price: "$12.35", note: "old note" };
  const cellEntry = (id: string, pk: string, data: Record<string, unknown>): LiveWriteEntry => ({
    id, kind: "cell", databaseId: "baas:db-1:items", table: "items", pk, data,
  });

  // (a) edit of price with no pending entry -> only price applied (note omitted)
  assert.deepEqual(
    selectReturnedColumnsToApply(row, ["price"], [], "items", "1"),
    ["price"],
  );
  // (b) pending entry on the same pk for price -> nothing applied
  assert.deepEqual(
    selectReturnedColumnsToApply(row, ["price"], [cellEntry("e2", "1", { price: "99" })], "items", "1"),
    [],
  );
  // (c) pending entry on the same pk for another column note -> price applied, note untouched
  assert.deepEqual(
    selectReturnedColumnsToApply(row, ["price"], [cellEntry("e2", "1", { note: "new note" })], "items", "1"),
    ["price"],
  );
  // (d) pending entry for the same column on a different pk -> price applied
  assert.deepEqual(
    selectReturnedColumnsToApply(row, ["price"], [cellEntry("e2", "2", { price: "99" })], "items", "1"),
    ["price"],
  );
});
