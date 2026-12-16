/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   workspace-apps.test.ts                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import {
  approvedApps, createWorkspaceAppsStore, parseSharedApp, parseSharedPage, withDecision, withPage, withShared, withoutApp,
  type ApprovalState, type SharedApp, type SharedPage, type WorkspaceAppsTransport,
} from "../../src/features/marketplace/model/workspaceApps.ts";

// The workspace's shared apps on the client (asap#281, ruling apps-os AO54): a decision shows
// before the bridge answers, and a refusal by the bridge puts that row back with its reason.

const WS = "w1";
const shared = (id: string, state: ApprovalState = "pending", extra: Partial<SharedApp> = {}): SharedApp => ({
  app: { _id: id, title: `App ${id}`, icon: undefined, properties: [] },
  state, addressChanged: false, requestedBy: "member", decidedBy: state === "pending" ? null : "owner",
  requestedAt: "2026-12-01T00:00:00Z", decidedAt: state === "pending" ? null : "2026-12-02T00:00:00Z", ...extra,
});
const states = (apps: readonly SharedApp[]) => apps.map((row) => `${row.app._id}:${row.state}`);

/** A promise the test settles by hand, so what shows before the bridge answers can be read. */
function later<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function rig(pages: SharedPage[], overrides: Partial<WorkspaceAppsTransport> = {}) {
  const asked: Array<string | null> = [];
  const transport: WorkspaceAppsTransport = {
    list: async (_workspace, cursor) => { asked.push(cursor); return pages[asked.length - 1]; },
    share: async (_workspace, appId) => shared(appId),
    decide: async (_workspace, appId, decision) => shared(appId, decision === "approve" ? "approved" : "refused"),
    remove: async () => {},
    ...overrides,
  };
  const store = createWorkspaceAppsStore(transport, () => "2026-12-16T00:00:00Z");
  return { store, asked, apps: () => store.getState().byWorkspace[WS] };
}
const page = (apps: SharedApp[], nextCursor: string | null = null, canDecide = true): SharedPage => ({ apps, canDecide, nextCursor });

test("an answer is read row by row: a row that is not one is dropped, the rest shown", () => {
  const body = { apps: [{ app: { _id: "a", title: "A", properties: [] }, state: "approved", requestedBy: "m", requestedAt: "t" }, { app: { title: "no id" }, state: "pending" }, { app: { _id: "c" }, state: "archived" }, null], canDecide: 1, nextCursor: "" };
  const parsed = parseSharedPage(body);
  assert.deepEqual([states(parsed.apps), parsed.canDecide, parsed.nextCursor], [["a:approved"], false, null]);
  assert.equal(parseSharedApp({ app: { _id: "x" }, state: "pending" })?.app.title, "Untitled app");
  assert.deepEqual(parseSharedPage(null), { apps: [], canDecide: false, nextCursor: null });
});

test("the list changes are pure and touch one row", () => {
  const list = [shared("a"), shared("b", "approved", { addressChanged: true })];
  const decided = withDecision(list, "a", "refuse", "me", "now");
  assert.deepEqual([states(decided), decided[0].decidedBy, decided[0].decidedAt, states(list)], [["a:refused", "b:approved"], "me", "now", ["a:pending", "b:approved"]]);
  assert.equal(withDecision(list, "b", "approve", "me", "now")[1].addressChanged, false);
  assert.deepEqual(states(withShared(list, shared("c"))), ["c:pending", "a:pending", "b:approved"]);
  assert.deepEqual(states(withShared(list, shared("b", "refused"))), ["a:pending", "b:refused"]);
  assert.deepEqual(states(withoutApp(list, "a")), ["b:approved"]);
});

test("a next page adds its rows once: a row already held keeps its place and takes the newer answer", () => {
  const merged = withPage([shared("a"), shared("b")], [shared("b", "approved"), shared("c")]);
  assert.deepEqual(states(merged), ["a:pending", "b:approved", "c:pending"]);
});

test("the desktop shelf holds approved apps only, narrowed by the search", () => {
  const list = [shared("a", "approved"), shared("b"), shared("c", "refused"), shared("d", "approved", { addressChanged: true })];
  list[3].app.title = "Wiki";
  assert.deepEqual(approvedApps(list, "").map((app) => app._id), ["a", "d"]);
  assert.deepEqual(approvedApps(list, "  WIK ").map((app) => app._id), ["d"]);
  assert.deepEqual(approvedApps(list, "nothing"), []);
});

test("pages: the first replaces, the next appends, and a page on its way is not asked for twice", async () => {
  const { store, asked, apps } = rig([page([shared("a")], "c1"), page([shared("b")], null), page([shared("z")], null)]);
  await store.getState().load(WS);
  assert.deepEqual([states(apps().apps), apps().nextCursor, apps().status, apps().canDecide], [["a:pending"], "c1", "ready", true]);
  await Promise.all([store.getState().loadMore(WS), store.getState().loadMore(WS)]);
  assert.deepEqual([states(apps().apps), apps().nextCursor, asked], [["a:pending", "b:pending"], null, [null, "c1"]]);
  await store.getState().loadMore(WS);
  assert.equal(asked.length, 2);
  await store.getState().load(WS);
  assert.deepEqual(states(apps().apps), ["z:pending"]);
});

test("a list that cannot be read says so and keeps what was held", async () => {
  let fail = false;
  const { store, apps } = rig([page([shared("a")])], { list: async () => { if (fail) throw new Error("offline"); return page([shared("a")]); } });
  await store.getState().load(WS);
  fail = true;
  await store.getState().load(WS);
  assert.deepEqual([apps().status, apps().message, states(apps().apps)], ["error", "offline", ["a:pending"]]);
});

test("AO54: a decision shows before the bridge answers, then takes the bridge's row", async () => {
  const answer = later<SharedApp>();
  const { store, apps } = rig([page([shared("a"), shared("b")])], { decide: () => answer.promise });
  await store.getState().load(WS);
  const done = store.getState().decide(WS, "a", "approve", "me");
  assert.deepEqual([states(apps().apps), apps().apps[0].decidedBy], [["a:approved", "b:pending"], "me"]);
  answer.resolve(shared("a", "approved", { decidedBy: "me", decidedAt: "server-time" }));
  assert.equal(await done, true);
  assert.deepEqual([apps().apps[0].decidedAt, apps().message], ["server-time", null]);
});

test("AO54: a refusal by the bridge puts that row back, says why, and leaves the others as they are now", async () => {
  const answer = later<SharedApp>();
  const { store, apps } = rig([page([shared("a", "refused"), shared("b")])], { decide: (_workspace, appId) => (appId === "a" ? answer.promise : Promise.resolve(shared("b", "approved"))) });
  await store.getState().load(WS);
  const done = store.getState().decide(WS, "a", "approve", "me");
  assert.equal(await store.getState().decide(WS, "b", "approve", "me"), true);
  assert.deepEqual(states(apps().apps), ["a:approved", "b:approved"]);
  answer.reject(new Error("Only the workspace owner or an admin may decide."));
  assert.equal(await done, false);
  assert.deepEqual([states(apps().apps), apps().apps[0].decidedBy, apps().message], [["a:refused", "b:approved"], "owner", "Only the workspace owner or an admin may decide."]);
});

test("a decision on an app that is not in the list asks nothing", async () => {
  let asked = 0;
  const { store } = rig([page([shared("a")])], { decide: async () => { asked += 1; return shared("a", "approved"); } });
  await store.getState().load(WS);
  assert.equal(await store.getState().decide(WS, "ghost", "approve", "me"), false);
  assert.equal(asked, 0);
});

test("sharing puts the new request first; a refusal leaves the list alone and says why", async () => {
  const { store, apps } = rig([page([shared("a")])]);
  await store.getState().load(WS);
  assert.equal(await store.getState().share(WS, "n"), true);
  assert.deepEqual(states(apps().apps), ["n:pending", "a:pending"]);
  const refused = rig([page([shared("a")])], { share: async () => { throw new Error("App not found."); } });
  await refused.store.getState().load(WS);
  assert.equal(await refused.store.getState().share(WS, "n"), false);
  assert.deepEqual([states(refused.apps().apps), refused.apps().message], [["a:pending"], "App not found."]);
});

test("taking an app out shows at once; if the bridge refuses, it comes back where it was", async () => {
  const answer = later<void>();
  const { store, apps } = rig([page([shared("a"), shared("b"), shared("c")])], { remove: () => answer.promise });
  await store.getState().load(WS);
  const done = store.getState().remove(WS, "b");
  assert.deepEqual(states(apps().apps), ["a:pending", "c:pending"]);
  answer.reject(new Error("down"));
  assert.equal(await done, false);
  assert.deepEqual([states(apps().apps), apps().message], [["a:pending", "b:pending", "c:pending"], "down"]);
});

test("workspaces are held apart", async () => {
  const { store } = rig([page([shared("a")]), page([shared("b")], null, false)]);
  await store.getState().load("w1");
  await store.getState().load("w2");
  const held = store.getState().byWorkspace;
  assert.deepEqual([states(held.w1.apps), held.w1.canDecide, states(held.w2.apps), held.w2.canDecide], [["a:pending"], true, ["b:pending"], false]);
});
