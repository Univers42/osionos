/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   column-tool.test.ts                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/09 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/09 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import {
  cachedColumnHints, columnToolBadge, columnToolFor, columnTools, describeColumnTool,
  FAMILIES, offersTextToggle, resolveColumnTool, TOOL,
  type FamilyName, type ToolKind, type ToolView,
} from "../../src/shared/notion-database-sys/src/store/live/columnTool.ts";
import { mapLiveColumn, mapLiveTable } from "../../src/shared/notion-database-sys/src/store/live/liveSchemaMapper.ts";
import { commitNumberText } from "../../src/shared/notion-database-sys/src/store/live/numberCellEdit.ts";
import { textCapOf } from "../../src/shared/notion-database-sys/src/store/live/textCap.ts";
import type { LiveColumnSchema } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";

type Contract = NonNullable<LiveColumnSchema["contract"]>;
const raw = { mode: "raw" } as const;
const varchar = { family: "text", affinity: "text", max_chars: 40, loose: true } as const;

const liveColumn = (overrides: Partial<LiveColumnSchema>): LiveColumnSchema => ({
  name: "id", native_type: "integer", normalized_type: "integer", nullable: false,
  default: null, enum_values: null, references: null, inferred: false, ...overrides,
});

function resolve(typeContract: Contract, view: ToolView = raw) {
  const tool = resolveColumnTool({ typeContract }, view);
  assert.ok(tool);
  return tool;
}

test("family ids match the router", () => {
  assert.deepEqual(FAMILIES, [
    "unknown", "text", "integer", "float", "decimal", "money", "boolean", "date",
    "time", "datetime", "datetime_tz", "year", "interval", "json", "xml", "uuid",
    "objectid", "enum", "set", "array", "binary", "bits", "geometry", "network",
    "range", "text_search", "vector", "composite", "collection",
  ]);
});

test("each declared family selects its editor", () => {
  const expected: Record<FamilyName, ToolKind> = {
    unknown: TOOL.text, text: TOOL.text, integer: TOOL.integer, float: TOOL.float,
    decimal: TOOL.decimal, money: TOOL.decimal, boolean: TOOL.toggle, date: TOOL.date,
    time: TOOL.time, datetime: TOOL.datetime, datetime_tz: TOOL.datetime, year: TOOL.year,
    interval: TOOL.text, json: TOOL.json, xml: TOOL.text, uuid: TOOL.text, objectid: TOOL.text,
    enum: TOOL.choice, set: TOOL.choice, array: TOOL.json, binary: TOOL.opaque, bits: TOOL.text,
    geometry: TOOL.opaque, network: TOOL.text, range: TOOL.text, text_search: TOOL.opaque,
    vector: TOOL.opaque, composite: TOOL.text, collection: TOOL.opaque,
  };
  for (const family of FAMILIES) {
    const tool = resolve({ family });
    assert.equal(tool.family, family);
    assert.equal(tool.kind, expected[family], family);
    assert.equal(tool.readOnly, expected[family] === TOOL.opaque);
  }
});

test("missing and unfamiliar contracts have distinct fallbacks", () => {
  assert.equal(resolveColumnTool({ nativeType: "TEXT" }, raw), null);
  const tool = resolve({ family: "hyperloglog" });
  assert.equal(tool.family, "unknown");
  assert.equal(tool.kind, TOOL.text);
  assert.equal(tool.declared, "");
});

test("varchar distinguishes declared and enforced lengths", () => {
  const tool = resolveColumnTool({ nativeType: " VARCHAR(40) ", typeContract: varchar }, raw);
  assert.ok(tool);
  assert.equal(tool.declared, "varchar(40)");
  assert.equal(tool.kind, TOOL.text);
  assert.equal(tool.maxChars, 40);
  assert.equal(tool.hardCap, false);
  assert.equal(describeColumnTool(tool), "Text, up to 40 characters (not enforced by the database)");
  const strict = resolve({ ...varchar, enforced: true });
  assert.equal(strict.hardCap, true);
  assert.equal(describeColumnTool(strict), "Text, up to 40 characters");
});

test("decimal preserves scale", () => {
  const tool = resolve({ family: "decimal", affinity: "numeric", precision: 10, scale: 2, loose: true });
  assert.deepEqual([tool.kind, tool.scale], [TOOL.decimal, 2]);
  assert.deepEqual([tool.min, tool.max], ["-99999999.99", "99999999.99"]);
  assert.equal(describeColumnTool(tool), "Decimal number, 2 decimals");
});

test("decimal bounds fill only missing limits for supported precision and scale", () => {
  const bounds = (options: Partial<Contract>) => {
    const { min, max } = resolve({ family: "decimal", ...options });
    return [min, max];
  };
  assert.deepEqual(bounds({ precision: 5, scale: 5 }), ["-0.99999", "0.99999"]);
  assert.deepEqual(bounds({ precision: 3, scale: 0 }), ["-999", "999"]);
  const limit = "9".repeat(35) + "." + "9".repeat(30);
  assert.deepEqual(bounds({ precision: 65, scale: 30 }), ["-" + limit, limit]);
  assert.deepEqual(bounds({ precision: 10, scale: 2, min: "0" }), ["0", "99999999.99"]);
  for (const options of [{ scale: 2 }, { precision: 5, scale: 7 }, { precision: 5, scale: -2 }]) {
    assert.deepEqual(bounds(options), [null, null]);
  }
});

test("rowid preserves exact signed 64-bit bounds", () => {
  const tool = resolve({
    family: "integer", affinity: "integer", loose: true, auto: "rowid",
    min: "-9223372036854775808", max: "9223372036854775807",
  });
  assert.equal(tool.kind, TOOL.integer);
  assert.equal(tool.scale, 0);
  assert.equal(tool.auto, true);
  assert.equal(tool.min, "-9223372036854775808");
  assert.equal(tool.max, "9223372036854775807");
  assert.equal(describeColumnTool(tool), "Whole number, filled in by the database");
});

test("STRING warns about numeric affinity", () => {
  const tool = resolveColumnTool({
    nativeType: "STRING", typeContract: { family: "text", affinity: "numeric", loose: true },
  }, raw);
  assert.ok(tool);
  assert.equal(tool.kind, TOOL.text);
  assert.equal(tool.coerced, true);
  assert.equal(describeColumnTool(tool), "Text, stored as a number when it looks like one");
  assert.equal(resolve({ family: "text", affinity: "text" }).coerced, false);
});

test("opaque values stay read only even in text mode", () => {
  for (const asText of [false, true]) {
    const tool = resolve({ family: "binary", affinity: "blob" }, { mode: "smart", asText });
    assert.equal(tool.kind, TOOL.opaque);
    assert.equal(tool.readOnly, true);
  }
});

test("smart hints respect explicit text mode and memoise each view independently", () => {
  const property = { nativeType: "TEXT", typeContract: { family: "text" } };
  const smart = { mode: "smart", hint: "year" } as const;
  const plain = resolveColumnTool(property, { mode: "raw", hint: "year" });
  const year = resolveColumnTool(property, smart);
  const text = resolveColumnTool(property, { ...smart, asText: true });
  assert.equal(plain?.kind, TOOL.text);
  assert.equal(plain?.hinted, false);
  assert.equal(year?.kind, TOOL.year);
  assert.equal(year?.family, "text");
  assert.equal(year?.hinted, true);
  assert.equal(text?.kind, TOOL.text);
  assert.equal(text?.hinted, false);
  assert.equal(text?.shownAsText, true);
  assert.equal(offersTextToggle({ type: "text" }, plain, false), false);
  assert.equal(offersTextToggle({ type: "text" }, year, false), true);
  assert.equal(offersTextToggle({ type: "text" }, text, true), true);
  assert.ok(Object.isFrozen(year));
  assert.notEqual(plain, year);
  assert.equal(resolveColumnTool(property, { ...smart }), year);
  const date = resolveColumnTool(property, { ...smart, hint: "date" });
  assert.notEqual(date, year);
  assert.equal(date?.kind, TOOL.date);
});

test("Show as text respects loose numbers and excludes relations", () => {
  const view = { ...raw, asText: true };
  const numeric = { family: "decimal", affinity: "numeric", loose: true } as const;
  const loose = resolve(numeric, view);
  const strict = resolve({ family: "integer" }, view);
  assert.deepEqual(commitNumberText("abc", 1, loose, false), { kind: "write", value: "abc" });
  assert.deepEqual(commitNumberText(" 012 ", 1, loose, false), { kind: "write", value: " 012 " });
  const refused = { kind: "refused", reason: "not_a_number" };
  assert.deepEqual(commitNumberText("abc", 1, strict, false), refused);
  assert.deepEqual(commitNumberText("abc", 1, resolve(numeric), false), refused);
  assert.equal(offersTextToggle({ type: "number" }, strict, true), true);
  assert.equal(offersTextToggle({ type: "relation" }, resolve(numeric), false), false);
});

test("smart hints leave boolean, date and binary tools alone", () => {
  for (const family of ["boolean", "date", "binary"]) {
    const tool = resolve({ family }, { mode: "smart", hint: "year" });
    assert.equal(tool.hinted, false);
    assert.equal(tool.kind, resolve({ family }).kind);
  }
});

test("mapping preserves native type and only attaches a supplied contract", () => {
  const column = liveColumn({ name: "name", native_type: "VARCHAR(40)", normalized_type: "text" });
  const mapped = mapLiveColumn({ ...column, contract: varchar }, "db");
  assert.equal(mapped.nativeType, column.native_type);
  assert.equal(mapped.typeContract, varchar);
  const legacy = mapLiveColumn(column, "db");
  assert.equal(legacy.nativeType, column.native_type);
  assert.equal("typeContract" in legacy, false);
});

test("table tools retain declared labels and reuse equal views", () => {
  const column = liveColumn({ name: "count", native_type: "INTEGER" });
  const properties = {
    count: mapLiveColumn({ ...column, contract: { family: "integer", affinity: "integer" } }, "db"),
    binary: mapLiveColumn({ ...column, name: "binary", native_type: "BLOB", contract: { family: "binary" } }, "db"),
    text: mapLiveColumn({ ...column, name: "text", native_type: "TEXT", contract: { family: "text" } }, "db"),
    legacy: mapLiveColumn({ ...column, name: "legacy" }, "db"),
  };
  const asText = new Set(Object.keys(properties));
  const tools = columnTools(properties, { mode: "smart", asText });
  assert.equal(tools.size, 3);
  assert.equal(tools.has("legacy"), false);
  const count = tools.get("count");
  assert.ok(count);
  assert.equal(count.kind, TOOL.text);
  assert.equal(count.shownAsText, true);
  assert.equal(describeColumnTool(count), "Whole number, shown as text");
  assert.equal(tools.get("binary")?.kind, TOOL.opaque);
  assert.equal(tools.get("binary")?.shownAsText, false);
  assert.equal(tools.get("text")?.shownAsText, false);
  const again = columnTools(properties, { mode: "smart", asText: new Set(asText) });
  for (const [id, tool] of tools) assert.equal(again.get(id), tool);
});

test("smart tools show guesses while raw and Show as text keep the declared tool", () => {
  const properties = {
    amount: { id: "amount", name: "Amount", type: "text", nativeType: "TEXT", typeContract: { family: "text" } },
  } as const;
  const asText = new Set<string>();
  for (const [family, label] of [["integer", "Whole number"], ["year", "Year"], ["decimal", "Decimal number"]] as const) {
    const hints = new Map<string, FamilyName>([["amount", family]]);
    const smart = columnTools(properties, { mode: "smart", asText }, hints).get("amount");
    assert.ok(smart);
    assert.equal(smart.kind, TOOL[family]);
    assert.equal(smart.hinted, true);
    assert.equal(smart.family, "text");
    assert.equal(columnToolBadge(smart), `text · ${label.toLowerCase()}`);
    assert.equal(describeColumnTool(smart), `${label}, guessed from the values`);
    const declared = columnTools(properties, { mode: "raw", asText }, hints).get("amount");
    assert.ok(declared);
    assert.equal(declared.kind, TOOL.text);
    assert.equal(declared.hinted, false);
    assert.equal(columnToolBadge(declared), "text");
    assert.equal(describeColumnTool(declared), "Text");
    const plain = columnTools(properties, { mode: "smart", asText: new Set(["amount"]) }, hints);
    assert.equal(plain.get("amount")?.kind, TOOL.text);
  }
  assert.equal(columnToolBadge(resolve({ family: "text" }, { mode: "smart", hint: "year" })), "year");
});

test("identity, identity_always and unfamiliar auto values", () => {
  const identity = resolve({ family: "integer", auto: "identity" });
  assert.equal(identity.auto, true);
  assert.equal(identity.engineOnly, false);
  assert.equal(identity.readOnly, false);
  assert.match(describeColumnTool(identity), /filled in by the database$/);

  const always = resolve({ family: "integer", auto: "identity_always" });
  assert.equal(always.auto, true);
  assert.equal(always.engineOnly, true);
  assert.equal(always.readOnly, true);
  assert.equal(describeColumnTool(always), "Whole number, filled in by the database, cannot be changed");

  const unfamiliar = resolve({ family: "integer", auto: "something_new" } as unknown as Contract);
  assert.equal(unfamiliar.auto, false);
  assert.equal(unfamiliar.engineOnly, false);
});

function mapTitleTable(name: string, ...columns: LiveColumnSchema[]) {
  return mapLiveTable({ name, primary_key: ["id"], columns }, "db");
}

test("a capped varchar title gets the text cap its contract declares", () => {
  const { properties } = mapTitleTable("articles", liveColumn({}),
    liveColumn({ name: "title", native_type: "varchar(40)", normalized_type: "text", contract: { ...varchar, enforced: true } }),
  );
  const tool = columnTools(properties, { mode: "raw", asText: new Set() }).get("title");
  assert.ok(tool);
  assert.equal(tool.kind, TOOL.text);
  assert.equal(tool.readOnly, false);
  assert.deepEqual(textCapOf(tool), { max: 40, hard: true });
});

test("an identity-always primary key picked as title is read only", () => {
  const { properties, titlePropertyId } = mapTitleTable("counters",
    liveColumn({ contract: { family: "integer", affinity: "integer", auto: "identity_always" } }),
    liveColumn({ name: "value" }),
  );
  assert.equal(titlePropertyId, "id");
  const tool = columnTools(properties, { mode: "raw", asText: new Set() }).get("id");
  assert.ok(tool);
  assert.equal(tool.engineOnly, true);
  assert.equal(tool.readOnly, true);
});

test("a plain text title has no tool: editable and uncapped", () => {
  const name = liveColumn({ name: "name", native_type: "text", normalized_type: "text" });
  const { properties } = mapTitleTable("notes", liveColumn({}), name);
  const tools = columnTools(properties, { mode: "raw", asText: new Set() });
  assert.equal(tools.has("name"), false);
  assert.equal(textCapOf(tools.get("name")), null);
});

test("columnToolFor matches the grid tool using cached hints in Smart, Raw, and Show as text", () => {
  const properties = {
    year: { id: "year", name: "Year", type: "text", nativeType: "TEXT", typeContract: { family: "text" } },
  } as const;
  const hints = new Map<string, FamilyName>([["year", "year"]]);
  const smartView = { mode: "smart", asText: new Set<string>() } as const;
  const gridSmart = columnTools(properties, smartView, hints).get("year");
  const screenSmart = columnToolFor(properties.year, smartView, cachedColumnHints(properties));
  assert.ok(gridSmart);
  assert.equal(screenSmart, gridSmart);
  assert.equal(screenSmart?.hinted, true);
  assert.equal(screenSmart?.kind, TOOL.year);

  const rawView = { mode: "raw", asText: new Set<string>() } as const;
  const gridRaw = columnTools(properties, rawView, hints).get("year");
  const screenRaw = columnToolFor(properties.year, rawView, cachedColumnHints(properties));
  assert.equal(screenRaw, gridRaw);
  assert.equal(screenRaw?.kind, TOOL.text);
  assert.equal(screenRaw?.hinted, false);

  const asTextView = { mode: "smart", asText: new Set(["year"]) } as const;
  const gridAsText = columnTools(properties, asTextView, hints).get("year");
  const screenAsText = columnToolFor(properties.year, asTextView, cachedColumnHints(properties));
  assert.equal(screenAsText, gridAsText);
  assert.equal(screenAsText?.kind, TOOL.text);
  assert.equal(screenAsText?.shownAsText, true);
  assert.equal(screenAsText?.hinted, false);
  assert.equal(offersTextToggle(properties.year, screenAsText ?? null, true), true);
});
