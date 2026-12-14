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

// WRITES-CONTRACT: rename and delete in a folder its owner has not opened ask the same once.
test("a rename or a delete that a read-only folder refuses asks once and is sent again after a yes", async () => {
  const sent: string[] = [];
  const send = (op: string) => {
    let refused = false;
    return async (rel: string) => {
      if (!refused) { refused = true; throw fsError("ReadOnly"); }
      sent.push(`${op} ${rel}`);
    };
  };
  const ops = { rename: send("rename"), remove: send("delete") } as unknown as WorkspaceFileOps;
  let asked = 0;
  const asking = askingToEdit(ops, async () => { asked += 1; return true; });
  await asking.rename("a.md", "b.md");
  await asking.remove("c.md");
  assert.deepEqual([asked, sent], [2, ["rename a.md", "delete c.md"]]);
});

test("a read-only refusal that names main's reason is not a question: allowing edits would not change it", async () => {
  let asked = 0;
  const refuse = async () => { throw fsError("ReadOnly", undefined, "server-read-only"); };
  const ops = { createFile: refuse, rename: refuse, remove: refuse } as unknown as WorkspaceFileOps;
  const asking = askingToEdit(ops, async () => { asked += 1; return true; });
  for (const run of [() => asking.createFile("a"), () => asking.rename("a", "b"), () => asking.remove("a")]) {
    await assert.rejects(run(), { code: "ReadOnly" });
  }
  assert.equal(asked, 0);
});
