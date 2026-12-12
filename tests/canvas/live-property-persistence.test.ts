/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-property-persistence.test.ts                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/12 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// A formula column added to a LIVE table is refused by the DDL path (no engine
// column shape), so it must be saved locally next to the views and restored on
// the next load — and a deleted formula must stay deleted. Proves the store
// round-trip (formulaConfig included), the refusal-based filter, the corrupt-
// JSON tolerance, the engine-first merge, and the adapter's persist/load wiring
// across a simulated relaunch.
//
// liveMountClient reads import.meta.env at module load, so it is loaded with a
// shim env (the live-preload-cap-notice convention); the transport is a stubbed
// global fetch answering by route, and the stores read a stubbed localStorage.

import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { registerHooks } from "node:module";

import { col, table, type SentRequest } from "./live-adapter-fixtures.ts";
import type { LiveSchemaResponse } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";
import type { SchemaProperty } from "../../src/shared/notion-database-sys/src/component/types.ts";

const CLIENT = new URL("../../src/shared/notion-database-sys/src/store/live/liveMountClient.ts", import.meta.url).href;

registerHooks({
  load(url, context, nextLoad) {
    const result = nextLoad(url, context);
    if (typeof result === "object" && result && "source" in result && url === CLIENT) {
      const source = typeof result.source === "string" ? result.source : new TextDecoder().decode(result.source);
      return { ...result, source: `import.meta.env ??= { VITE_API_URL: "https://bridge.test" };\n${source}` };
    }
    return result;
  },
});

const { LiveMountAdapter } = await import("../../src/shared/notion-database-sys/src/store/live/liveMountAdapter.ts");
const { LIVE_PROPERTY_STATE_KEY, loadLiveProperties, mergeLiveProperties, saveLiveProperties } =
  await import("../../src/shared/notion-database-sys/src/store/live/livePropertyStore.ts");

class RecordingStorage {
  readonly data = new Map<string, string>();
  getItem(key: string) { return this.data.get(key) ?? null; }
  setItem(key: string, value: string) { this.data.set(key, value); }
  clear() { this.data.clear(); }
}

const storage = new RecordingStorage();
Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: storage });
Object.defineProperty(globalThis, "window", { configurable: true, writable: true, value: globalThis });

const DB_ID = "baas:pg-formula:orders";
const SCHEMA: LiveSchemaResponse = {
  dbId: "pg-formula",
  engine: "postgresql",
  capabilities: { transactions: true, aggregate: true },
  tables: [table("orders", ["id"], [col("id", "integer"), col("total", "decimal")])],
};
const ROWS = [{ id: 1, total: 10 }, { id: 2, total: 20 }];
const FORMULA: SchemaProperty = {
  id: "prop-margin",
  name: "Margin",
  type: "formula",
  formulaConfig: { expression: 'prop("Total") * 0.2' },
};
const ENGINE_TOTAL: SchemaProperty = { id: "total", name: "Total", type: "number" };

function stubFetch(): SentRequest[] {
  const sent: SentRequest[] = [];
  const ok = (payload: unknown) => ({ ok: true, status: 200, text: async () => JSON.stringify(payload) });
  globalThis.fetch = (async (url: unknown, init?: { method?: string; body?: string }) => {
    const target = String(url);
    const body = init?.body ? (JSON.parse(init.body) as Record<string, unknown>) : {};
    sent.push({ url: target, method: init?.method ?? "GET", body });
    if (target.endsWith("/schema")) return ok(SCHEMA);
    if (target.includes("/api/object-databases")) return ok({ databases: [] });
    return ok({ rows: ROWS, affected_rows: ROWS.length });
  }) as unknown as typeof fetch;
  return sent;
}

beforeEach(() => storage.clear());

test("a formula round-trips with its formulaConfig; engine columns are never saved", () => {
  const uiNumber: SchemaProperty = { id: "prop-count", name: "Count", type: "number" };
  saveLiveProperties(DB_ID, { total: ENGINE_TOTAL, "prop-count": uiNumber, [FORMULA.id]: FORMULA });
  // Neither the raw engine id nor a prop- id the DDL path ACCEPTS is stored.
  assert.deepEqual(loadLiveProperties(DB_ID), { [FORMULA.id]: FORMULA });
});

test("persisting without the formula removes it from storage", () => {
  saveLiveProperties(DB_ID, { [FORMULA.id]: FORMULA });
  saveLiveProperties(DB_ID, { total: ENGINE_TOTAL });
  assert.deepEqual(loadLiveProperties(DB_ID), {});
});

test("corrupt or foreign JSON under the key loads as empty, and a save recovers", () => {
  const foreign = [
    "{not json",
    JSON.stringify({ v: 2, databases: { [DB_ID]: { [FORMULA.id]: FORMULA } } }),
    JSON.stringify({ [DB_ID]: { "view-1": { id: "view-1" } } }),
  ];
  for (const raw of foreign) {
    storage.setItem(LIVE_PROPERTY_STATE_KEY, raw);
    assert.deepEqual(loadLiveProperties(DB_ID), {});
  }
  saveLiveProperties(DB_ID, { [FORMULA.id]: FORMULA });
  assert.deepEqual(loadLiveProperties(DB_ID), { [FORMULA.id]: FORMULA });
});

test("the merge keeps engine order, an engine column wins a collision, saved-only ids follow", () => {
  const rebuilt: Record<string, SchemaProperty> = {
    id: { id: "id", name: "Id", type: "number" },
    total: ENGINE_TOTAL,
  };
  const saved = { total: { ...ENGINE_TOTAL, name: "Hijacked" }, [FORMULA.id]: FORMULA };
  const merged = mergeLiveProperties(saved, rebuilt);
  assert.deepEqual(Object.keys(merged), ["id", "total", FORMULA.id]);
  assert.deepEqual(merged.total, ENGINE_TOTAL);
  assert.deepEqual(merged[FORMULA.id], FORMULA);
});

test("a formula added on a live table survives a relaunch, after the engine columns", async () => {
  stubFetch();
  const first = new LiveMountAdapter(DB_ID, storage);
  const loaded = await first.loadState();
  const engineIds = Object.keys(loaded.databases[DB_ID].properties);
  assert.equal(loaded.databases[DB_ID].properties[FORMULA.id], undefined);
  const withFormula = {
    ...loaded,
    databases: {
      ...loaded.databases,
      [DB_ID]: { ...loaded.databases[DB_ID], properties: { ...loaded.databases[DB_ID].properties, [FORMULA.id]: FORMULA } },
    },
  };
  first.persistState(withFormula, loaded);

  // Relaunch: a fresh adapter over the same storage restores the formula.
  const second = new LiveMountAdapter(DB_ID, storage);
  const restored = await second.loadState();
  const restoredProps = restored.databases[DB_ID].properties;
  assert.deepEqual(restoredProps[FORMULA.id], FORMULA);
  assert.deepEqual(Object.keys(restoredProps), [...engineIds, FORMULA.id]);

  // The reload echo: persisting the loaded state unchanged writes nothing.
  const before = storage.getItem(LIVE_PROPERTY_STATE_KEY);
  second.persistState(restored, restored);
  assert.equal(storage.getItem(LIVE_PROPERTY_STATE_KEY), before);
});

test("a deleted formula stays deleted across a relaunch", async () => {
  stubFetch();
  saveLiveProperties(DB_ID, { [FORMULA.id]: FORMULA });
  const adapter = new LiveMountAdapter(DB_ID, storage);
  const loaded = await adapter.loadState();
  assert.deepEqual(loaded.databases[DB_ID].properties[FORMULA.id], FORMULA);
  const properties = Object.fromEntries(
    Object.entries(loaded.databases[DB_ID].properties).filter(([id]) => id !== FORMULA.id),
  );
  const withoutFormula = {
    ...loaded,
    databases: { ...loaded.databases, [DB_ID]: { ...loaded.databases[DB_ID], properties } },
  };
  adapter.persistState(withoutFormula, loaded);
  const relaunched = new LiveMountAdapter(DB_ID, storage);
  const afterDelete = await relaunched.loadState();
  assert.equal(afterDelete.databases[DB_ID].properties[FORMULA.id], undefined);
});
