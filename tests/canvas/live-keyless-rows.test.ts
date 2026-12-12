/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-keyless-rows.test.ts                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*   Created: 2026/12/12 01:23:57 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 01:23:57 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { hashLiveRows, LivePoll } from "../../src/shared/notion-database-sys/src/store/live/livePoll.ts";
import { decodeLivePosition } from "../../src/shared/notion-database-sys/src/store/live/liveRowIdentity.ts";
import { buildLiveState } from "../../src/shared/notion-database-sys/src/store/live/liveStateBuilder.ts";
import {
  formatLivePageId,
  parseLivePageId,
  type LiveSchemaResponse,
  type LiveTableSchema,
} from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";

const ref = { dbId: "db", table: "stations" };

function table(primary_key: string[]): LiveTableSchema {
  const names = primary_key.length ? ["id", "line", "_id"] : ["id", "_id"];
  return {
    name: ref.table,
    primary_key,
    columns: [...new Set(names)].map((name) => ({
      name,
      native_type: "text",
      normalized_type: "text",
      nullable: true,
      default: null,
      enum_values: null,
      references: null,
      inferred: false,
    })),
  };
}

function schema(primary_key: string[], engine = "postgresql"): LiveSchemaResponse {
  return { dbId: ref.dbId, engine, capabilities: null, tables: [table(primary_key)] };
}

test("2000 keyless rows and a 2000-offset second page keep every position identity", () => {
  const source = schema([]);
  const firstRows = Array.from({ length: 2000 }, (_, index) => ({
    id: ["A", "B", "C"][index % 3],
  }));
  const first = buildLiveState(source, ref, { stations: firstRows });
  const firstIds = Object.keys(first.pages);

  assert.equal(firstIds.length, 2000);
  for (const [index, id] of firstIds.entries()) {
    assert.equal(decodeLivePosition(parseLivePageId(id)?.pk ?? ""), index);
  }

  const secondRows = firstRows.map((row, index) => ({
    id: ["D", "E", "F"][index % 3],
  }));
  const second = buildLiveState(source, ref, { stations: secondRows }, 2000);
  const secondIds = Object.keys(second.pages);

  assert.equal(secondIds.length, 2000);
  for (const [index, id] of secondIds.entries()) {
    assert.equal(decodeLivePosition(parseLivePageId(id)?.pk ?? ""), 2000 + index);
  }
  assert.equal(new Set([...firstIds, ...secondIds]).size, 4000);
});

test("primary-key page ids remain byte-identical", () => {
  const cases = [
    { pk: ["id"], rows: [{ id: "o-1" }], expected: "baas:db:stations:o-1" },
    { pk: ["tenant", "line"], rows: [{ tenant: "a:b", line: "c" }], expected: "baas:db:stations:a%3Ab:c" },
  ];

  for (const testCase of cases) {
    const source = schema(testCase.pk);
    const customTable = source.tables[0];
    customTable.columns = [
      ...testCase.pk.map((name) => ({
        name, native_type: "text", normalized_type: "text" as const,
        nullable: false, default: null, enum_values: null, references: null, inferred: false,
      })),
    ];
    const state = buildLiveState(
      source,
      ref,
      { stations: testCase.rows as Record<string, unknown>[] },
    );
    assert.deepEqual(Object.keys(state.pages), [testCase.expected]);
  }

  const mongo = schema(["_id"], "mongodb");
  mongo.tables[0].columns = [{
    name: "_id", native_type: "text", normalized_type: "text", nullable: false,
    default: null, enum_values: null, references: null, inferred: false,
  }];
  const mongoState = buildLiveState(mongo, ref, { stations: [{ id: "evt-000001" }] });
  assert.equal(Object.keys(mongoState.pages)[0], "baas:db:stations:evt-000001");
  assert.equal(formatLivePageId(ref, "evt-000001"), "baas:db:stations:evt-000001");
});

test("keyless poll hashes use row position and replacement emits state-replaced", async () => {
  const rows = [{ id: "A", value: "first" }, { id: "A", value: "second" }];
  const before = hashLiveRows(rows, []);
  let changes = 0;
  const poll = new LivePoll({
    fetchRows: async () => [{ id: "A", value: "changed" }, { id: "A", value: "second" }],
    pendingWrites: () => 0,
    onChanged: () => { changes += 1; },
  });
  poll.noteBaseline(rows, []);

  assert.notEqual(before, hashLiveRows([{ id: "A", value: "changed" }, { id: "A", value: "second" }], []));
  assert.equal(await poll.pollNow({ ignoreVisibility: true }), true);
  assert.equal(changes, 1);
});
