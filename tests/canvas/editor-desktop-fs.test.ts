// The desktop files edition's editor page (ruling 2026-12-11 local folders, LF4, LF11, LF17): it
// talks to the app's main process by POSTs to its own origin, keeps one session per frame, hears
// watch events through a long-poll, and treats a lost session as a reconnect that re-watches
// everything. It hears the app only from the exact app origin of its own parent.
import assert from "node:assert/strict";
import test from "node:test";

import { createDesktopFsClient, type FsAnswer } from "../../src/editor-client/desktopFsClient.ts";
import { editorViewOf, isFromDesktopApp, opensFolderNatively } from "../../src/editor-client/desktopSession.ts";
import { isFsError } from "../../src/features/ide/vfs/errors.ts";
import type { NodeFsState, WatchMessage } from "../../src/features/ide/vfs/nodeFsClient.ts";

type Body = Record<string, unknown>;

function fakeHost(reply: (body: Body) => FsAnswer = () => ({ status: 200, body: { ok: true } }), machine?: string) {
  const calls: Body[] = [];
  const polls: Array<(answer: FsAnswer | Error) => void> = [];
  const states: NodeFsState[] = [];
  const waits: Array<() => void> = [];
  let hellos = 0;
  const post = (body: Body): Promise<FsAnswer> => {
    calls.push(body);
    if (body.op === "hello") {
      hellos += 1;
      return Promise.resolve({ status: 200, body: { ok: true, session: `s${hellos}` } });
    }
    if (body.op === "events") {
      return new Promise((resolve, reject) => { polls.push((answer) => (answer instanceof Error ? reject(answer) : resolve(answer))); });
    }
    return Promise.resolve(reply(body));
  };
  const client = createDesktopFsClient({ post, onState: (state) => states.push(state), later: (run) => waits.push(run), machine });
  return { client, calls, polls, states, waits };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));
const events = (list: Body[], next: number): FsAnswer => ({ status: 200, body: { ok: true, events: list, next } });

test("an op carries the session the hello gave, and its answer resolves", async () => {
  const host = fakeHost(() => ({ status: 200, body: { ok: true, roots: [] } }));
  const answer = await host.client.request("roots", {});
  assert.deepEqual(answer, { ok: true, roots: [] });
  assert.deepEqual(host.calls.slice(0, 2), [{ op: "hello" }, { op: "events", session: "s1", after: 0 }]);
  assert.deepEqual(host.calls[2], { op: "roots", session: "s1" });
  assert.deepEqual(host.states, ["connecting", "open"]);
});

test("an op's error is the VFS taxonomy: ReadOnly stays ReadOnly, a refused session is PermissionDenied", async () => {
  const host = fakeHost((body) => (body.op === "write"
    ? { status: 200, body: { error: "ReadOnly" } }
    : { status: 403, body: { error: "session" } }));
  await assert.rejects(host.client.request("write", { root: "r", rel: "a" }), (error) => isFsError(error) && error.code === "ReadOnly");
  await assert.rejects(host.client.request("list", { root: "r", rel: "" }), (error) => isFsError(error) && error.code === "PermissionDenied");
});

test("a lost POST is Interrupted, never a hang", async () => {
  const client = createDesktopFsClient({
    post: (body) => (body.op === "hello" ? Promise.resolve({ status: 200, body: { ok: true, session: "s1" } }) : Promise.reject(new Error("net"))),
    onState: () => {},
    later: () => {},
  });
  await assert.rejects(client.request("roots", {}), (error) => isFsError(error) && error.code === "Interrupted");
  client.close();
});

test("watch events reach their watcher, roots reach root listeners, and the cursor advances", async () => {
  const host = fakeHost();
  const heard: Array<[number, WatchMessage]> = [];
  let roots = 0;
  host.client.onWatch(1, (message) => heard.push([1, message]));
  host.client.onWatch(2, (message) => heard.push([2, message]));
  host.client.onRootsChanged(() => { roots += 1; });
  await settle();
  host.polls[0](events([{ seq: 1, op: "changed", watch: 1, names: ["a.md"] }, { seq: 2, op: "rescan", watch: 2 }, { seq: 3, op: "roots" }], 3));
  await settle();
  assert.deepEqual(heard, [[1, { op: "changed", names: ["a.md"] }], [2, { op: "rescan" }]]);
  assert.equal(roots, 1);
  assert.deepEqual(host.calls.at(-1), { op: "events", session: "s1", after: 3 });
});

test("an overflow rescans every watcher and reloads the roots", async () => {
  const host = fakeHost();
  const heard: WatchMessage[] = [];
  let roots = 0;
  host.client.onWatch(1, (message) => heard.push(message));
  host.client.onWatch(2, (message) => heard.push(message));
  host.client.onRootsChanged(() => { roots += 1; });
  await settle();
  host.polls[0](events([{ seq: 9, op: "overflow" }], 9));
  await settle();
  assert.deepEqual(heard, [{ op: "rescan" }, { op: "rescan" }]);
  assert.equal(roots, 1);
});

test("a lost session reconnects: a new hello, closed then open, old watchers gone, cursor from zero", async () => {
  const host = fakeHost();
  const heard: WatchMessage[] = [];
  host.client.onWatch(1, (message) => heard.push(message));
  await settle();
  host.polls[0](events([], 4));
  await settle();
  host.polls[1]({ status: 200, body: { error: "Interrupted" } });
  await settle();
  assert.deepEqual(host.states, ["connecting", "open", "closed", "connecting", "open"]);
  assert.deepEqual(host.calls.at(-1), { op: "events", session: "s2", after: 0 });
  host.polls[2](events([{ seq: 1, op: "changed", watch: 1, names: ["x"] }], 1));
  await settle();
  assert.deepEqual(heard, []);
});

test("a 403 on the poll (the frame lost its pin) reconnects the same way", async () => {
  const host = fakeHost();
  await settle();
  host.polls[0]({ status: 403, body: { error: "session" } });
  await settle();
  assert.equal(host.calls.filter((call) => call.op === "hello").length, 2);
});

test("a network error on the poll waits, then polls again from the same cursor", async () => {
  const host = fakeHost();
  await settle();
  host.polls[0](events([], 2));
  await settle();
  host.polls[1](new Error("net"));
  await settle();
  assert.equal(host.waits.length, 1);
  host.waits[0]();
  await settle();
  assert.deepEqual(host.calls.at(-1), { op: "events", session: "s1", after: 2 });
});

test("close stops the poll", async () => {
  const host = fakeHost();
  await settle();
  host.client.close();
  host.polls[0](events([], 1));
  await settle();
  assert.equal(host.calls.filter((call) => call.op === "events").length, 1);
});

test("LF11: the page hears only its own parent, at exactly app://osionos", () => {
  const parent = {};
  assert.equal(isFromDesktopApp({ origin: "app://osionos", source: parent }, parent), true);
  assert.equal(isFromDesktopApp({ origin: "app://osionos", source: {} }, parent), false);
  assert.equal(isFromDesktopApp({ origin: "app://files", source: parent }, parent), false);
  assert.equal(isFromDesktopApp({ origin: "app://osionos.evil", source: parent }, parent), false);
  assert.equal(isFromDesktopApp({ origin: "null", source: parent }, parent), false);
});

test("a desktop frame shows the folders until the app names a file, whatever its query says", () => {
  assert.equal(editorViewOf(true, null, null), "explorer");
  assert.equal(editorViewOf(true, "file", null), "explorer");
  assert.equal(editorViewOf(true, null, "abcdefghij0123456789"), "file");
});

test("the node's page still reads its view from the query", () => {
  assert.equal(editorViewOf(false, "file", null), "file");
  assert.equal(editorViewOf(false, "explorer", "abcdefghij0123456789"), "explorer");
  assert.equal(editorViewOf(false, null, null), "explorer");
});

test("LF28: a hello main has no place for says crowded, and the retry that gets in clears it", async () => {
  const crowded: boolean[] = [];
  const waits: Array<() => void> = [];
  let hellos = 0;
  const client = createDesktopFsClient({
    post: (body) => {
      if (body.op !== "hello") return new Promise(() => {});
      hellos += 1;
      return Promise.resolve(hellos === 1 ? { status: 429, body: { error: "busy" } } : { status: 200, body: { ok: true, session: "s2" } });
    },
    onState: () => {},
    onCrowded: (value) => crowded.push(value),
    later: (run) => waits.push(run),
  });
  await settle();
  assert.deepEqual(crowded, [true]);
  waits.shift()?.();
  await settle();
  assert.deepEqual(crowded, [true, false]);
  client.close();
});

const MACHINE = "3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b";

test("MS26: a machine's frame names its machine in every hello, and in nothing else", async () => {
  const host = fakeHost(() => ({ status: 200, body: { ok: true, roots: [] } }), MACHINE);
  await host.client.request("roots", {});
  assert.deepEqual(host.calls[0], { op: "hello", machine: MACHINE });
  assert.deepEqual(host.calls[2], { op: "roots", session: "s1" });
  host.polls[0]({ status: 200, body: { error: "Interrupted" } });
  await settle();
  assert.deepEqual(host.calls.filter((call) => call.op === "hello"), [{ op: "hello", machine: MACHINE }, { op: "hello", machine: MACHINE }]);
});

test("MS26: this computer's frame says hello exactly as before, with no machine key", async () => {
  const host = fakeHost();
  await settle();
  assert.deepEqual(host.calls[0], { op: "hello" });
  assert.equal(Object.hasOwn(host.calls[0], "machine"), false);
});

test("this computer's frame opens a folder in main's native box; a machine's frame in its own picker", () => {
  assert.equal(opensFolderNatively({ desktop: true }), true);
  assert.equal(opensFolderNatively({ desktop: true, machine: MACHINE }), false);
  assert.equal(opensFolderNatively({}), false, "the node's page has its own picker too");
});
