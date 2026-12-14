/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-select-create.test.ts                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/09 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/09 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { mapLiveColumn } from "../../src/shared/notion-database-sys/src/store/live/liveSchemaMapper.ts";
import { liveSelectCreate } from "../../src/shared/notion-database-sys/src/store/live/liveSelectCreate.ts";
import { promoteTagColumns } from "../../src/shared/notion-database-sys/src/store/live/liveTagColumns.ts";
import type { LiveColumnSchema } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";

const databaseId = "baas:shop:orders";
const column: LiveColumnSchema = {
  name: "tags",
  native_type: "text",
  normalized_type: "text",
  nullable: true,
  default: null,
  enum_values: null,
  references: null,
  inferred: false,
};

test("local selects keep generated option ids", () => {
  assert.equal(liveSelectCreate({ id: "tags", name: "Tags", type: "select" }, "shop"), "local");
});

test("a named PostgreSQL enum without a contract is closed", () => {
  const property = mapLiveColumn({
    ...column,
    native_type: "order_status",
    normalized_type: "enum",
    enum_values: ["pending", "paid"],
  }, "shop");
  assert.equal(liveSelectCreate(property, databaseId), "closed");
});

test("MySQL SET is closed", () => {
  const property = mapLiveColumn({ ...column, native_type: "set('a','b')" }, "shop");
  assert.equal(liveSelectCreate(property, databaseId), "closed");
});

test("PostgreSQL text arrays are open", () => {
  const property = mapLiveColumn({ ...column, native_type: "text[]", normalized_type: "array" }, "shop");
  assert.equal(liveSelectCreate(property, databaseId), "open");
});

test("text promoted to tags remains open with populated options", () => {
  const properties = { tags: mapLiveColumn(column, "shop") };
  promoteTagColumns(properties, [{ tags: '["a","b"]' }]);
  assert.equal(properties.tags.type, "multi_select");
  assert.equal(liveSelectCreate(properties.tags, databaseId), "open");
});
