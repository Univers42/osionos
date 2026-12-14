// The file editor's right-click adds VS Code's path items, the reveals and the terminal beside Monaco's
// own (ruling workbench WB3, design U1); main runs the host ones from root + rel (LF25), and a frame
// told a key by the app runs the same items for the file that key names.
import assert from "node:assert/strict";
import test from "node:test";

import { runKeyedHostItem } from "@/editor-client/desktopHostActions";
import { addFileActions, fileActionItems } from "@/editor-client/fileEditorActions";
import { keyForFile } from "@/editor-client/fileKeys";
import { ancestorsOf } from "@/features/ide/ui/useExplorerReveal";

test("the items are VS Code's, with the reveal named for this computer's desktop", () => {
  assert.deepEqual(fileActionItems("mac").map((item) => item.label), [
    "Copy Path", "Copy Relative Path", "Reveal in Finder", "Reveal in Explorer View", "Open in Integrated Terminal",
  ]);
  assert.equal(fileActionItems("windows")[2]?.label, "Reveal in File Explorer");
  assert.equal(fileActionItems("linux")[2]?.label, "Open Containing Folder");
});

test("they sit after Monaco's Cut, Copy and Paste, in two groups, and each runs its own id", () => {
  const added: { id: string; label: string; contextMenuGroupId: string; contextMenuOrder: number; run(): void }[] = [];
  let disposed = 0;
  const ran: string[] = [];
  const stop = addFileActions({ addAction: (action) => { added.push(action); return { dispose: () => { disposed += 1; } }; } }, "mac", (id) => ran.push(id));
  for (const action of added) assert.ok(action.contextMenuGroupId > "9_cutcopypaste", action.contextMenuGroupId);
  assert.equal(new Set(added.map((action) => action.contextMenuGroupId)).size, 2);
  assert.equal(new Set(added.map((action) => action.id)).size, 5);
  for (const action of added) action.run();
  assert.deepEqual(ran, ["copyPath", "copyRelPath", "reveal", "revealInExplorer", "openTerminal"]);
  stop();
  assert.equal(disposed, 5);
});

test("a host item the app names by key goes to main as that file's root and rel", async () => {
  const asked: unknown[] = [];
  const session = { client: { request: async (op: string, fields: Record<string, unknown>) => { asked.push([op, fields]); return {}; } }, link: { tell: () => undefined } };
  const key = keyForFile({ root: "r9", rel: "src/a.ts" });
  await runKeyedHostItem(session, key, "copyRelPath", () => undefined);
  assert.deepEqual(asked, [["copyPath", { root: "r9", rel: "src/a.ts", relative: true }]]);
});

test("a key this frame does not know runs nothing", async () => {
  const asked: unknown[] = [];
  const session = { client: { request: async (op: string) => { asked.push(op); return {}; } }, link: { tell: () => undefined } };
  await runKeyedHostItem(session, "zzzzzzzzzzzzzzzzzzzz", "reveal", () => undefined);
  assert.deepEqual(asked, []);
});

test("a reveal opens every folder above the file, outermost first, and none for a top-level file", () => {
  assert.deepEqual(ancestorsOf("a/b/c.ts"), ["a", "a/b"]);
  assert.deepEqual(ancestorsOf("c.ts"), []);
});
