// Source Control's right-click menus (asap #236): a changed file gets VS Code's items, each run through an op
// main already serves for root + rel; a commit gets Copy Commit Id, and only git's full id is copied.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { EDITOR_OPEN_TAB } from "../../src/features/machines/model/editorFrameProtocol.ts";
import { wireError } from "../../src/features/ide/vfs/nodeFsClient.ts";
import { COPY_FAILED, ScmRowMenu, commitItemRunner, fileItemRunner } from "../../src/editor-client/ScmRowMenu.tsx";
import { copyCommitId, discardKindOf, scmFileMenuItems } from "../../src/editor-client/scmMenu.ts";
import { refusalCopy, type ScmCommit, type ScmFile } from "../../src/editor-client/scmModel.ts";
import type { ScmWriter } from "../../src/editor-client/ScmWrite.tsx";
import type { EditorSession } from "../../src/editor-client/session.ts";

const ids = (items: { id: string }[]) => items.map((item) => item.id);
const FILE: ScmFile = { rel: "src/a.ts", x: ".", y: "M" };
const HASH = "0123456789abcdef0123456789abcdef01234567";
const COMMIT: ScmCommit = { hash: HASH, short: "0123456", subject: "s", author: "a", time: 0 };

test("a changed file offers open, changes, stage, both paths and reveal; a staged one offers Unstage", () => {
  assert.deepEqual(ids(scmFileMenuItems({ staged: false, code: "M", canStage: true, os: "linux" })), ["openFile", "openChanges", "stage", "copyPath", "copyRelPath", "reveal"]);
  assert.deepEqual(ids(scmFileMenuItems({ staged: true, code: "M", canStage: true, os: "linux" })), ["openFile", "openChanges", "unstage", "copyPath", "copyRelPath", "reveal"]);
});

test("no Stage while git writes are off, and no Open File or Reveal for a file gone from the disk", () => {
  assert.deepEqual(ids(scmFileMenuItems({ staged: false, code: "M", canStage: false, os: "linux" })), ["openFile", "openChanges", "copyPath", "copyRelPath", "reveal"]);
  assert.deepEqual(ids(scmFileMenuItems({ staged: false, code: "D", canStage: true, os: "linux" })), ["openChanges", "stage", "copyPath", "copyRelPath"]);
});

test("Discard shows on a Changes or Untracked row while git writes are on, never on a staged or conflict row (SR1)", () => {
  assert.deepEqual([discardKindOf("changes"), discardKindOf("untracked"), discardKindOf("staged"), discardKindOf("conflicts")], ["changed", "untracked", null, null]);
  const items = scmFileMenuItems({ staged: false, code: "M", canStage: true, discard: "changed", os: "linux" });
  assert.deepEqual(ids(items), ["openFile", "openChanges", "stage", "discard", "copyPath", "copyRelPath", "reveal"]);
  assert.deepEqual(items.find((item) => item.id === "discard"), { id: "discard", label: "Discard Changes…", group: 1, destructive: true });
  assert.equal(ids(scmFileMenuItems({ staged: false, code: "M", canStage: false, discard: "changed", os: "linux" })).includes("discard"), false);
  assert.equal(ids(scmFileMenuItems({ staged: true, code: "M", canStage: true, discard: discardKindOf("staged"), os: "linux" })).includes("discard"), false);
});

test("Reveal is named as the OS names it", () => {
  const reveal = (os: "mac" | "windows" | "linux") => scmFileMenuItems({ staged: false, code: "M", canStage: false, os }).find((item) => item.id === "reveal")?.label;
  assert.deepEqual([reveal("mac"), reveal("windows"), reveal("linux")], ["Reveal in Finder", "Reveal in File Explorer", "Open Containing Folder"]);
});

type Told = { type: string; key?: string };
function world(answer: (op: string) => Record<string, unknown> | Error = () => ({})) {
  const sent: Array<[string, Record<string, unknown>]> = [];
  const told: Told[] = [];
  const notices: string[] = [];
  const diffs: Array<[string, boolean]> = [];
  const commits: string[] = [];
  const writes: Array<[string, Record<string, unknown>]> = [];
  const session = {
    client: { request: async (op: string, fields: Record<string, unknown>) => { sent.push([op, fields]); const got = answer(op); if (got instanceof Error) throw got; return got; } },
    link: { tell: (message: Told) => told.push(message) },
  } as unknown as EditorSession;
  const stager: ScmWriter = { busy: false, run: async (op, fields) => { writes.push([op, fields]); return {}; } };
  const runs = { session, rootId: "r1", stager, onOpenChanges: (file: ScmFile, staged: boolean) => diffs.push([file.rel, staged]), onOpenCommit: (commit: ScmCommit) => commits.push(commit.hash), onNotice: (line: string) => notices.push(line) };
  return { runs, sent, told, notices, diffs, writes, commits };
}

test("each file item runs main's op for root + rel, and only a refusal says something", async () => {
  const one = world((op) => (op === "reveal" ? wireError("PermissionDenied", "link-outside") : { ok: true }));
  const run = fileItemRunner(one.runs, FILE, false);
  for (const id of ["openChanges", "stage", "copyPath", "copyRelPath", "reveal"] as const) await run(id);
  assert.deepEqual(one.diffs, [["src/a.ts", false]]);
  assert.deepEqual(one.writes, [["gitStage", { rels: ["src/a.ts"] }]]);
  assert.deepEqual(one.sent, [
    ["copyPath", { root: "r1", rel: "src/a.ts", relative: false }],
    ["copyPath", { root: "r1", rel: "src/a.ts", relative: true }],
    ["reveal", { root: "r1", rel: "src/a.ts" }],
  ]);
  assert.deepEqual(one.notices, ["This link points outside the folder, so ASAP does not follow it."]);
  await fileItemRunner(one.runs, FILE, true)("unstage");
  assert.deepEqual(one.writes.at(-1), ["gitUnstage", { rels: ["src/a.ts"] }]);
});

test("Discard asks main with the row's kind; main's box and the Trash are its (SR3 SR7)", async () => {
  const one = world();
  await fileItemRunner(one.runs, FILE, false, "changed")("discard");
  await fileItemRunner(one.runs, { rel: "new.txt", x: "?", y: "?" }, false, "untracked")("discard");
  await fileItemRunner(one.runs, FILE, true, null)("discard");
  assert.deepEqual(one.writes, [["gitDiscard", { rel: "src/a.ts", kind: "changed" }], ["gitDiscard", { rel: "new.txt", kind: "untracked" }]]);
});

test("each Discard refusal has its own sentence, and a stale row says to look again", () => {
  assert.match(refusalCopy(wireError("Unsupported", "git-filter")), /Git LFS or another filter/u);
  assert.match(refusalCopy(wireError("Io", "restore-failed")), /version from before is in the Trash/u);
  assert.match(refusalCopy(wireError("Io", "no-trash")), /nothing was discarded/u);
  assert.match(refusalCopy(wireError("Conflict")), /changed since the list was shown/u);
});

test("Open File opens the file's tab the way the Explorer's click does", async () => {
  const one = world(() => ({ ok: true, viewer: "file" }));
  await fileItemRunner(one.runs, FILE, false)("openFile");
  assert.deepEqual(one.sent, [["open", { root: "r1", rel: "src/a.ts" }]]);
  assert.deepEqual(one.told.map((message) => message.type), [EDITOR_OPEN_TAB]);
});

test("Copy Commit Id writes git's full id; a short or odd id and a refused clipboard copy nothing and say so", async () => {
  const copied: string[] = [];
  const clipboard = { writeText: async (text: string) => { copied.push(text); } };
  assert.equal(await copyCommitId(HASH, clipboard), true);
  assert.equal(await copyCommitId(`${HASH.slice(0, 40)}${"a".repeat(24)}`, clipboard), true);
  for (const odd of ["0123456", `${HASH}\n`, HASH.toUpperCase(), ""]) assert.equal(await copyCommitId(odd, clipboard), false, odd);
  assert.equal(copied.length, 2);
  const one = world();
  await commitItemRunner(one.runs, COMMIT, { writeText: async () => { throw new Error("denied"); } })("copyCommitId");
  assert.deepEqual(one.notices, [COPY_FAILED]);
  await commitItemRunner(one.runs, COMMIT)("openCommit");
  assert.deepEqual(one.commits, [HASH]);
});

test("the menus render VS Code's labels for a change and a commit", () => {
  const one = world();
  const back = { focus: () => undefined } as unknown as HTMLElement;
  const labels = (html: string) => [...html.matchAll(/role="menuitem"[^>]*>(?:<span[^>]*>)?([^<]*)/g)].map((match) => match[1]);
  const render = (request: Parameters<typeof ScmRowMenu>[0]["request"]) => renderToStaticMarkup(React.createElement(ScmRowMenu, { ...one.runs, request, onClose: () => undefined }));
  assert.deepEqual(labels(render({ at: { x: 1, y: 1 }, back, file: FILE, staged: false, code: "M", discard: "changed" })).slice(0, 4), ["Open File", "Open Changes", "Stage Changes", "Discard Changes…"]);
  assert.deepEqual(labels(render({ at: { x: 1, y: 1 }, back, commit: COMMIT })), ["Open Changes", "Copy Commit Id"]);
});
