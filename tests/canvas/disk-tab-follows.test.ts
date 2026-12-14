// A tab follows its file (machines-writes ruling MW19): once main answers a rename, every open tab of
// that file, or of a file under that folder, means the new place and keeps its text; a deleted file's
// tab says so; and a save from a tab whose file vanished never re-creates it (create:false).
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const stored = new Map<string, string>();
Reflect.set(globalThis, "localStorage", { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => { stored.set(key, value); } });

const { fileForKey, keyForFile, moveFiles } = await import("../../src/editor-client/fileKeys.ts");
const { createDiskOps, tellingMoves, tellingRenames } = await import("../../src/editor-client/diskOps.ts");
const { SAVE_WORDS, SaveNotice, shownSaveState } = await import("../../src/editor-client/SaveNotice.tsx");
const { fsError, isFsError } = await import("../../src/features/ide/vfs/errors.ts");
type NodeFsClient = import("../../src/features/ide/vfs/nodeFsClient.ts").NodeFsClient;

const ROOT = "d15c5a0be0000003";

const opsAnswering = (fail: boolean) => ({
  rename: async () => { if (fail) throw fsError("ReadOnly"); },
  remove: async () => { if (fail) throw fsError("ReadOnly"); },
}) as never;

test("a rename main answered is told with the file's new place in the same folder", async () => {
  const moved: string[][] = [];
  const ops = tellingRenames(opsAnswering(false), { onMoved: (from, to) => moved.push([from, to]), onRemoved: () => undefined });
  await ops.rename("docs/a.md", "b.md");
  await ops.rename("top.md", "next.md");
  assert.deepEqual(moved, [["docs/a.md", "docs/b.md"], ["top.md", "next.md"]]);
});

test("a refused rename or delete tells nothing, so no tab moves or goes", async () => {
  const told: string[] = [];
  const ops = tellingRenames(opsAnswering(true), { onMoved: () => told.push("moved"), onRemoved: () => told.push("removed") });
  await assert.rejects(ops.rename("a.md", "b.md"));
  await assert.rejects(ops.remove("a.md"));
  assert.deepEqual(told, []);
});

test("a delete main answered is told, so open tabs look again", async () => {
  const removed: string[] = [];
  const ops = tellingRenames(opsAnswering(false), { onMoved: () => undefined, onRemoved: (rel) => removed.push(rel) });
  await ops.remove("docs");
  assert.deepEqual(removed, ["docs"]);
});

test("a tab under a renamed folder follows it", async () => {
  const inside = keyForFile({ root: ROOT, rel: "docs/deep/x.md" });
  const ops = tellingRenames(opsAnswering(false), { onMoved: (from, to) => moveFiles(ROOT, from, to), onRemoved: () => undefined });
  await ops.rename("docs", "notes");
  assert.deepEqual(fileForKey(inside), { root: ROOT, rel: "notes/deep/x.md" });
});

test("not desktop: the plain ops' rename tells no tab, as before", async () => {
  const told: string[] = [];
  await tellingMoves(opsAnswering(false), () => told.push("moved")).rename("a.md", "b.md");
  assert.deepEqual(told, []);
});

test("a save from a tab is sent with create:false, so a vanished file answers NotFound and is not made again", async () => {
  const sent: Array<Record<string, unknown>> = [];
  const client = {
    request: async (op: string, fields: Record<string, unknown>) => { if (op === "write") sent.push(fields); throw fsError("NotFound"); },
    onWatch: () => () => undefined,
    onRootsChanged: () => () => undefined,
    close: () => undefined,
  } as NodeFsClient;
  const error = await createDiskOps(client, ROOT).provider.saveOver("docs/a.md", new TextEncoder().encode("hi"), "abc").catch((caught: unknown) => caught);
  assert.equal(isFsError(error) && error.code, "NotFound");
  assert.equal(sent.length, 1);
  assert.equal(sent[0]?.create, false);
  assert.equal(sent[0]?.rel, "docs/a.md");
});

test("a tab says its file is gone only while it still means the place found missing", () => {
  assert.equal(shownSaveState({ gone: false, missingAt: "a.md", rel: "a.md", saveState: "saved" }), "deleted");
  // A watch event raced the rename: the old place was missing, the tab now means the new one.
  assert.equal(shownSaveState({ gone: false, missingAt: "a.md", rel: "b.md", saveState: "saved" }), "saved");
  assert.equal(shownSaveState({ gone: false, missingAt: null, rel: "a.md", saveState: "conflict" }), "conflict");
  assert.equal(shownSaveState({ gone: true, missingAt: "a.md", rel: "a.md", saveState: "saved" }), "gone");
});

test("a deleted file's notice says the file is gone and the changes are not saved, with nothing to press", () => {
  const html = renderToStaticMarkup(React.createElement(SaveNotice, { state: "deleted", onKeepMine: () => undefined, onTakeDisk: () => undefined, onAllowEdits: () => undefined }));
  assert.match(html, /This file was deleted or moved away, so your changes are not saved\./);
  assert.equal(html.includes("<button"), false);
  assert.equal(SAVE_WORDS.deleted, "File deleted");
});
