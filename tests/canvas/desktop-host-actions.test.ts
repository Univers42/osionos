// The Explorer's host items reach main as root + rel only (ruling workbench WB5 WB6 WB10, LF25), and a
// refusal comes back as one fixed sentence, never the wire's code.
import assert from "node:assert/strict";
import test from "node:test";

import { hostItemsOf, hostRequest, runHostItem } from "@/editor-client/desktopHostActions";
import { EDITOR_SHOW_TERMINAL } from "@/features/machines/model/editorFrameProtocol";
import { fsError } from "@/features/ide/vfs/errors";
import { wireError } from "@/features/ide/vfs/nodeFsClient";

const at = { root: "r1", rel: "notes/a.md" };

test("each item is one op of main's, named by root and rel, with no path field", () => {
  assert.deepEqual(hostRequest("reveal", at), { op: "reveal", fields: { root: "r1", rel: "notes/a.md" } });
  assert.deepEqual(hostRequest("openTerminal", at), { op: "openTerminal", fields: { root: "r1", rel: "notes/a.md" } });
  assert.deepEqual(hostRequest("copyPath", at), { op: "copyPath", fields: { root: "r1", rel: "notes/a.md", relative: false } });
  assert.deepEqual(hostRequest("copyRelPath", at), { op: "copyPath", fields: { root: "r1", rel: "notes/a.md", relative: true } });
  for (const id of ["reveal", "openTerminal", "copyPath", "copyRelPath"] as const) {
    assert.deepEqual(Object.keys(hostRequest(id, at).fields).filter((key) => /path/i.test(key)), []);
  }
});

test("a done item says nothing; it asks main exactly once", async () => {
  const asked: unknown[] = [];
  const client = { request: async (op: string, fields: Record<string, unknown>) => { asked.push([op, fields]); return {}; } };
  assert.equal(await runHostItem(client, "copyRelPath", at), null);
  assert.deepEqual(asked, [["copyPath", { root: "r1", rel: "notes/a.md", relative: true }]]);
});

test("a refusal comes back as its sentence, keyed by why first and by op second", async () => {
  const refusing = (error: Error) => ({ request: async () => { throw error; } });
  assert.match(await runHostItem(refusing(wireError("Unsupported", "machine")), "reveal", at) ?? "", /machine/);
  assert.match(await runHostItem(refusing(wireError("PermissionDenied", "unsafe-name")), "copyPath", at) ?? "", /control character/);
  assert.match(await runHostItem(refusing(wireError("PermissionDenied", "git")), "openTerminal", at) ?? "", /\.git/);
  assert.match(await runHostItem(refusing(fsError("PermissionDenied")), "openTerminal", at) ?? "", /terminal/i);
  assert.match(await runHostItem(refusing(fsError("Unsupported")), "reveal", at) ?? "", /cannot/);
  assert.match(await runHostItem(refusing(new Error("socket closed")), "reveal", at) ?? "", /not answer/);
});

test("the two new whys survive the wire's closed set; anything else is still dropped", () => {
  const detailOf = (error: Error) => (error as { detail?: string }).detail;
  assert.equal(detailOf(wireError("Unsupported", "machine")), "machine");
  assert.equal(detailOf(wireError("PermissionDenied", "unsafe-name")), "unsafe-name");
  assert.equal(detailOf(wireError("PermissionDenied", "/home/someone")), undefined);
});

test("a terminal main opened shows the panel; a refused item tells its line and shows nothing", async () => {
  const told: unknown[] = [];
  const lines: string[] = [];
  const session = (answer: () => Promise<unknown>) => ({ client: { request: answer }, link: { tell: (message: unknown) => told.push(message) } });
  await hostItemsOf(session(async () => ({})), "r1", (line) => lines.push(line))("openTerminal", "");
  await hostItemsOf(session(async () => ({})), "r1", (line) => lines.push(line))("copyPath", "a");
  await hostItemsOf(session(async () => { throw wireError("Unsupported", "machine"); }), "r1", (line) => lines.push(line))("openTerminal", "");
  assert.deepEqual(told, [{ type: EDITOR_SHOW_TERMINAL }]);
  assert.equal(lines.length, 1);
  assert.match(lines[0] ?? "", /another machine/);
});
