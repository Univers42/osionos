// ASAP Local draws whiteboards itself and keeps each board as a file in its workspace folder
// (groot ruling embedded-brain-board): the tab, the gallery and the block all reach the board
// routes the desktop serves, with the workspace named on every call (EB17).

import assert from "node:assert/strict";
import test, { afterEach } from "node:test";

import { createBoardDirectory } from "../../src/features/whiteboard/model/boardDirectory.ts";
import { createBoardLookup, createBridgeBoardApi, type BridgeBoardApiDeps } from "../../src/features/whiteboard/model/bridgeBoardApi.ts";
import { galleryShown } from "../../src/features/whiteboard/model/galleryShown.ts";
import { isInProcessWhiteboardEnabled, isWhiteboardDrawnInApp } from "../../src/features/whiteboard/model/inProcessFlag.ts";
import { isWhiteboardReady } from "../../src/features/whiteboard/model/whiteboardAvailability.ts";
import { migrateLegacyTabs, whiteboardBoardTab, whiteboardTab } from "../../src/widgets/workspace-grid/model/layoutPersist.ts";
import { isTabRestorable } from "../../src/widgets/workspace-grid/model/layoutSanitize.ts";
import { tabToActivePage } from "../../src/widgets/workspace-grid/model/layoutSync.ts";
import type { PaneNode, WorkspaceTab } from "../../src/widgets/workspace-grid/model/layoutTree.ts";

const SLUG = "abcd2345efgh";
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function recording(reply: (url: string, method: string) => Response) {
  const sent: string[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    sent.push(`${method} ${String(input)}`);
    return reply(String(input), method);
  }) as typeof fetch;
  const deps = (workspaceId?: string): BridgeBoardApiDeps => ({
    baseUrl: "app://osionos",
    token: async () => "wb",
    fetchImpl,
    refusal: (status, code, message) => Object.assign(new Error(message), { status, code }),
    ...(workspaceId ? { workspaceId } : {}),
  });
  return { sent, deps };
}

afterEach(() => {
  delete (globalThis as { window?: unknown }).window;
});

test("every board call names the workspace that keeps the board", async () => {
  const { sent, deps } = recording(() => json(200, { slug: SLUG, title: "Plan", rev: 1, scene: { type: "osidraw", version: 1, elements: [] }, boards: [], nextCursor: null }));
  const api = createBridgeBoardApi(deps("w 1"));
  await api.getBoard(SLUG, { tombstones: true });
  await api.replaceBoard(SLUG, { type: "osidraw", version: 1, elements: [] }, 1);
  await api.createBoard("Plan", SLUG);
  await api.putThumbnail(SLUG, new Blob(["png"]));
  await createBoardLookup(deps("w 1"))(SLUG);
  const base = "app://osionos/api/whiteboard/v1/boards";
  assert.deepEqual(sent, [
    `GET ${base}/${SLUG}?include=tombstones&workspaceId=w%201`,
    `PUT ${base}/${SLUG}?workspaceId=w%201`,
    `POST ${base}?workspaceId=w%201`,
    `PUT ${base}/${SLUG}/thumbnail?workspaceId=w%201`,
    `GET ${base}?limit=100&cursor=0&workspaceId=w%201`,
  ]);
});

test("a caller with no workspace sends none, as the bridge has always been called", async () => {
  const { sent, deps } = recording(() => json(200, { slug: SLUG, title: "Plan", rev: 0, scene: { type: "osidraw", version: 1, elements: [] } }));
  await createBridgeBoardApi(deps()).getBoard(SLUG);
  assert.deepEqual(sent, [`GET app://osionos/api/whiteboard/v1/boards/${SLUG}`]);
});

test("the gallery lists every page of a workspace's boards and leaves out what is not one", async () => {
  const board = (slug: string, extra: object = {}) => ({ slug, title: `Board ${slug}`, elementCount: 2, updatedAt: "2026-12-16T12:00:00.000Z", thumbnailAt: null, ...extra });
  const { sent, deps } = recording((url) =>
    url.includes("cursor=0")
      ? json(200, { boards: [board("aaaaaaaa1111", { thumbnailAt: "2026-12-16T12:00:01.000Z" }), { slug: "../escape", title: "x", updatedAt: "y" }, null], nextCursor: "100" })
      : json(200, { boards: [board("bbbbbbbb2222", { elementCount: "many" })], nextCursor: null }),
  );
  const listed = await createBoardDirectory(deps("w1")).list();
  assert.deepEqual(listed.map((b) => [b.slug, b.elementCount, b.thumbnailAt]), [["aaaaaaaa1111", 2, "2026-12-16T12:00:01.000Z"], ["bbbbbbbb2222", 0, null]]);
  assert.equal(sent.length, 2);
  assert.match(sent[1], /cursor=100&workspaceId=w1$/);
});

test("the gallery reads a picture under the token, removes a board, and shows no picture when refused", async () => {
  const { sent, deps } = recording((url, method) => (method === "DELETE" ? new Response(null, { status: 204 }) : url.includes(SLUG) ? new Response("png") : json(404, { error: { code: "not_found", message: "none" } })));
  const directory = createBoardDirectory(deps("w1"));
  assert.equal(await (await directory.picture(SLUG))?.text(), "png");
  assert.equal(await directory.picture("zzzzzzzz9999"), null);
  await directory.remove(SLUG);
  assert.equal(sent.at(-1), `DELETE app://osionos/api/whiteboard/v1/boards/${SLUG}?workspaceId=w1`);
});

test("the board is drawn in the app by default only in ASAP Local, where the flag is the kill-switch", () => {
  assert.equal(isInProcessWhiteboardEnabled(false), false);
  assert.equal(isWhiteboardDrawnInApp(false), false);
  assert.equal(isWhiteboardDrawnInApp(true), true);
  (globalThis as { window?: unknown }).window = { location: { search: "?osio.whiteboard.inprocess=0", hash: "" }, localStorage: { getItem: () => null } };
  assert.equal(isWhiteboardDrawnInApp(true), false);
  (globalThis as { window?: unknown }).window = { location: { search: "?osio.whiteboard.inprocess=1", hash: "" }, localStorage: { getItem: () => null } };
  assert.equal(isInProcessWhiteboardEnabled(false), true);
  assert.equal(isWhiteboardDrawnInApp(false), false, "the web keeps the framed tab even with the in-page block on");
});

test("the Whiteboard is offered with no service to frame when the app draws it itself", () => {
  assert.equal(isWhiteboardReady(true, ""), true);
  assert.equal(isWhiteboardReady(false, ""), false);
  assert.equal(isWhiteboardReady(false, "https://whiteboard.example"), true);
});

test("ASAP Local opens its own whiteboard tabs, with the board's workspace and no address", () => {
  const gallery = whiteboardTab(true);
  assert.deepEqual([gallery.kind, gallery.pageId, gallery.url], ["whiteboard", "__whiteboard__", undefined]);
  const board = whiteboardBoardTab(SLUG, "Plan", "w1", true);
  assert.deepEqual([board.kind, board.pageId, board.workspaceId, board.title, board.url], ["whiteboard", `__whiteboard__:${SLUG}`, "w1", "Plan", undefined]);
  assert.equal(isTabRestorable(board, "anything"), true);
  assert.equal(tabToActivePage(board), null);
});

test("the web keeps framing hydrawn: its tabs are embeds with the service's address", () => {
  const board = whiteboardBoardTab(SLUG, "Plan", "w1", false);
  assert.deepEqual([board.kind, board.workspaceId], ["embed", ""]);
  assert.match(board.url ?? "", new RegExp(`/boards/${SLUG}\\?title=Plan$`));
  assert.equal(whiteboardTab(false).kind, "embed");
});

test("a Whiteboard tab saved as a frame reopens as the app's own in ASAP Local, once", () => {
  const framed: WorkspaceTab = { tabId: "t1", pageId: `__whiteboard__:${SLUG}`, workspaceId: "", kind: "embed", title: "Plan", url: "https://localhost:3007/boards/x" };
  const mail: WorkspaceTab = { tabId: "t2", pageId: "__mail__", workspaceId: "", kind: "embed", title: "Mail", url: "https://mail.example" };
  const pane: PaneNode = { type: "pane", id: "p1", tabs: [framed, mail], activeTabId: "t1" };
  assert.equal(migrateLegacyTabs(pane, false), pane);
  const migrated = migrateLegacyTabs(pane, true) as PaneNode;
  assert.deepEqual(migrated.tabs[0], { tabId: "t1", pageId: `__whiteboard__:${SLUG}`, workspaceId: "", kind: "whiteboard", title: "Plan" });
  assert.equal(migrated.tabs[1], mail);
  assert.equal(migrated.activeTabId, "t1");
  assert.equal(migrateLegacyTabs(migrated, true), migrated);
});

test("the gallery knows when it is shown again, so a board made in another tab is listed on the way back", () => {
  const gallery = whiteboardTab(true);
  const board = whiteboardBoardTab(SLUG, "Plan", "ws-1", true);
  const pane = (id: string, tabs: WorkspaceTab[], active: WorkspaceTab): PaneNode => ({ type: "pane", id, tabs, activeTabId: active.tabId });
  assert.equal(galleryShown(pane("a", [gallery, board], board), "a"), 0, "behind the board's tab");
  assert.equal(galleryShown(pane("a", [gallery, board], gallery), "a"), 2, "shown in the pane in use");
  const split = { type: "split" as const, id: "s", direction: "row" as const, children: [pane("a", [gallery], gallery), pane("b", [board], board)], sizes: [50, 50] };
  assert.equal(galleryShown(split, "b"), 1, "shown beside the pane in use");
  assert.equal(galleryShown(split, "a"), 2);
});
