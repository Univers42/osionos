// The files-only Local edition's watcher hook (groot ADR 0092 F16): a page changed on disk
// re-reads the tree and only the bodies the app holds; without the desktop bridge it is inert.
import assert from "node:assert/strict";
import test from "node:test";

import { withBridge } from "./support/stub-bridge.ts";

const { usePageStore } = await import("../../src/store/usePageStore.ts");
const { applyPagesChanged, watchLocalFiles } = await import("../../src/store/sync/localFilesWatch.ts");

const LOADED = "11111111-1111-4111-8111-111111111111";
const UNLOADED = "22222222-2222-4222-8222-222222222222";
const page = (_id: string, content?: unknown[]) => ({ _id, title: _id, workspaceId: "ws", databaseId: null, ownerId: "u1", visibility: "private", content });

Reflect.set(globalThis, "__playgroundUserStore", { getState: () => ({ activeJwt: () => "jwt", activePageJwt: () => "jwt", activeSession: () => ({ userId: "u1", privateWorkspaces: [{ _id: "ws" }], sharedWorkspaces: [] }), activeWorkspace: () => ({ _id: "ws" }), handleSessionRevoked: () => undefined }) });

test("re-lists the workspace and re-reads only the loaded bodies it names", async () => {
  const refetched: string[] = [];
  usePageStore.setState({
    pages: { ws: [page(LOADED, []), page(UNLOADED)] },
    pagesIndex: { [LOADED]: { workspaceId: "ws", index: 0 }, [UNLOADED]: { workspaceId: "ws", index: 1 } },
    fetchPageContent: async (id: string) => { refetched.push(id); },
  } as never);
  const calls = await withBridge(() => ({ body: [] }), async () => {
    applyPagesChanged({ workspaceId: "ws", changed: [LOADED, UNLOADED], removed: [] });
    await new Promise((r) => setTimeout(r, 10));
  });
  assert.deepEqual(calls.map((c) => new URL(c.url).pathname + new URL(c.url).search), ["/api/pages/all?workspaceId=ws"]);
  assert.deepEqual(refetched, [LOADED]);
});

test("a folder that stopped being a workspace takes its pages out of the store and asks for nothing", async () => {
  usePageStore.setState({
    pages: { ws: [page(LOADED, [])], kept: [{ ...page(UNLOADED), workspaceId: "kept" }] },
    pagesIndex: { [LOADED]: { workspaceId: "ws", index: 0 }, [UNLOADED]: { workspaceId: "kept", index: 0 } },
    activePage: { id: LOADED, workspaceId: "ws", kind: "page" },
  } as never);
  const calls = await withBridge(() => ({ body: [] }), async () => {
    applyPagesChanged({ workspaceId: "ws", changed: [], removed: [], membership: "detached" });
    await new Promise((r) => setTimeout(r, 10));
  });
  const state = usePageStore.getState();
  assert.deepEqual(Object.keys(state.pages), ["kept"]);
  assert.equal(state.pageById(LOADED), undefined);
  assert.equal(state.activePage, null);
  assert.deepEqual(calls.filter((c) => c.url.includes("/api/pages")), []);
});

test("a folder that became a workspace is listed and its pages read", async () => {
  const calls = await withBridge(() => ({ body: [] }), async () => {
    applyPagesChanged({ workspaceId: "fresh", changed: [], removed: [], membership: "attached" });
    await new Promise((r) => setTimeout(r, 10));
  });
  assert.ok(calls.some((c) => new URL(c.url).pathname + new URL(c.url).search === "/api/pages/all?workspaceId=fresh"));
});

test("does nothing without the desktop bridge, and unsubscribes with it", () => {
  Reflect.deleteProperty(globalThis, "osionosDesktop");
  assert.doesNotThrow(() => watchLocalFiles()());
  let subscribed = 0;
  let unsubscribed = 0;
  Reflect.set(globalThis, "osionosDesktop", { onPagesChanged: () => { subscribed += 1; return () => { unsubscribed += 1; }; } });
  watchLocalFiles()();
  assert.deepEqual([subscribed, unsubscribed], [1, 1]);
  Reflect.deleteProperty(globalThis, "osionosDesktop");
});
