/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   sqlite-year.test.ts                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 02:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 02:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import {
  columnToolFor,
  resolveColumnTool,
  TOOL,
} from "../../src/shared/notion-database-sys/src/store/live/columnTool.ts";
import { mapLiveColumn } from "../../src/shared/notion-database-sys/src/store/live/liveSchemaMapper.ts";
import type { LiveColumnSchema } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";
import { encodeLiveValue } from "../../src/shared/notion-database-sys/src/store/live/liveValueCodec.ts";
import {
  commitNumberText,
  isDeclaredYear,
  numberRuleOf,
  usesNumberEditor,
} from "../../src/shared/notion-database-sys/src/store/live/numberCellEdit.ts";

const col = (overrides: Partial<LiveColumnSchema>): LiveColumnSchema => ({
  name: "y",
  native_type: "text",
  normalized_type: "text",
  nullable: true,
  default: null,
  enum_values: null,
  references: null,
  inferred: false,
  ...overrides,
});

const sqliteYearCol = col({
  name: "y",
  native_type: "YEAR",
  normalized_type: "unknown",
  contract: { family: "year", affinity: "numeric" },
});

const mysqlYearCol = col({
  name: "y",
  native_type: "YEAR",
  normalized_type: "unknown",
  contract: { family: "year" },
});

const sqliteBlobCol = col({
  name: "b",
  native_type: "BLOB",
  normalized_type: "binary",
  contract: { family: "binary", affinity: "blob" },
});

const sqliteUnknownCol = col({
  name: "custom",
  native_type: "CUSTOM_TYPE",
  normalized_type: "unknown",
  contract: { family: "unknown", affinity: "numeric" },
});

test("SQLite YEAR and advisory unknown map to editable text; MySQL YEAR stays number; BLOB stays id", () => {
  const sqliteProp = mapLiveColumn(sqliteYearCol, "db-1");
  assert.notEqual(sqliteProp.type, "id");
  assert.notEqual(sqliteProp.type, "number");
  assert.equal(sqliteProp.type, "text");

  const unknownProp = mapLiveColumn(sqliteUnknownCol, "db-1");
  assert.equal(unknownProp.type, "text");

  const mysqlProp = mapLiveColumn(mysqlYearCol, "db-1");
  assert.equal(mysqlProp.type, "number");
  const mysqlTool = resolveColumnTool(mysqlProp, { mode: "raw" });
  assert.ok(mysqlTool);
  assert.equal(mysqlTool.kind, TOOL.year);
  assert.equal(isDeclaredYear(mysqlTool), true);

  const blobProp = mapLiveColumn(sqliteBlobCol, "db-1");
  assert.equal(blobProp.type, "id");
});

test("SQLite YEAR edits as plain text in raw mode and engages year stepper only for year/blank cells in smart mode", () => {
  const sqliteProp = mapLiveColumn(sqliteYearCol, "db-1");

  const rawTool = columnToolFor(sqliteProp, { mode: "raw", asText: new Set() });
  assert.ok(rawTool);
  assert.equal(rawTool.kind, TOOL.text);
  assert.equal(usesNumberEditor(sqliteProp.type, rawTool, 2024), false);
  assert.equal(usesNumberEditor(sqliteProp.type, rawTool, "MMXXIV"), false);

  const smartTool = columnToolFor(sqliteProp, { mode: "smart", asText: new Set() });
  assert.ok(smartTool);
  assert.equal(smartTool.kind, TOOL.year);
  assert.equal(smartTool.advisory, true);
  assert.equal(isDeclaredYear(smartTool), false);
  assert.deepEqual(numberRuleOf(smartTool, true), { scale: 0, min: null, max: null, nullable: true });

  assert.equal(usesNumberEditor(sqliteProp.type, smartTool, 2024), true);
  assert.equal(usesNumberEditor(sqliteProp.type, smartTool, "2024"), true);
  assert.equal(usesNumberEditor(sqliteProp.type, smartTool, "MMXXIV"), false);
  assert.equal(usesNumberEditor(sqliteProp.type, smartTool, null), true);

  assert.deepEqual(commitNumberText("2025", "2024", smartTool, true), { kind: "write", value: "2025" });
  assert.deepEqual(commitNumberText("MMXXV", "MMXXIV", smartTool, true), { kind: "write", value: "MMXXV" });
});

test("encodeLiveValue sends edited advisory year cell as a string", () => {
  const sqliteProp = mapLiveColumn(sqliteYearCol, "db-1");
  const encoded = encodeLiveValue("2025", sqliteProp, sqliteYearCol);
  assert.equal(typeof encoded, "string");
  assert.equal(encoded, "2025");
  assert.equal(encodeLiveValue("MMXXIV", sqliteProp, sqliteYearCol), "MMXXIV");
});
