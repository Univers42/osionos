// The Live Server in the files frame (groot ADR 0122, asap #244): the folder menu's Start names the folder
// alone, main's list is drawn only in the shape main sends, the newest requests come first, a refusal
// reads as one fixed sentence, and a "serves" event reaches the Run panel's listener.
import assert from "node:assert/strict";
import test from "node:test";

import { desktopMenuItems } from "../../src/editor-client/desktopMenu.ts";
import { hostItemsOf, hostRequest, runHostItem } from "../../src/editor-client/desktopHostActions.ts";
import { createDesktopFsClient } from "../../src/editor-client/desktopFsClient.ts";
import { SERVE_STARTED, SHOWN_REQUESTS, readServers, serveRefusalCopy, shownRequests } from "../../src/editor-client/liveServersModel.ts";
import { wireError } from "../../src/features/ide/vfs/nodeFsClient.ts";

const URL_OK = `http://127.0.0.1:41234/p${"a".repeat(26)}/`;
const SERVER = { id: 1, name: "site", url: URL_OK, started: 5, log: [{ at: 6, path: "/", status: 200 }] };
const LOCAL = { kind: "local", readOnly: false } as const;

test("Start Live Server is on a local folder's own menu only, never on a row, a machine's or a Windows folder", () => {
  const ids = (at: Parameters<typeof desktopMenuItems>[0]) => desktopMenuItems(at).map((item) => item.id);
  assert.ok(ids({ row: false, held: null, edits: true, root: LOCAL }).includes("serveStart"));
  assert.ok(!ids({ row: true, file: true, name: "index.html", held: null, edits: true, root: LOCAL }).includes("serveStart"));
  assert.ok(!ids({ row: true, file: false, name: "site", held: null, edits: true, root: LOCAL }).includes("serveStart"));
  assert.ok(!ids({ row: false, held: null, edits: true, root: { kind: "machine", readOnly: false } }).includes("serveStart"));
  assert.ok(!ids({ row: false, held: null, edits: false, root: { kind: "local", readOnly: true } }).includes("serveStart"), "not on a Windows folder");
  const item = desktopMenuItems({ row: false, held: "held", edits: false, root: LOCAL }).find((one) => one.id === "serveStart");
  assert.deepEqual([item?.label, item?.disabled], ["Start Live Server", false], "a read-only folder can still be served");
});

test("a start names the folder alone, says where to stop it, and a Cancel says nothing", async () => {
  assert.deepEqual(hostRequest("serveStart", { root: "r1", rel: "sub/page.html" }), { op: "serveStart", fields: { root: "r1" } });
  const told: string[] = [];
  const asked: unknown[] = [];
  const client = { request: async (op: string, fields: Record<string, unknown>) => { asked.push([op, fields]); return { ok: true, id: 1, url: URL_OK }; } };
  await hostItemsOf({ client, link: { tell: () => {} } }, "r1", (line) => told.push(line))("serveStart", "");
  assert.deepEqual([asked, told], [[["serveStart", { root: "r1" }]], [SERVE_STARTED]]);
  const declined = { request: async () => { throw wireError("PermissionDenied", "declined"); } };
  assert.equal(await runHostItem(declined, "serveStart", { root: "r1", rel: "" }), null);
});

test("a refused start or stop reads as one fixed sentence per reason", () => {
  assert.match(serveRefusalCopy(wireError("PermissionDenied", "broad")) ?? "", /too much to serve/);
  assert.match(serveRefusalCopy(wireError("NoSpace", "limit")) ?? "", /Four Live Servers/);
  assert.match(serveRefusalCopy(wireError("Interrupted", "busy")) ?? "", /Another question/);
  assert.match(serveRefusalCopy(wireError("Unsupported")) ?? "", /no Live Server/);
  assert.match(serveRefusalCopy(wireError("Unsupported", "platform")) ?? "", /Windows/);
  assert.match(serveRefusalCopy(wireError("NotFound")) ?? "", /already stopped/);
  assert.equal(serveRefusalCopy(wireError("PermissionDenied", "declined")), null);
  assert.match(serveRefusalCopy(new Error("socket")) ?? "", /did not answer/);
  assert.equal(wireError("NoSpace", "limit") instanceof Error, true);
});

test("main's list is drawn only in the shape main sends; the newest requests first", () => {
  assert.deepEqual(readServers({ servers: [SERVER] }), [SERVER]);
  for (const bad of [
    { servers: [{ ...SERVER, url: "http://evil.example/" }] }, { servers: [{ ...SERVER, url: `${URL_OK}x` }] },
    { servers: [{ ...SERVER, id: "1" }] }, { servers: [{ ...SERVER, log: [{ at: 1, path: 3, status: 200 }] }] },
    { servers: "x" }, {},
  ]) assert.equal(readServers(bad as Record<string, unknown>), null, JSON.stringify(bad));
  const log = Array.from({ length: 30 }, (_, at) => ({ at, path: `/n${at}`, status: 200 }));
  const shown = shownRequests({ ...SERVER, log });
  assert.equal(shown.length, SHOWN_REQUESTS);
  assert.deepEqual([shown[0].path, shown.at(-1)?.path], ["/n29", "/n10"]);
});

test("a serves event reaches the Run panel's listener, and an overflow does too", async () => {
  const batches: unknown[][] = [[{ seq: 1, op: "serves" }], [{ seq: 2, op: "overflow" }]];
  let release: () => void = () => {};
  const done = new Promise<void>((resolve) => { release = resolve; });
  const client = createDesktopFsClient({
    post: async (body: Record<string, unknown>) => {
      if (body.op === "hello") return { status: 200, body: { ok: true, session: "s1" } };
      const events = batches.shift();
      if (!events) { release(); return new Promise(() => {}); }
      return { status: 200, body: { ok: true, events, next: 2 } };
    },
    onState: () => {},
    later: () => {},
  });
  let told = 0;
  const stop = client.onServesChanged?.(() => { told += 1; });
  await done;
  assert.equal(told, 2);
  stop?.();
  client.close();
});
