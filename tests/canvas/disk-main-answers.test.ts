// Main's rename/delete answers beyond the writes contract (W1): a folder's delete must say
// recursive, a delete whose item changed while main's box was open answers Conflict, a case-only
// rename on a case-blind disk answers AlreadyExists, and a declined rename box answers a bare
// PermissionDenied. The tree words each with a fixed line and never treats a declined delete as a failure.
import assert from "node:assert/strict";
import test from "node:test";

import { createDiskOps } from "../../src/editor-client/diskOps.ts";
import { refusalLine, wordingRefusals } from "../../src/editor-client/diskRefusals.ts";
import { fsError, isFsError } from "../../src/features/ide/vfs/errors.ts";
import { DiskConflict, wireError, type NodeFsClient } from "../../src/features/ide/vfs/nodeFsClient.ts";

type Sent = { op: string; fields: Record<string, unknown> };

function clientAnswering(answer: (op: string) => Record<string, unknown>, sent: Sent[]): NodeFsClient {
  return {
    request: async (op, fields) => { sent.push({ op, fields }); return answer(op); },
    onWatch: () => () => undefined,
    onRootsChanged: () => () => undefined,
    close: () => undefined,
  };
}

test("a delete says recursive for a folder and a file alike, so main never answers IsADirectory", async () => {
  const sent: Sent[] = [];
  const { ops } = createDiskOps(clientAnswering(() => ({ ok: true, deleted: true }), sent), "root-1");
  await ops.remove("docs");
  await ops.remove("docs/a.md");
  assert.deepEqual(sent.map((s) => [s.op, s.fields.rel, s.fields.recursive]), [["delete", "docs", true], ["delete", "docs/a.md", true]]);
});

test("a declined delete box is no failure: the delete resolves and says nothing", async () => {
  const { ops } = createDiskOps(clientAnswering(() => ({ ok: true, deleted: false }), []), "root-1");
  await assert.doesNotReject(wordingRefusals(ops).remove("docs"));
});

test("Conflict is a code of the closed set, still the save's conflict, and never read as Io", () => {
  const error = wireError("Conflict");
  assert.ok(isFsError(error));
  assert.equal(error.code, "Conflict");
  assert.ok(error instanceof DiskConflict);
});

test("a delete that changed while main asked says nothing was deleted", async () => {
  const line = "This changed while ASAP was asking, so nothing was deleted. Try again.";
  assert.equal(refusalLine("delete", wireError("Conflict")), line);
  const ops = wordingRefusals({ remove: async () => { throw wireError("Conflict"); } } as never);
  await assert.rejects(ops.remove("a"), { message: line });
});

test("a taken name on rename does not claim another file by a different name", () => {
  assert.equal(refusalLine("rename", fsError("AlreadyExists")),
    "A file or folder with this name is already there (names may ignore case on this disk).");
});

test("a declined rename box or a protected item says it was not renamed; another folder says names stay in theirs", () => {
  assert.equal(refusalLine("rename", fsError("PermissionDenied")), "This was not renamed: it is protected, or the change was declined.");
  assert.equal(refusalLine("rename", fsError("PermissionDenied", undefined, "git")),
    "This is, holds or leads into a .git folder, which ASAP leaves as it is.");
  assert.equal(refusalLine("rename", fsError("Unsupported")), "A name can change only within its folder, and never over another item.");
});
