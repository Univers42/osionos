/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-schema-mapper.test.ts                         :+:      :+:    :+:   */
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
  humanizeName,
  mapLiveTable,
  pickTitleColumn,
} from "../../src/shared/notion-database-sys/src/store/live/liveSchemaMapper.ts";
import type { LiveTableSchema } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";

// Handwritten fixtures matching the wire contract of GET /query/v1/:dbId/schema
// (data-plane-core schema.rs round-trip test shapes — no invented fields).
const col = (overrides: Record<string, unknown>) => ({
  native_type: "text",
  normalized_type: "text",
  nullable: true,
  default: null,
  enum_values: null,
  references: null,
  inferred: false,
  ...overrides,
}) as LiveTableSchema["columns"][number];

const PG_ORDERS: LiveTableSchema = {
  name: "orders",
  primary_key: ["id"],
  columns: [
    col({ name: "id", native_type: "uuid", normalized_type: "uuid", nullable: false }),
    col({ name: "label", native_type: "varchar(255)", normalized_type: "text", nullable: false }),
    col({
      name: "status",
      native_type: "order_status",
      normalized_type: "enum",
      nullable: false,
      enum_values: ["pending", "paid", "shipped", "cancelled"],
    }),
    col({
      name: "customer_id",
      native_type: "uuid",
      normalized_type: "uuid",
      references: { table: "customers", column: "id" },
    }),
    col({ name: "total", native_type: "numeric(10,2)", normalized_type: "decimal" }),
    col({ name: "paid", native_type: "boolean", normalized_type: "boolean" }),
    col({ name: "created_at", native_type: "timestamptz", normalized_type: "datetime" }),
    col({ name: "metadata", native_type: "jsonb", normalized_type: "json" }),
    col({ name: "owner_id", native_type: "uuid", normalized_type: "uuid", nullable: false }),
  ],
};

const MONGO_PRODUCTS: LiveTableSchema = {
  name: "products",
  primary_key: ["_id"],
  columns: [
    col({ name: "_id", native_type: "objectId", normalized_type: "objectid", nullable: false }),
    col({ name: "name", native_type: "string", normalized_type: "text", inferred: true }),
    col({ name: "qty", native_type: "int", normalized_type: "integer", inferred: true }),
    col({ name: "tenant_id", native_type: "string", normalized_type: "text", inferred: true }),
  ],
};

test("pg golden: title pick, enum→select, FK→relation, plumbing excluded", () => {
  const { properties, titlePropertyId } = mapLiveTable(PG_ORDERS, "db-1");

  assert.equal(titlePropertyId, "label"); // first title-named column (label)
  assert.equal(properties.label.type, "title");
  assert.equal(properties.owner_id, undefined); // platform plumbing hidden
  assert.equal(properties.id.type, "text"); // uuid → text
  assert.equal(properties.total.type, "number");
  assert.equal(properties.paid.type, "checkbox");
  assert.equal(properties.created_at.type, "date");
  assert.equal(properties.metadata.type, "text"); // non-inferred json → editable text

  const status = properties.status;
  assert.equal(status.type, "select");
  assert.deepEqual(status.options?.map((o) => o.id), ["pending", "paid", "shipped", "cancelled"]);
  assert.ok(status.options?.every((o) => o.id === o.value)); // stable ids = values

  const relation = properties.customer_id;
  assert.equal(relation.type, "relation");
  assert.equal(relation.relationConfig?.databaseId, "baas:db-1:customers");
  assert.equal(relation.relationConfig?.type, "one_way");

  // property ids are the column names (deterministic)
  assert.ok(Object.values(properties).every((property) => property.id in properties));
});

test("mongo golden: _id pk, inferred columns read-only, tenant_id excluded", () => {
  const { properties, titlePropertyId } = mapLiveTable(MONGO_PRODUCTS, "db-2");

  assert.equal(titlePropertyId, "name"); // named match wins even when inferred
  assert.equal(properties.name.type, "title");
  assert.equal(properties.tenant_id, undefined); // mongo plumbing hidden
  assert.equal(properties._id.type, "id"); // objectid → read-only presentation
  assert.equal(properties.qty.type, "id"); // inferred → read-only presentation
});

test("title fallback: first text column, else the primary key", () => {
  const noNamed: LiveTableSchema = {
    name: "events",
    primary_key: ["id"],
    columns: [
      col({ name: "id", native_type: "bigint", normalized_type: "integer", nullable: false }),
      col({ name: "payload", native_type: "text", normalized_type: "text" }),
    ],
  };
  assert.equal(pickTitleColumn(noNamed), "payload");

  const pkOnly: LiveTableSchema = {
    name: "counters",
    primary_key: ["id"],
    columns: [
      col({ name: "id", native_type: "bigint", normalized_type: "integer", nullable: false }),
      col({ name: "value", native_type: "bigint", normalized_type: "integer" }),
    ],
  };
  assert.equal(pickTitleColumn(pkOnly), "id");
  const mapped = mapLiveTable(pkOnly, "db-3");
  assert.equal(mapped.properties.id.type, "title"); // pk string-rendered as title
});

test("a varchar(40) title keeps nullable, nativeType and typeContract", () => {
  const varchar40 = { family: "text", affinity: "text", max_chars: 40, enforced: true, loose: true };
  const schema: LiveTableSchema = {
    name: "articles",
    primary_key: ["id"],
    columns: [
      col({ name: "id", native_type: "integer", normalized_type: "integer", nullable: false }),
      col({ name: "title", native_type: "varchar(40)", normalized_type: "text", nullable: false, contract: varchar40 }),
    ],
  };
  const { properties, titlePropertyId } = mapLiveTable(schema, "db-t");
  assert.equal(titlePropertyId, "title");
  const title = properties.title;
  assert.equal(title.type, "title");
  assert.equal(title.nullable, false);
  assert.equal(title.nativeType, "varchar(40)");
  assert.deepEqual(title.typeContract, varchar40);
});

test("an identity-always pk picked as title keeps its contract; a plain text title has none", () => {
  const identity = { family: "integer", affinity: "integer", auto: "identity_always" };
  const counters: LiveTableSchema = {
    name: "counters",
    primary_key: ["id"],
    columns: [
      col({ name: "id", native_type: "integer", normalized_type: "integer", nullable: false, contract: identity }),
      col({ name: "value", native_type: "integer", normalized_type: "integer" }),
    ],
  };
  const mapped = mapLiveTable(counters, "db-c");
  assert.equal(mapped.titlePropertyId, "id");
  assert.equal(mapped.properties.id.type, "title");
  assert.deepEqual(mapped.properties.id.typeContract, identity);

  const notes: LiveTableSchema = {
    name: "notes",
    primary_key: ["id"],
    columns: [
      col({ name: "id", native_type: "integer", normalized_type: "integer", nullable: false }),
      col({ name: "name", native_type: "text", normalized_type: "text" }),
    ],
  };
  const plain = mapLiveTable(notes, "db-n");
  assert.equal(plain.titlePropertyId, "name");
  assert.equal(plain.properties.name.type, "title");
  assert.equal(plain.properties.name.nativeType, "text");
  assert.equal("typeContract" in plain.properties.name, false);
});

test("humanizeName: snake/kebab/camel → Title Case", () => {
  assert.equal(humanizeName("order_items"), "Order Items");
  assert.equal(humanizeName("created-at"), "Created At");
  assert.equal(humanizeName("customerId"), "Customer Id");
});

test("G7 types: binary/interval/geometry/vector read-only, bigint a number, time text", () => {
  const wide: LiveTableSchema = {
    name: "wide",
    primary_key: ["id"],
    columns: [
      col({ name: "id", native_type: "bigint", normalized_type: "bigint", nullable: false }),
      col({ name: "label" }),
      col({ name: "blob", native_type: "bytea", normalized_type: "binary" }),
      col({ name: "span", native_type: "interval", normalized_type: "interval" }),
      col({ name: "spot", native_type: "geometry", normalized_type: "geometry" }),
      col({ name: "embedding", native_type: "vector", normalized_type: "vector" }),
      col({ name: "counter", native_type: "bigint", normalized_type: "bigint" }),
      col({ name: "opens_at", native_type: "time", normalized_type: "time" }),
    ],
  };
  const { properties } = mapLiveTable(wide, "db-7");
  for (const name of ["blob", "span", "spot", "embedding"]) {
    assert.equal(properties[name].type, "id", name);
  }
  assert.equal(properties.counter.type, "number"); // PG DDL creates UI numbers as bigint
  assert.equal(properties.opens_at.type, "text");
});

test("F1: non-inferred non-SQLite year maps to number; SQLite year maps to text; inferred and other unknown stay id", () => {
  const schema: LiveTableSchema = {
    name: "t_year",
    primary_key: ["id"],
    columns: [
      col({ name: "id", native_type: "int", normalized_type: "integer", nullable: false }),
      col({ name: "yr", native_type: "year", normalized_type: "unknown", contract: { family: "year" } }),
      col({ name: "yr_inferred", native_type: "year", normalized_type: "unknown", inferred: true, contract: { family: "year" } }),
      col({ name: "yr_sqlite", native_type: "year", normalized_type: "unknown", contract: { family: "year", affinity: "integer" } }),
      col({ name: "yr_nocontract", native_type: "year", normalized_type: "unknown" }),
      col({ name: "other_unknown", native_type: "tsvector", normalized_type: "unknown", contract: { family: "text_search" } }),
    ],
  };
  const { properties } = mapLiveTable(schema, "db-y");
  assert.equal(properties.yr.type, "number");
  assert.equal(properties.yr_inferred.type, "id");
  assert.equal(properties.yr_sqlite.type, "text");
  assert.equal(properties.yr_nocontract.type, "id");
  assert.equal(properties.other_unknown.type, "id");
});
