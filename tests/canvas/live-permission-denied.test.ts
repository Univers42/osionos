/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   live-permission-denied.test.ts                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

import { useToastStore } from "@osionos/ui/primitives/useToastStore";
import { col, table } from "./live-adapter-fixtures.ts";
import { noticeRefusedDatabaseSave } from "../../src/widgets/database-view/model/refusedDatabaseSave.ts";
import type { LiveSchemaResponse } from "../../src/shared/notion-database-sys/src/store/live/liveTypes.ts";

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

const { AdapterError } = await import("../../src/shared/notion-database-sys/src/component/types.ts");
const { LiveMountAdapter } = await import("../../src/shared/notion-database-sys/src/store/live/liveMountAdapter.ts");
const {
  PERMISSION_DENIED_MESSAGE,
  permissionDeniedMessage,
  setLiveWriteNotifier,
} = await import("../../src/shared/notion-database-sys/src/store/live/liveNotice.ts");
const { LivePoll, isPermanentDenial, isRequestRejected } =
  await import("../../src/shared/notion-database-sys/src/store/live/livePoll.ts");
const { drainLiveCells } = await import("../../src/shared/notion-database-sys/src/store/live/liveCellWrites.ts");
const { LiveWriteQueue } = await import("../../src/shared/notion-database-sys/src/store/live/liveWriteQueue.ts");

function memoryStorage() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); } };
}

test("permissionDeniedMessage matches only HTTP 403 with code permission_denied", () => {
  assert.equal(permissionDeniedMessage({ status: 403, code: "permission_denied" }), PERMISSION_DENIED_MESSAGE);
  assert.equal(permissionDeniedMessage({ statusCode: 403, code: "permission_denied" }), PERMISSION_DENIED_MESSAGE);
  assert.equal(permissionDeniedMessage({ status: 403, body: { code: "permission_denied" } }), PERMISSION_DENIED_MESSAGE);
  assert.equal(permissionDeniedMessage({ status: 403, body: { error: "permission_denied" } }), PERMISSION_DENIED_MESSAGE);
  assert.equal(permissionDeniedMessage(new AdapterError("raw", 403, "/x", "permission_denied")), PERMISSION_DENIED_MESSAGE);

  for (const code of ["capability_gated", "tenant_suspended", "scope_denied", "sudo_required", undefined]) {
    assert.equal(permissionDeniedMessage({ status: 403, code }), null, String(code));
  }
  // Never match by message text alone.
  assert.equal(permissionDeniedMessage({ status: 403, message: "permission_denied" }), null);
  assert.equal(permissionDeniedMessage({ status: 500, code: "permission_denied" }), null);
  assert.equal(permissionDeniedMessage({ status: 401, code: "permission_denied" }), null);
  assert.equal(permissionDeniedMessage(null), null);
});

test("LivePoll stops on permission_denied without firing onPermanentError, while other 403s stay permanent", async () => {
  const denied = new AdapterError("the database login lacks a privilege", 403, "/t", "permission_denied");
  assert.equal(isPermanentDenial(denied), false);
  assert.equal(isRequestRejected(denied), true);
  assert.equal(isPermanentDenial({ status: 403, code: "capability_gated" }), true);
  assert.equal(isRequestRejected({ status: 403, code: "capability_gated" }), false);

  let permanent = 0;
  let calls = 0;
  const poll = new LivePoll({
    fetchRows: async () => { calls += 1; throw denied; },
    pendingWrites: () => 0,
    onChanged: () => {},
    onPermanentError: () => { permanent += 1; },
    intervalMs: 5,
  });
  poll.noteBaseline([], ["id"]);
  poll.start();
  await new Promise((resolve) => setTimeout(resolve, 40));
  poll.stop();
  assert.equal(permanent, 0);
  assert.ok(calls <= 2, `poll stopped after permission_denied (calls=${calls})`);
});

test("LiveMountAdapter.loadState does not latch forbidden on permission_denied and recovers on retry", async () => {
  const schema: LiveSchemaResponse = {
    dbId: "pg-perm",
    engine: "postgresql",
    capabilities: { transactions: true, aggregate: true },
    tables: [table("secret_rows", ["id"], [col("id", "integer", { nullable: false }), col("title", "text")])],
  };
  let allowTableRead = false;
  let listCalls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith("/api/databases/pg-perm/schema")) {
      return new Response(JSON.stringify(schema), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url.includes("/tables/secret_rows")) {
      listCalls += 1;
      if (!allowTableRead) {
        return new Response(
          JSON.stringify({ code: "permission_denied", message: "the database login lacks a privilege (postgres 42501)" }),
          { status: 403, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ rows: [{ id: 1, title: "ok" }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (init?.method === "GET" && url.includes("/views")) {
      return new Response(JSON.stringify({ views: null }), { status: 200 });
    }
    return new Response("{}", { status: 404 });
  }) as typeof fetch;

  try {
    const adapter = new LiveMountAdapter("baas:pg-perm:secret_rows", memoryStorage());
    await assert.rejects(
      () => adapter.loadState(),
      (err: unknown) => err instanceof AdapterError
        && err.status === 403
        && err.code === "permission_denied"
        && err.message === PERMISSION_DENIED_MESSAGE,
    );
    assert.equal(listCalls, 1);

    // Once the privilege is granted, a retry hits the server again instead of throwing a latched "forbidden".
    allowTableRead = true;
    const state = await adapter.loadState();
    assert.equal(listCalls, 2);
    assert.ok(state.pages["baas:pg-perm:secret_rows:1"]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("noticeRefusedDatabaseSave shows the privilege sentence for permission_denied and keeps WAF text for other 403s", () => {
  useToastStore.getState().clear();
  assert.equal(noticeRefusedDatabaseSave("db-perm", "Orders", "h1", 403, "permission_denied"), true);
  assert.equal(noticeRefusedDatabaseSave("db-waf", "Orders", "h1", 403, "capability_gated"), true);
  const toasts = useToastStore.getState().toasts;
  assert.equal(toasts.length, 2);
  assert.ok(toasts[0].description?.includes(PERMISSION_DENIED_MESSAGE));
  assert.ok(toasts[1].description?.includes("The server's request filter refused its content."));
});

test("drainLiveCells drops permission_denied writes without retrying and emits the privilege notice", async () => {
  const ordersTable = table("orders", ["id"], [col("id", "integer", { nullable: false }), col("note", "text")]);
  const queue = new LiveWriteQueue(memoryStorage());
  queue.enqueueCell("orders", "42", { note: "updated" });
  assert.equal(queue.size(), 1);

  const notices: string[] = [];
  setLiveWriteNotifier((notice) => { notices.push(notice.message); });
  const originalFetch = globalThis.fetch;
  let postCalls = 0;
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    const body = typeof init?.body === "string" ? JSON.parse(init.body) as { op?: string } : {};
    if (body.op === "update") {
      postCalls += 1;
      return new Response(
        JSON.stringify({ code: "permission_denied", message: "the database login lacks a privilege (mssql 229)" }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      );
    }
    return new Response(JSON.stringify({ rows: [{ id: 42, note: "server" }] }), { status: 200 });
  }) as typeof fetch;

  try {
    const cells = queue.pending().filter((e) => e.kind === "cell");
    const transient = await drainLiveCells(
      { dbId: "pg-perm", queue, emit: () => {} },
      cells,
      new Map([["orders", ordersTable]]),
    );
    assert.equal(transient, false, "permission_denied must not signal transient retry");
    assert.equal(postCalls, 1);
    assert.equal(queue.size(), 0, "permission_denied write must be removed from the outbox");
    assert.equal(notices.length, 1);
    assert.ok(notices[0].includes(PERMISSION_DENIED_MESSAGE));
  } finally {
    globalThis.fetch = originalFetch;
    setLiveWriteNotifier(null);
  }
});
