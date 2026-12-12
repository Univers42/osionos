/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-row-identity.test.ts                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/09 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/09 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { setLiveWriteNotifier } from "../../src/shared/notion-database-sys/src/store/live/liveNotice.ts";
import { hashLiveRows } from "../../src/shared/notion-database-sys/src/store/live/livePoll.ts";
import { decodeLiveKey, decodeLivePosition, encodeLiveKey } from "../../src/shared/notion-database-sys/src/store/live/liveRowIdentity.ts";
import { buildLiveState } from "../../src/shared/notion-database-sys/src/store/live/liveStateBuilder.ts";
import { parseLivePageId, type LiveTableSchema } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";
import { livePkFilter } from "../../src/shared/notion-database-sys/src/store/live/liveWriteClient.ts";
import { LiveWritePublisher } from "../../src/shared/notion-database-sys/src/store/live/liveWritePublisher.ts";
import { LiveWriteQueue } from "../../src/shared/notion-database-sys/src/store/live/liveWriteQueue.ts";

const mount = { dbId: "db", table: "orders" };

function schema(primary_key: string[]) {
  const table: LiveTableSchema = {
    name: mount.table, primary_key,
    columns: ["id", "line", "note"].map((name) => ({
      name, native_type: "text", normalized_type: "text", nullable: false,
      default: null, enum_values: null, references: null, inferred: false,
    })),
  };
  return { dbId: mount.dbId, engine: "postgresql", capabilities: null, tables: [table] };
}

test("colons in composite keys preserve distinct pages, poll order and filters", () => {
  const keys = ["id", "line"];
  const source = schema(keys);
  const rows = [{ id: "a:b", line: "c" }, { id: "a", line: "b:c" }];
  const state = buildLiveState(source, mount, { orders: rows });
  const segments = Object.keys(state.pages).map((id) => parseLivePageId(id)?.pk);
  assert.deepEqual(segments, ["a%3Ab:c", "a:b%3Ac"]);
  for (const [index, row] of rows.entries()) {
    const parts = [row.id, row.line];
    const pk = encodeLiveKey(parts);
    assert.equal(pk, segments[index]);
    assert.deepEqual(decodeLiveKey(pk, 2), parts);
    assert.deepEqual(livePkFilter(source.tables[0], pk), row);
  }
  assert.equal(hashLiveRows(rows, keys), hashLiveRows([...rows].reverse(), keys));
  assert.throws(() => livePkFilter(source.tables[0], "a:b:c"));
});

test("a single key stays raw", () => {
  const pk = encodeLiveKey(["x:y"]);
  assert.equal(pk, "x:y");
  assert.deepEqual(livePkFilter(schema(["id"]).tables[0], pk), { id: "x:y" });
});

async function publish(keys: string[], kind: "cell" | "delete") {
  const queue = new LiveWriteQueue("baas:db:orders", {
    getItem: () => null, setItem: () => undefined,
  });
  if (kind === "cell") queue.enqueueCell("orders", "1", { note: "private" });
  else queue.enqueue({ kind, table: "orders", pk: "1" });
  const publisher = new LiveWritePublisher({
    mount, queue, getSchema: async () => schema(keys), emit: () => undefined,
  });
  const messages: string[] = [];
  setLiveWriteNotifier(({ message }) => messages.push(message));
  try {
    await publisher.drain();
    assert.equal(queue.size(), 0);
    return messages;
  } finally {
    publisher.stop();
    setLiveWriteNotifier(null);
  }
}

test("an id column without a primary key permits display but no writes", async (t) => {
  const source = schema([]);
  const state = buildLiveState(source, mount, { orders: [{ id: "1" }] });
  const pageId = Object.keys(state.pages)[0];
  assert.equal(decodeLivePosition(parseLivePageId(pageId)?.pk ?? ""), 0);
  assert.equal(state.databases["baas:db:orders"].readOnly, true);
  assert.throws(() => livePkFilter(source.tables[0], "1"), /no primary key/);
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({}));
  for (const kind of ["cell", "delete"] as const) {
    assert.match((await publish([], kind))[0], /no primary key/);
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test("multi-row updates and deletes raise a notice and log only table and count", async (t) => {
  const log = t.mock.method(console, "error", () => undefined);
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ affected_rows: 2 }));
  for (const kind of ["cell", "delete"] as const) {
    assert.match((await publish(["id"], kind))[0], /error.*affected 2/);
  }
  assert.equal(fetch.mock.callCount(), 2);
  assert.deepEqual(log.mock.calls.map((call) => call.arguments), [["orders", 2], ["orders", 2]]);
});
