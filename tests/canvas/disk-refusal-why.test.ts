// A refused write's reason (writes contract, `why`): main answers a code and, from a closed set, a
// reason. The reason reaches FsError.detail only when it is in that set, and the tree shows a fixed
// line per code and per code:why, never the wire's own text. An unknown reason reads as its code.
import assert from "node:assert/strict";
import test from "node:test";

import { createDesktopFsClient, type FsAnswer } from "../../src/editor-client/desktopFsClient.ts";
import { refusalLine, wordingRefusals } from "../../src/editor-client/diskRefusals.ts";
import { fsError, isFsError } from "../../src/features/ide/vfs/errors.ts";
import { wireError } from "../../src/features/ide/vfs/nodeFsClient.ts";
import type { WorkspaceFileOps } from "../../src/features/ide/model/workspaceFileOps.ts";

const detailOf = (error: Error): string | undefined => (isFsError(error) ? error.detail : "not an FsError");

test("a why in the closed set reaches detail; any other why is dropped", () => {
  assert.equal(detailOf(wireError("PermissionDenied", "shared-path")), "shared-path");
  assert.equal(detailOf(wireError("Io", "no-trash")), "no-trash");
  assert.equal(detailOf(wireError("ReadOnly", "rm -rf / said the server")), undefined);
  assert.equal(detailOf(wireError("ReadOnly", 7)), undefined);
  assert.equal(detailOf(wireError("ReadOnly")), undefined);
});

test("the desktop client hands main's why to the error", async () => {
  const post = (body: Record<string, unknown>): Promise<FsAnswer> => {
    if (body.op === "hello") return Promise.resolve({ status: 200, body: { ok: true, session: "s1" } });
    if (body.op === "events") return new Promise(() => undefined);
    return Promise.resolve({ status: 200, body: { error: "ReadOnly", why: "server-read-only" } });
  };
  const client = createDesktopFsClient({ post, onState: () => undefined, later: () => undefined });
  await assert.rejects(client.request("mkdir", { root: "r", rel: "a" }), { code: "ReadOnly", detail: "server-read-only" });
  client.close();
});

test("each reason has its fixed line, whatever the op", () => {
  assert.equal(refusalLine("move", fsError("PermissionDenied", undefined, "shared-path")),
    "A folder on the way to this one can be changed by other accounts on that machine, so ASAP will not write here.");
  assert.equal(refusalLine("delete", fsError("Io", undefined, "no-trash")), "This could not be moved to the Trash, so it was not deleted.");
  assert.equal(refusalLine("create", fsError("ReadOnly", undefined, "server-read-only")),
    "That machine only lets this key read. Give the key write access there to edit.");
  assert.equal(refusalLine("save", fsError("Unsupported", undefined, "no-atomic-replace")),
    "That machine cannot replace a file safely, so saving over a file is off. New files and folders still work.");
});

test("every reason of the closed set has a line of its own", () => {
  const whys: Array<[Parameters<typeof fsError>[0], string]> = [
    ["Io", "no-trash"], ["Unsupported", "link"], ["PermissionDenied", "git"], ["ReadOnly", "page"],
    ["TooLarge", "too-large"], ["PermissionDenied", "shared-path"], ["ReadOnly", "not-yours"],
    ["ReadOnly", "unsafe-rename"], ["Unsupported", "no-atomic-replace"], ["Unsupported", "name"],
    ["ReadOnly", "server-read-only"],
  ];
  for (const [code, why] of whys) {
    assert.notEqual(refusalLine("rename", fsError(code, undefined, why)), refusalLine("rename", fsError(code)), `${code}:${why}`);
  }
});

test("an unknown reason, or none, reads as the code's line for that op; a code with no line has none", () => {
  const plain = refusalLine("move", fsError("AlreadyExists"));
  assert.match(plain ?? "", /already has something with this name/);
  assert.equal(refusalLine("move", fsError("AlreadyExists", undefined, "made-up")), plain);
  assert.equal(refusalLine("rename", fsError("Io")), undefined);
  assert.equal(refusalLine("rename", new Error("boom")), undefined);
});

test("every op of the tree says a refusal as its line, and keeps the error as the cause", async () => {
  const refused = fsError("PermissionDenied", undefined, "shared-path");
  const fail = async () => { throw refused; };
  const ops = wordingRefusals({ createFile: fail, createDir: fail, rename: fail, move: fail, remove: fail } as unknown as WorkspaceFileOps);
  for (const run of [() => ops.createFile("a"), () => ops.createDir("a"), () => ops.rename("a", "b"), () => ops.move("a", "b"), () => ops.remove("a")]) {
    await assert.rejects(run(), (error: Error) => /other accounts on that machine/.test(error.message) && error.cause === refused);
  }
});

test("groot #233: a refused drop or paste says which end it lost", () => {
  for (const why of ["drag-ended", "source-gone", "target-gone"]) assert.equal(detailOf(wireError("NotFound", why)), why);
  const said = (op: "drop" | "paste", why?: string) => refusalLine(op, fsError("NotFound", undefined, why));
  assert.equal(said("drop", "drag-ended"), "This drag ended or timed out before it landed, so nothing moved. Drag it again.");
  assert.equal(said("drop", "source-gone"), "What was dragged is no longer there, so nothing moved.");
  assert.equal(said("drop", "target-gone"), "The folder it was dropped in is no longer there, so nothing moved.");
  assert.equal(said("paste", "source-gone"), "What was copied is no longer there, so nothing was pasted.");
  assert.equal(said("paste", "target-gone"), "The folder to paste into is no longer there, so nothing was pasted.");
  assert.equal(said("drop"), "What was dragged, or the folder it was dropped in, is no longer there, so nothing moved.");
  assert.equal(said("paste"), "Nothing to paste: copy or cut something first, or what was copied is gone.");
});
