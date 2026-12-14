/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-schema-consent.test.ts                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/10 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/10 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { LiveAdapterWrites } from "../../src/shared/notion-database-sys/src/store/live/liveAdapterWrites.ts";
import { collectLiveDdlIntents } from "../../src/shared/notion-database-sys/src/store/live/liveSchemaIntents.ts";
import { diffLiveState, type LiveStateDiff } from "../../src/shared/notion-database-sys/src/store/live/liveStateDiff.ts";
import {
  grantSchemaChange, hasSchemaConsent, consumeSchemaChange,
} from "../../src/shared/notion-database-sys/src/store/live/liveSchemaConsent.ts";
import {
  cancelSchemaKey, deleteDisabledReason, schemaConfirmModel,
} from "../../src/shared/notion-database-sys/src/store/live/liveSchemaConfirmModel.ts";
import { createDatabaseSlice } from "../../src/shared/notion-database-sys/src/store/slices/databaseSlice.ts";
import type { DatabaseState } from "../../src/shared/notion-database-sys/src/store/dbms/hardcoded/storeTypes.ts";

const databaseId = "baas:db-1:wone";
const drop = { databaseId, columnId: "flag", op: "drop" } as const;
const flag = { id: "flag", name: "Flag", type: "text", typeContract: { family: "text" } } as const;
const pageId = databaseId + ":1";

function changes(column: string): LiveStateDiff {
  return {
    cellChanges: [], inserts: [], deletes: [], skipped: [], schemaAdds: [], schemaRemoves: [column],
    schemaRetypes: [{ propertyId: "qty", fromType: "text", newType: "number",
      property: { id: "qty", name: "Qty", type: "number" } }],
  };
}

test("unconfirmed removal and retype produce no DDL", () => {
  assert.deepEqual(collectLiveDdlIntents(changes("flag"), databaseId).requests, []);
});

test("only the exact target consumes a grant and a repeated diff cannot replay it", () => {
  grantSchemaChange(drop);
  assert.deepEqual(collectLiveDdlIntents(changes("other"), databaseId).requests, []);
  assert.deepEqual(collectLiveDdlIntents(changes("flag"), "baas:other:wone").requests, []);
  const diff = changes("flag");
  assert.deepEqual(collectLiveDdlIntents(diff, databaseId).requests, [
    { op: "drop_column", table: "wone", column_name: "flag", confirm: true },
  ]);
  assert.deepEqual(collectLiveDdlIntents(diff, databaseId).requests, []);
  const retype = { ...drop, op: "retype", toType: "number" } as const;
  grantSchemaChange(retype);
  assert.equal(consumeSchemaChange(drop), false);
  assert.equal(consumeSchemaChange({ ...retype, toType: "date" }), false);
  assert.equal(consumeSchemaChange(retype), true);
});

test("an unused grant expires before a later diff", t => {
  const now = Date.now();
  grantSchemaChange(drop);
  const clock = t.mock.method(Date, "now", () => now + 10_000);
  assert.equal(consumeSchemaChange(drop), false);
  clock.mock.restore();
  assert.equal(hasSchemaConsent(drop), false);
});

test("only mapped local additions produce add_column", () => {
  const diff = changes("prop-temp");
  diff.schemaRetypes = [];
  diff.schemaAdds = [flag, { ...flag, id: "prop-text" }, { ...flag, id: "prop-formula", type: "formula" }];
  const { requests } = collectLiveDdlIntents(diff, databaseId);
  assert.deepEqual(requests.map(request => request.op), ["add_column"]);
});

test("dialog defaults to Cancel and neither opening nor Enter or Escape grants consent", () => {
  const model = schemaConfirmModel(drop, "text", "wone", 42);
  assert.equal(model.defaultButton, "Cancel");
  assert.equal(model.title, "Delete column “flag” from “wone”?");
  assert.equal(model.body, "Its value in every row (42 rows) is deleted from the database. This cannot be undone.");
  assert.equal(model.danger, "Delete column");
  assert.doesNotMatch(schemaConfirmModel(drop, "text", "wone").body, /rows/);
  assert.equal(cancelSchemaKey("Enter"), true);
  assert.equal(cancelSchemaKey("Escape"), true);
  assert.equal(hasSchemaConsent(drop), false);
  const change = schemaConfirmModel({ ...drop, op: "retype", toType: "number" }, "text", "wone");
  assert.equal(change.title, "Change “flag” from text to number?");
  assert.equal(change.danger, "Change type");
});

test("primary keys, identity, engine-only and contract-less columns cannot be deleted", () => {
  assert.ok(deleteDisabledReason(flag, ["id", "flag"], false));
  assert.ok(deleteDisabledReason(flag, undefined, false));
  assert.ok(deleteDisabledReason({ ...flag, typeContract: { family: "integer", auto: "identity" } }, [], false));
  assert.ok(deleteDisabledReason(flag, [], true));
  assert.ok(deleteDisabledReason({ id: "flag", name: "Flag", type: "text" }, [], false));
  assert.equal(deleteDisabledReason(flag, ["id"], false), undefined);
});

function state() {
  return {
    databases: { [databaseId]: { id: databaseId, name: "Wone", titlePropertyId: "name",
      properties: { flag, name: { id: "name", name: "Name", type: "title" } } } },
    views: { grid: { databaseId, visibleProperties: ["name", "flag"] } },
    pages: { [pageId]: { id: pageId, databaseId, properties: { name: "Before" } } },
  } as unknown as DatabaseState;
}

test("store refuses unconfirmed drop and retype while text↔select stays local", () => {
  const before = state();
  let current = before;
  const slice = createDatabaseSlice(update => {
    const patch = typeof update === "function" ? update(current) : update;
    if (patch !== current) current = { ...current, ...patch };
  }, () => current);
  slice.deleteProperty(databaseId, "flag");
  slice.updateProperty(databaseId, "flag", { type: "number" });
  assert.equal(current, before);
  for (const type of ["select", "text"] as const) {
    const previous = current;
    slice.updateProperty(databaseId, "flag", { type });
    assert.equal(current.databases[databaseId].properties.flag.type, type);
    assert.deepEqual(collectLiveDdlIntents(diffLiveState(current, previous, databaseId), databaseId).requests, []);
  }
  grantSchemaChange(drop, () => slice.deleteProperty(databaseId, "flag"));
  assert.equal(current.databases[databaseId].properties.flag, undefined);
  assert.equal(current.views, before.views);
  assert.equal(consumeSchemaChange(drop), true);
});

test("refusal and replacement discard consent before a matching reload", () => {
  let current = state();
  const slice = createDatabaseSlice(update => {
    const patch = typeof update === "function" ? update(current) : update;
    current = { ...current, ...patch };
  }, () => current);
  const remove = () => slice.deleteProperty(databaseId, "flag");
  delete current.databases[databaseId].properties.flag;
  grantSchemaChange(drop, remove);
  assert.equal(consumeSchemaChange(drop), false);
  current = state();
  grantSchemaChange(drop, remove);
  assert.equal(current.databases[databaseId].properties.flag, undefined);
  assert.equal(hasSchemaConsent(drop), false);
  current = state();
  assert.deepEqual(collectLiveDdlIntents(changes("flag"), databaseId).requests, []);
});

function adapter() {
  return new LiveAdapterWrites(databaseId, {
    getSchema: async () => { throw new Error("unexpected schema lookup"); },
    storage: { getItem: () => null, setItem: () => {} }, emit: () => {},
  });
}

test("reload with added and removed columns plus a cell edit persists only the cell", t => {
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response("{}"));
  const writes = adapter();
  const before = state();
  const reload = structuredClone(before);
  const props = reload.databases[databaseId].properties;
  delete props.flag;
  props.extra = { id: "extra", type: "text", name: "Extra" };
  writes.noteLoadedPages(reload.pages);
  const edited = structuredClone(reload);
  edited.pages[pageId].properties.name = "After";
  try {
    writes.persist(edited, before);
    assert.equal(writes.pendingWrites(), 1);
    assert.equal(fetch.mock.callCount(), 0);
  } finally {
    writes.stop();
  }
});

test("confirmed fresh-load drop sends once with unchanged pages and no queued write", t => {
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response("{}", { status: 200 }));
  const writes = adapter();
  const before = state();
  const next = { ...before, databases: structuredClone(before.databases) };
  delete next.databases[databaseId].properties.flag;
  writes.noteLoadedPages(before.pages);
  grantSchemaChange(drop);
  writes.persist(next, before);
  writes.persist(next, before);
  writes.stop();
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(writes.pendingWrites(), 0);
});
