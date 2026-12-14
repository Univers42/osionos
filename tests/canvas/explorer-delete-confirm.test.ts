// On the desktop, main's own box is the only confirmation of a delete (WRITES-CONTRACT, MW15): the
// tree sends the delete at once and draws no question of its own. Everywhere else the tree keeps its
// own confirm, as before.
import assert from "node:assert/strict";
import test from "node:test";

import { createDiskOps } from "../../src/editor-client/diskOps.ts";
import { confirmsDeleteInFrame } from "../../src/editor-client/desktopSession.ts";
import { pendingStarter } from "../../src/features/ide/ui/explorerPending.ts";
import type { ExplorerPending } from "../../src/features/ide/ui/explorerContext.ts";
import type { NodeFsClient } from "../../src/features/ide/vfs/nodeFsClient.ts";

function recorder() {
  const pending: Array<ExplorerPending | null> = [];
  const deleted: string[] = [];
  return { pending, deleted, actions: { setPending: (next: ExplorerPending | null) => { pending.push(next); }, confirmDelete: (rel: string) => { deleted.push(rel); } } };
}

test("a tree whose host confirms deletes sends a delete at once, with no question", () => {
  const seen = recorder();
  pendingStarter({ readOnly: false, confirmsDelete: false }, seen.actions)({ type: "delete", rel: "a/b.md" });
  assert.deepEqual([seen.pending, seen.deleted], [[], ["a/b.md"]]);
});

test("a tree with its own confirm asks first, and rename is an inline flow either way", () => {
  for (const confirmsDelete of [true, false]) {
    const seen = recorder();
    const start = pendingStarter({ readOnly: false, confirmsDelete }, seen.actions);
    start({ type: "rename", rel: "x" });
    if (confirmsDelete) start({ type: "delete", rel: "y" });
    const expected = confirmsDelete ? [{ type: "rename", rel: "x" }, { type: "delete", rel: "y" }] : [{ type: "rename", rel: "x" }];
    assert.deepEqual([seen.pending, seen.deleted], [expected, []]);
  }
});

test("a read-only tree starts nothing", () => {
  const seen = recorder();
  const start = pendingStarter({ readOnly: true, confirmsDelete: false }, seen.actions);
  start({ type: "delete", rel: "a" });
  start({ type: "rename", rel: "a" });
  assert.deepEqual([seen.pending, seen.deleted], [[], []]);
});

test("not desktop: the frame keeps its own delete confirm; the desktop leaves it to main's box", () => {
  assert.equal(confirmsDeleteInFrame({}), true);
  assert.equal(confirmsDeleteInFrame({ desktop: false }), true);
  assert.equal(confirmsDeleteInFrame({ desktop: true }), false);
  assert.equal(confirmsDeleteInFrame({ desktop: true, machine: "0f8e2a4c-1b3d-4e5f-8a9b-0c1d2e3f4a5b" }), false);
});

test("a delete its owner declined in main's box is a quiet no-op, and the tree sends only root, rel and recursive", async () => {
  const sent: Array<[string, Record<string, unknown>]> = [];
  const client = {
    request: async (op: string, fields: Record<string, unknown>) => { sent.push([op, fields]); return { ok: true, deleted: false }; },
    onWatch: () => () => undefined,
    onRootsChanged: () => () => undefined,
    close: () => undefined,
  } as NodeFsClient;
  await createDiskOps(client, "r1").ops.remove("docs/a.md");
  assert.deepEqual(sent.filter(([op]) => op === "delete"), [["delete", { root: "r1", rel: "docs/a.md", recursive: true }]]);
});
