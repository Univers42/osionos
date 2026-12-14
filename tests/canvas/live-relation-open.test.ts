/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-relation-open.test.ts                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/12 01:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 01:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  initialPageOutcome,
  resolveOpenPage,
} from "../../src/shared/notion-database-sys/src/store/live/liveReadPlanning.ts";
import { buildLiveState } from "../../src/shared/notion-database-sys/src/store/live/liveStateBuilder.ts";
import type { LiveColumnSchema, LiveSchemaResponse } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";

const makeDatabase = (id: string, name: string) => ({
  id,
  name,
  titlePropertyId: "name",
  properties: { name: { id: "name", name: "name", type: "title" } },
}) as never;

const makePage = (id: string, databaseId: string, title: string) => ({
  id,
  databaseId,
  properties: { name: title },
  content: [],
}) as never;

test("a related live row not in state.pages is resolved by key with exactly one read", async () => {
  const targetId = "baas:db1:customers:1650";
  const dbId = "baas:db1:customers";
  const fetchedPage = makePage(targetId, dbId, "Acme Corp");
  const fetchedDb = makeDatabase(dbId, "customers");

  assert.equal(initialPageOutcome(targetId, {}, {}).status, "loading");

  let reads = 0;
  const outcome = await resolveOpenPage(targetId, {}, {}, async (id) => {
    reads += 1;
    assert.equal(id, targetId);
    return { page: fetchedPage, database: fetchedDb };
  });

  assert.equal(reads, 1);
  assert.equal(outcome.status, "ready");
  if (outcome.status === "ready") {
    assert.equal(outcome.page, fetchedPage);
    assert.equal(outcome.database, fetchedDb);
  }
});

test("a missing live row yields the 'no longer exists' outcome for its table", async () => {
  const targetId = "baas:db1:customers:9999";
  let reads = 0;
  const outcome = await resolveOpenPage(targetId, {}, {}, async () => {
    reads += 1;
    return null;
  });

  assert.equal(reads, 1);
  assert.deepEqual(outcome, { status: "missing", table: "customers" });
});

test("a non-live page id takes the old unavailable path with zero reads", async () => {
  const nonLiveId = "page-uuid-1234";
  assert.deepEqual(initialPageOutcome(nonLiveId, {}, {}), { status: "unavailable" });

  let reads = 0;
  const outcome = await resolveOpenPage(nonLiveId, {}, {}, async () => {
    reads += 1;
    return null;
  });

  assert.equal(reads, 0);
  assert.deepEqual(outcome, { status: "unavailable" });
});

test("an already-loaded page resolves immediately with zero reads", async () => {
  const targetId = "baas:db1:customers:7";
  const dbId = "baas:db1:customers";
  const page = makePage(targetId, dbId, "Preloaded");
  const database = makeDatabase(dbId, "customers");

  let reads = 0;
  const outcome = await resolveOpenPage(
    targetId,
    { [targetId]: page },
    { [dbId]: database },
    async () => {
      reads += 1;
      return null;
    },
  );

  assert.equal(reads, 0);
  assert.deepEqual(outcome, { status: "ready", page, database });
});

test("a failed live read falls back to unavailable", async () => {
  const outcome = await resolveOpenPage("baas:db1:customers:7", {}, {}, async () => {
    throw new Error("network");
  });
  assert.deepEqual(outcome, { status: "unavailable" });
});

const liveCol = (overrides: Partial<LiveColumnSchema>): LiveColumnSchema => ({
  name: "col",
  native_type: "text",
  normalized_type: "text",
  nullable: true,
  default: null,
  enum_values: null,
  references: null,
  inferred: false,
  ...overrides,
});

test("live mount address -> city opens the related city row with its title and fields", async () => {
  const schema: LiveSchemaResponse = {
    dbId: "sakila",
    engine: "sqlite",
    capabilities: null,
    tables: [
      {
        name: "address",
        primary_key: ["address_id"],
        columns: [
          liveCol({ name: "address_id", native_type: "INTEGER", normalized_type: "integer", nullable: false }),
          liveCol({ name: "address", native_type: "TEXT", normalized_type: "text", nullable: false }),
          liveCol({
            name: "city_id",
            native_type: "INTEGER",
            normalized_type: "integer",
            nullable: false,
            references: { table: "city", column: "city_id" },
          }),
        ],
      },
      {
        name: "city",
        primary_key: ["city_id"],
        columns: [
          liveCol({ name: "city_id", native_type: "INTEGER", normalized_type: "integer", nullable: false }),
          liveCol({ name: "city", native_type: "TEXT", normalized_type: "text", nullable: false }),
          liveCol({
            name: "country_id",
            native_type: "INTEGER",
            normalized_type: "integer",
            nullable: false,
            references: { table: "country", column: "country_id" },
          }),
          liveCol({ name: "last_update", native_type: "TIMESTAMP", normalized_type: "datetime", nullable: false }),
        ],
      },
    ],
  };

  const state = buildLiveState(
    schema,
    { dbId: "sakila", table: "address" },
    {
      address: [{ address_id: 1, address: "47 MySakila Dr", city_id: 300 }],
      city: [{ city_id: 300, city: "Lethbridge", country_id: 20, last_update: "2006-02-15 04:45:25" }],
    },
  );

  const addressPage = state.pages["baas:sakila:address:1"];
  assert.ok(addressPage);
  const relatedIds = addressPage.properties.city_id as string[];
  assert.deepEqual(relatedIds, ["baas:sakila:city:300"]);

  const outcome = await resolveOpenPage(relatedIds[0], state.pages, state.databases, async () => null);
  assert.equal(outcome.status, "ready");
  if (outcome.status === "ready") {
    assert.equal(outcome.database?.id, "baas:sakila:city");
    assert.equal(outcome.database?.titlePropertyId, "city");
    assert.equal(outcome.database?.properties.country_id?.type, "relation");
    assert.equal(outcome.page.properties.city, "Lethbridge");
    assert.deepEqual(outcome.page.properties.country_id, ["baas:sakila:country:20"]);
    assert.equal(outcome.page.properties.last_update, "2006-02-15 04:45:25");
  }
});
