/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-preload-cap-notice.test.ts                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/12 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/12 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The 2,000-row preload cap must stop being silent: a cut load emits ONE notice
// (engine total when the count answers in budget, unknown otherwise), and a
// table at or under the cap emits nothing and asks for no count.
//
// liveMountClient reads import.meta.env at module load, so it is loaded with a
// shim env (the live-schema-unavailable convention); the transport is a stubbed
// global fetch that records every call like live-adapter-fixtures' mockFetch,
// but answers by route so the off-critical-path count cannot race the script.

import assert from "node:assert/strict";
import { test } from "node:test";
import { registerHooks } from "node:module";

import { col, table, type SentRequest } from "./live-adapter-fixtures.ts";
import type { LiveSchemaResponse } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";
import type { LivePreloadNotice } from "../../src/shared/notion-database-sys/src/store/live/livePreloadNotice.ts";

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
const { announceCutPreload, preloadNoticeMessage, setLivePreloadNotifier } =
  await import("../../src/shared/notion-database-sys/src/store/live/livePreloadNotice.ts");

const REF = { dbId: "pg-big", table: "events" };
const DB_ID = "baas:pg-big:events";
const SCHEMA: LiveSchemaResponse = {
  dbId: "pg-big",
  engine: "sqlite",
  capabilities: { transactions: true, aggregate: true },
  tables: [table("events", ["id"], [col("id", "integer"), col("name", "text")])],
};
const KNOWN_TEXT = "Showing 2,000 of 12,345,678 rows. Sort, filter, search and calculations apply to the loaded rows only.";
const UNKNOWN_TEXT = "Showing the first 2,000 rows. Sort, filter, search and calculations apply to the loaded rows only.";

interface FetchPlan {
  /** Rows the engine holds; pages are generated per request, never all at once. */
  totalRows: number;
  /** The count answer: a number, a 500, or a request that never answers. */
  count?: number | "fail" | "hang";
  schema?: LiveSchemaResponse;
}

function pageRows(totalRows: number, offset: number, limit: number): Record<string, unknown>[] {
  const rows: Record<string, unknown>[] = [];
  for (let i = offset; i < Math.min(offset + limit, totalRows); i += 1) {
    rows.push({ id: i + 1, name: `row-${i + 1}` });
  }
  return rows;
}

function stubFetch(plan: FetchPlan): SentRequest[] {
  const sent: SentRequest[] = [];
  const ok = (payload: unknown) => ({ ok: true, status: 200, text: async () => JSON.stringify(payload) });
  globalThis.fetch = (async (url: unknown, init?: { method?: string; body?: string }) => {
    const target = String(url);
    const body = init?.body ? (JSON.parse(init.body) as Record<string, unknown>) : {};
    sent.push({ url: target, method: init?.method ?? "GET", body });
    if (target.endsWith("/schema")) return ok(plan.schema ?? SCHEMA);
    if (target.includes("/api/object-databases")) return ok({ databases: [] });
    if (body.op === "aggregate") {
      if (plan.count === "hang") return new Promise<never>(() => {});
      if (plan.count === "fail") return { ok: false, status: 500, text: async () => JSON.stringify({ message: "count failed" }) };
      return ok({ rows: [{ n: plan.count ?? plan.totalRows }], rowCount: 1 });
    }
    const rows = pageRows(plan.totalRows, Number(body.offset ?? 0), Number(body.limit ?? 500));
    return ok({ rows, affected_rows: rows.length });
  }) as unknown as typeof fetch;
  return sent;
}

function captureNotices(): { notices: LivePreloadNotice[]; first: Promise<void> } {
  const notices: LivePreloadNotice[] = [];
  let arrived: () => void = () => {};
  const first = new Promise<void>((resolve) => { arrived = resolve; });
  setLivePreloadNotifier((notice) => { notices.push(notice); arrived(); });
  return { notices, first };
}

const emptyStorage = () => ({ getItem: () => null, setItem: () => {} });
const countRequests = (sent: SentRequest[]) => sent.filter((request) => request.body.op === "aggregate");
const tick = () => new Promise((resolve) => setTimeout(resolve, 20));

test("notice text: known and unknown totals, en-US grouping", () => {
  assert.equal(preloadNoticeMessage(2000, 12345678), KNOWN_TEXT);
  assert.equal(preloadNoticeMessage(2000, null), UNKNOWN_TEXT);
});

test("a 2,000-row table emits no notice and issues no count request", async (t) => {
  t.after(() => setLivePreloadNotifier(null));
  const sent = stubFetch({ totalRows: 2000 });
  const { notices } = captureNotices();
  const state = await new LiveMountAdapter(DB_ID, emptyStorage()).loadState();
  await tick();
  assert.equal(Object.keys(state.pages).length, 2000);
  assert.equal(notices.length, 0);
  assert.equal(countRequests(sent).length, 0);
  // The one-row probe past the cap is what proves "exactly 2,000" is not cut.
  assert.ok(sent.some((request) => request.body.op === "list" && request.body.limit === 1 && request.body.offset === 2000));
});

test("a cut table emits one notice with the engine total, and loads only the cap", async (t) => {
  t.after(() => setLivePreloadNotifier(null));
  const sent = stubFetch({ totalRows: 12_345_678, count: 12_345_678 });
  const { notices, first } = captureNotices();
  const state = await new LiveMountAdapter(DB_ID, emptyStorage()).loadState();
  assert.equal(Object.keys(state.pages).length, 2000);
  await first;
  await tick();
  assert.equal(notices.length, 1);
  assert.deepEqual(notices[0], { dbId: "pg-big", table: "events", loaded: 2000, total: 12345678, message: KNOWN_TEXT });
  assert.equal(countRequests(sent).length, 1);
  assert.deepEqual(countRequests(sent)[0].body.aggregate, { aggregates: [{ func: "count", alias: "n" }] });
});

test("a failing count leaves the total unknown", async (t) => {
  t.after(() => setLivePreloadNotifier(null));
  stubFetch({ totalRows: 5000, count: "fail" });
  const { notices } = captureNotices();
  await announceCutPreload(REF, 2000);
  assert.equal(notices.length, 1);
  assert.equal(notices[0].total, null);
  assert.equal(notices[0].message, UNKNOWN_TEXT);
});

test("a count past the injected budget leaves the total unknown", async (t) => {
  t.after(() => setLivePreloadNotifier(null));
  stubFetch({ totalRows: 5000, count: "hang" });
  const { notices } = captureNotices();
  const outcome = await Promise.race([
    announceCutPreload(REF, 2000, 20).then(() => "settled"),
    new Promise((resolve) => setTimeout(() => resolve("stuck"), 500)),
  ]);
  assert.equal(outcome, "settled");
  assert.equal(notices.length, 1);
  assert.equal(notices[0].total, null);
  assert.equal(notices[0].message, UNKNOWN_TEXT);
});

test("a server engine, even with aggregate, leaves the total unknown and asks for no count", async (t) => {
  t.after(() => setLivePreloadNotifier(null));
  // A different dbId: getLiveSchema caches per mount for 60 s across tests.
  const schema: LiveSchemaResponse = { ...SCHEMA, dbId: "mysql-ops", engine: "mysql", capabilities: { aggregate: true } };
  const sent = stubFetch({ totalRows: 5000, schema });
  const { notices } = captureNotices();
  await announceCutPreload({ dbId: "mysql-ops", table: "tasks" }, 2000);
  assert.equal(notices.length, 1);
  assert.equal(notices[0].total, null);
  assert.equal(notices[0].message, UNKNOWN_TEXT);
  assert.equal(countRequests(sent).length, 0);
});

test("a cut window-capable mount registers without a toast or aggregate request", async (t) => {
  const { liveWindowRegistry } = await import("../../src/shared/notion-database-sys/src/store/live/liveWindowRegistry.ts");
  const id = "baas:window-db:events";
  t.after(() => {
    liveWindowRegistry.remove(id);
    setLivePreloadNotifier(null);
  });
  const schema = { ...SCHEMA, dbId: "window-db", capabilities: { window: true, aggregate: true } };
  const sent = stubFetch({ totalRows: 5000, schema });
  const { notices } = captureNotices();
  await new LiveMountAdapter(id, emptyStorage()).loadState();
  await tick();
  assert.deepEqual(liveWindowRegistry.get(id), { dbId: "window-db", table: "events" });
  assert.equal(notices.length, 0);
  assert.equal(countRequests(sent).length, 0);
});
