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
