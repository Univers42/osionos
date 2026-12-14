// A row moved inside a folder of this computer (ruling 2026-12-13 amendment E): the desktop sends
// main's own move op and never a name (LF65), and every open tab's key follows the file, so a
// save can never land on whatever takes the old place (LF68).
import assert from "node:assert/strict";
import test from "node:test";

const stored = new Map<string, string>();
Reflect.set(globalThis, "localStorage", { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => { stored.set(key, value); } });

const { fileForKey, keyForFile, moveFiles } = await import("../../src/editor-client/fileKeys.ts");
const { askingToEdit, tellingMoves } = await import("../../src/editor-client/diskOps.ts");
const { wordingRefusals } = await import("../../src/editor-client/diskRefusals.ts");
const { fsError } = await import("../../src/features/ide/vfs/errors.ts");

const ROOT = "d15c5a0be0000001";
const OTHER = "d15c5a0be0000002";

test("LF68: after a folder moves, a tab opened on a file under it means the file's new place", () => {
  const inside = keyForFile({ root: ROOT, rel: "a/x" });
  const itself = keyForFile({ root: ROOT, rel: "a" });
  const lookalike = keyForFile({ root: ROOT, rel: "ab/x" });
  const elsewhere = keyForFile({ root: OTHER, rel: "a/x" });
  moveFiles(ROOT, "a", "b");
  assert.deepEqual(fileForKey(inside), { root: ROOT, rel: "b/x" });
  assert.deepEqual(fileForKey(itself), { root: ROOT, rel: "b" });
  assert.deepEqual(fileForKey(lookalike), { root: ROOT, rel: "ab/x" });
  assert.deepEqual(fileForKey(elsewhere), { root: OTHER, rel: "a/x" });
  // A file made afterwards at the old place is another file with another key: the tab's save cannot reach it.
  assert.notEqual(keyForFile({ root: ROOT, rel: "a/x" }), inside);
  assert.deepEqual(fileForKey(inside), { root: ROOT, rel: "b/x" });
});

test("LF65: the desktop's move names the row and the folder, and the page learns the new place only after a yes", async () => {
  const sent: unknown[] = [];
  const moved: unknown[] = [];
  const plain = { move: async () => { throw new Error("the ops' own move is not used on the desktop"); } } as never;
  const ops = tellingMoves(plain, (from, to) => moved.push([from, to]), async (rel, toDir) => { sent.push({ rel, toDir }); });
  await ops.move("a/x", "b");
  await ops.move("b/x", "");
  assert.deepEqual(sent, [{ rel: "a/x", toDir: "b" }, { rel: "b/x", toDir: "" }]);
  assert.deepEqual(moved, [["a/x", "b/x"], ["b/x", "x"]]);
  const refusing = tellingMoves(plain, (from, to) => moved.push([from, to]), async () => { throw fsError("AlreadyExists"); });
  await assert.rejects(refusing.move("x", "b"), { code: "AlreadyExists" });
  assert.equal(moved.length, 2, "a refused move tells nobody");
});

test("a move a read-only folder refuses asks once, like a new file does", async () => {
  let refusals = 1;
  let asked = 0;
  const done: string[] = [];
  const ops = { createFile: async () => undefined, createDir: async () => undefined, move: async (rel: string) => { if (refusals > 0) { refusals -= 1; throw fsError("ReadOnly"); } done.push(rel); } } as never;
  await askingToEdit(ops, async () => { asked += 1; return true; }).move("a/x", "b");
  assert.deepEqual([asked, done], [1, ["a/x"]]);
});

test("without the desktop the ops' own move runs, and tabs follow it the same way", async () => {
  const moved: unknown[] = [];
  const own: unknown[] = [];
  const ops = tellingMoves({ move: async (rel: string, dir: string) => { own.push([rel, dir]); } } as never, (from, to) => moved.push([from, to]));
  await ops.move("a/x", "b");
  assert.deepEqual([own, moved], [[["a/x", "b"]], [["a/x", "b/x"]]]);
});

test("LF67: a refused move reads as a sentence, and an error the list does not know stays itself", async () => {
  const refusing = (code: Parameters<typeof fsError>[0]) => wordingRefusals({ move: async () => { throw fsError(code); } } as never);
  await assert.rejects(refusing("Unsupported").move("a", "b"), { message: /from one disk to another/ });
  await assert.rejects(refusing("AlreadyExists").move("a", "b"), { message: /already has something with this name/ });
  await assert.rejects(refusing("Io").move("a", "b"), { code: "Io" });
});
