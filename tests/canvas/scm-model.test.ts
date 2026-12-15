// The files edition's Source Control panel (groot ADR 0109 U3): main's porcelain-v2 codes become the
// panel's groups, a refusal's why becomes one fixed line, and a diff becomes coloured lines.
import assert from "node:assert/strict";
import test from "node:test";

import { EDITOR_SCM, readAppToEditor } from "../../src/features/machines/model/editorFrameProtocol.ts";
import { wireError } from "../../src/features/ide/vfs/nodeFsClient.ts";
import { branchLabel, commitMessageProblem, diffLines, MACHINE_NOTE, refusalCopy, scmGroups, writeControls, type ScmFile } from "../../src/editor-client/scmModel.ts";

const file = (rel: string, x: string, y: string, extra: Partial<ScmFile> = {}): ScmFile => ({ rel, x, y, ...extra });

test("a file lands in staged, changes or untracked by its two codes, and a conflict only in conflicts", () => {
  const groups = scmGroups([
    file("both.txt", "M", "M"),
    file("staged.txt", "A", "."),
    file("changed.txt", ".", "D"),
    file("new.txt", "?", "?"),
    file("clash.txt", "U", "U", { conflict: true }),
  ]);
  assert.deepEqual(groups.staged.map((f) => f.rel), ["both.txt", "staged.txt"]);
  assert.deepEqual(groups.changes.map((f) => f.rel), ["both.txt", "changed.txt"]);
  assert.deepEqual(groups.untracked.map((f) => f.rel), ["new.txt"]);
  assert.deepEqual(groups.conflicts.map((f) => f.rel), ["clash.txt"]);
});

test("the branch line names the branch, a detached head, a repository with no commit, and how far it is from upstream", () => {
  const base = { branch: "main", detached: false, initial: false, upstream: null, ahead: 0, behind: 0 };
  assert.equal(branchLabel(base), "main");
  assert.equal(branchLabel({ ...base, branch: null, detached: true }), "Detached HEAD");
  assert.equal(branchLabel({ ...base, initial: true }), "main (no commits yet)");
  assert.equal(branchLabel({ ...base, upstream: "origin/main", ahead: 2, behind: 1 }), "main ↑2 ↓1");
});

test("every git why main sends survives the wire and reads as one fixed line", () => {
  for (const why of ["not-a-repo", "git-missing", "git-failed", "timeout", "git-identity", "read-only", "git-off", "busy", "machine"]) {
    const error = wireError("Unsupported", why);
    assert.equal((error as { detail?: string }).detail, why, why);
    assert.notEqual(refusalCopy(error), refusalCopy(new Error("other")), why);
  }
  assert.equal(refusalCopy(wireError("Unsupported", "machine")), MACHINE_NOTE);
  assert.equal(MACHINE_NOTE, "Source control works on folders of this computer.");
});

test("a diff becomes lines kinded by their first character, headers apart from additions", () => {
  const lines = diffLines("diff --git a/a b/a\n--- a/a\n+++ b/a\n@@ -1 +1 @@\n-old\n+new\n same\n");
  assert.deepEqual(lines.map((l) => l.kind), ["meta", "meta", "meta", "hunk", "del", "add", "context"]);
  assert.equal(lines[5].text, "+new");
});

test("a huge diff is cut and says so", () => {
  const lines = diffLines("+x\n".repeat(6000));
  assert.equal(lines.length, 5001);
  assert.equal(lines.at(-1)?.kind, "meta");
});

test("the app may turn a files frame into the Source Control view, and the message carries nothing else", () => {
  assert.deepEqual(readAppToEditor({ type: EDITOR_SCM, root: "/etc" }), { type: EDITOR_SCM });
  assert.equal(readAppToEditor({ type: "osionos-editor/scm-x" }), null);
});

test("a commit message main would refuse is caught before it is sent (WB34)", () => {
  assert.equal(commitMessageProblem("fix: a typo\n\nbody"), null);
  assert.match(commitMessageProblem("  \n") ?? "", /message/);
  assert.match(commitMessageProblem("a\0b") ?? "", /character/);
  assert.equal(commitMessageProblem("é".repeat(4096)), null);
  assert.match(commitMessageProblem("é".repeat(4097)) ?? "", /8 KiB/);
});

test("stage and commit show only when main writes and the folder's owner allowed edits (WB36, LF34)", () => {
  assert.equal(writeControls(false, true), "none");
  assert.equal(writeControls(true, false), "ask");
  assert.equal(writeControls(true, true), "shown");
  assert.equal(writeControls(true, undefined), "ask");
});

test("a write main held for want of the owner's yes reads as that, not as a read failure", () => {
  assert.match(refusalCopy(wireError("ReadOnly")), /Allow edits/);
});
