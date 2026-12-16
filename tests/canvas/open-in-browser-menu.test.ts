// Open in Browser in the desktop tree (groot ADR 0117 HL14 HL15, asap #243): offered on an HTML page of
// this computer only, run by main from root + rel, and the owner's own Cancel in main's box says nothing.
import assert from "node:assert/strict";
import test from "node:test";

import { menuRunners } from "@/editor-client/DesktopRowMenu";
import { runHostItem } from "@/editor-client/desktopHostActions";
import { desktopMenuItems, type MenuRoot } from "@/editor-client/desktopMenu";
import { refusalLine } from "@/editor-client/diskRefusals";
import { wireError } from "@/features/ide/vfs/nodeFsClient";
import type { ExplorerMenuRequest } from "@/features/ide/ui/useExplorerController";

const LOCAL: MenuRoot = { kind: "local", readOnly: false };
const offers = (name: string, root: MenuRoot = LOCAL, row = true) =>
  desktopMenuItems({ row, file: row, name, held: null, edits: true, root }).some((item) => item.id === "openInBrowser");

test("an HTML page of this computer offers Open in Browser, right after Open Live Preview", () => {
  for (const name of ["index.html", "a.HTM", "b.xhtml"]) assert.equal(offers(name), true, name);
  const labels = desktopMenuItems({ row: true, file: true, name: "index.html", held: null, edits: true, root: LOCAL }).map((item) => item.label);
  assert.equal(labels[labels.indexOf("Open Live Preview") + 1], "Open in Browser");
});

test("no Open in Browser on another type, a folder header or a machine's page; a read-only folder's page keeps it, since it writes nothing", () => {
  assert.equal(offers("notes.md"), false);
  assert.equal(offers("a.html.txt"), false);
  assert.equal(offers("", LOCAL, false), false);
  assert.equal(offers("index.html", { kind: "machine", readOnly: false }), false);
  assert.equal(offers("index.html", { kind: "local", readOnly: true }), true);
});

test("the row runs main's host item, naming no path", () => {
  const asked: string[] = [];
  const noop = () => undefined;
  const request = { rel: "site/index.html", kind: "file", open: noop, collapseAll: noop, create: noop, rename: noop, remove: noop } as unknown as ExplorerMenuRequest;
  const clip = { cut: async () => undefined, copy: async () => undefined, paste: async () => undefined, duplicate: async () => undefined };
  menuRunners(request, { clip, onClipFailed: noop, onHost: (id) => asked.push(id), onAllowEdits: noop, onMakeReadOnly: noop, onOpenToSide: noop }).openInBrowser();
  assert.deepEqual(asked, ["openInBrowser"]);
});

test("main's yes and the owner's Cancel both say nothing; a refusal says why", async () => {
  const sent: unknown[] = [];
  const client = (answer: Error | null) => ({ request: async (op: string, fields: Record<string, unknown>) => { sent.push([op, fields]); if (answer) throw answer; return {}; } });
  const at = { root: "r1", rel: "site/index.html" };
  assert.equal(await runHostItem(client(null), "openInBrowser", at), null);
  assert.equal(await runHostItem(client(wireError("PermissionDenied", "declined")), "openInBrowser", at), null);
  assert.match(await runHostItem(client(wireError("Unsupported", "not-html")), "openInBrowser", at) ?? "", /Only an HTML page/u);
  assert.deepEqual(sent[0], ["openInBrowser", { root: "r1", rel: "site/index.html" }]);
});

test("every refusal main answers Open in Browser with has its own sentence", () => {
  const line = (code: string, why?: string) => refusalLine("openInBrowser", wireError(code, why));
  assert.match(line("PermissionDenied", "private") ?? "", /hidden or is ASAP's own data/u);
  assert.match(line("Conflict") ?? "", /changed while ASAP was asking/u);
  assert.match(line("Io") ?? "", /browser did not start/u);
  assert.match(line("Interrupted") ?? "", /Another question is still open/u);
  assert.match(line("Unsupported", "machine") ?? "", /another machine/u);
});
