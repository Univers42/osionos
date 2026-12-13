// The folder view's creates in the desktop files edition (groot ADR 0099): a folder its owner has
// not opened for edits answers ReadOnly, and the view then asks once, in main's own box, and makes
// the file again on a yes. Any other refusal, and a no, reach the person as they came.
import assert from "node:assert/strict";
import test from "node:test";

import { askingToEdit } from "../../src/editor-client/diskOps.ts";
import { fsError } from "../../src/features/ide/vfs/errors.ts";
import type { WorkspaceFileOps } from "../../src/features/ide/model/workspaceFileOps.ts";

function opsRefusing(code: "ReadOnly" | "AlreadyExists", times: number) {
  const made: string[] = [];
  let refusals = times;
  const make = async (rel: string) => {
    if (refusals > 0) { refusals -= 1; throw fsError(code); }
    made.push(rel);
  };
  return { made, ops: { createFile: make, createDir: make } as unknown as WorkspaceFileOps };
}

test("a read-only refusal asks once and makes the file after a yes", async () => {
  const { made, ops } = opsRefusing("ReadOnly", 1);
  let asked = 0;
  await askingToEdit(ops, async () => { asked += 1; return true; }).createFile("notes.omd");
  assert.deepEqual([asked, made], [1, ["notes.omd"]]);
});

test("a no leaves the folder as it was and reports the refusal", async () => {
  const { made, ops } = opsRefusing("ReadOnly", 1);
  await assert.rejects(askingToEdit(ops, async () => false).createDir("docs"), { code: "ReadOnly" });
  assert.deepEqual(made, []);
});

test("another refusal is not a question, and a writable folder is never asked", async () => {
  let asked = 0;
  const allow = async () => { asked += 1; return true; };
  await assert.rejects(askingToEdit(opsRefusing("AlreadyExists", 1).ops, allow).createFile("a"), { code: "AlreadyExists" });
  const open = opsRefusing("ReadOnly", 0);
  await askingToEdit(open.ops, allow).createFile("b");
  assert.deepEqual([asked, open.made], [0, ["b"]]);
});
