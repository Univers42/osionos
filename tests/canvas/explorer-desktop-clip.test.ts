// Copy, cut, paste and duplicate in the desktop tree (machines-writes MW21-MW32): the menu offers
// them where VS Code does, copy is never held, a write waits for edits, and every action reaches
// main in the wire's exact shape with each refusal worded here.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { DesktopRowMenu } from "@/editor-client/DesktopRowMenu";
import { HELD, HOST_ITEMS, desktopMenuItems, heldReason } from "@/editor-client/desktopMenu";
import { clipKeyHandler, clipKeyOf, createClipActions, movedByPaste, pasteDirOf, type ClipActions } from "@/editor-client/diskClip";
import { wireError, type NodeFsClient } from "@/features/ide/vfs/nodeFsClient";
import type { ExplorerMenuRequest } from "@/features/ide/ui/useExplorerController";

// The host items and Collapse around them are explorer-desktop-menu-kinds.test.ts; the edits switch
// that ends the menu is explorer-desktop-menu.test.ts.
const AROUND = new Set<string>([...HOST_ITEMS, "collapse", "hideDotFiles", "showDotFiles", "makeReadOnly", "allowEdits"]);
const ids = (items: { id: string }[]) => items.map((item) => item.id).filter((id) => !AROUND.has(id));
const byId = (items: { id: string; disabled: boolean; reason?: string }[]) => Object.fromEntries(items.map((item) => [item.id, item]));

test("a row offers Cut, Copy, Paste and Duplicate between create and rename", () => {
  const items = desktopMenuItems({ row: true, held: heldReason({ edits: true }), edits: true });
  assert.deepEqual(ids(items), ["newFile", "newFolder", "cut", "copy", "paste", "duplicate", "rename", "delete"]);
  assert.deepEqual(items.filter((item) => item.disabled), []);
});

test("the empty area and a folder header offer Paste after create", () => {
  assert.deepEqual(ids(desktopMenuItems({ row: false, held: null, edits: true })), ["newFile", "newFolder", "paste"]);
});

test("edits off: Copy still works, Cut, Paste and Duplicate say why they wait", () => {
  const items = byId(desktopMenuItems({ row: true, held: heldReason({ edits: false }), edits: false }));
  assert.equal(items.copy?.disabled, false);
  for (const id of ["cut", "paste", "duplicate"]) assert.deepEqual([items[id]?.disabled, items[id]?.reason], [true, HELD.readOnly]);
});

test("a paste on a folder goes into it, on a file beside it, on the empty area at the top", () => {
  assert.deepEqual([pasteDirOf("dir", "notes"), pasteDirOf("page", "notes/a.md"), pasteDirOf("code", "a.ts"), pasteDirOf("dir", "")], ["notes", "notes", "", ""]);
});

test("Cmd on a Mac and Ctrl elsewhere: C, X, V and D; Shift, Alt or the other modifier leave it alone", () => {
  const key = (key: string, mods: Partial<Record<"ctrlKey" | "metaKey" | "shiftKey" | "altKey", boolean>>) => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...mods });
  assert.deepEqual(["c", "x", "v", "d"].map((letter) => clipKeyOf(key(letter, { metaKey: true }), true)), ["copy", "cut", "paste", "duplicate"]);
  assert.deepEqual(["C", "x"].map((letter) => clipKeyOf(key(letter, { ctrlKey: true }), false)), ["copy", "cut"]);
  assert.deepEqual([
    clipKeyOf(key("c", { ctrlKey: true }), true), clipKeyOf(key("c", { metaKey: true }), false),
    clipKeyOf(key("c", { metaKey: true, shiftKey: true }), true), clipKeyOf(key("v", { ctrlKey: true, altKey: true }), false),
    clipKeyOf(key("c", {}), false),
  ], [null, null, null, null, null]);
});

function recordingClient(answer: (op: string) => Record<string, unknown> | Error) {
  const sent: Array<[string, Record<string, unknown>]> = [];
  const client = {
    request: async (op: string, fields: Record<string, unknown>) => {
      sent.push([op, fields]);
      const said = answer(op);
      if (said instanceof Error) throw said;
      return said;
    },
  } as unknown as NodeFsClient;
  return { sent, client };
}

const open = { edits: () => true };

test("each action reaches main in the wire's exact shape", async () => {
  const { sent, client } = recordingClient(() => ({ ok: true, pasted: true, rel: "notes/a copy.md", kept: [] }));
  const clip = createClipActions(client, "r1", open);
  await clip.copy("a.md");
  await clip.cut("b.md");
  await clip.paste("notes");
  await clip.duplicate("a.md");
  assert.deepEqual(sent, [
    ["clip", { root: "r1", rel: "a.md", mode: "copy" }],
    ["clip", { root: "r1", rel: "b.md", mode: "cut" }],
    ["paste", { root: "r1", toDir: "notes" }],
    ["duplicate", { root: "r1", rel: "a.md" }],
  ]);
});

test("a Cancel in main's box is not a failure", async () => {
  const { client } = recordingClient(() => ({ ok: true, pasted: false }));
  await createClipActions(client, "r1", open).paste("");
});

test("a paste with nothing held says so in a sentence, and a changed source asks for a new copy", async () => {
  const empty = recordingClient(() => wireError("NotFound"));
  await assert.rejects(createClipActions(empty.client, "r1", open).paste(""), { message: /^Nothing to paste/ });
  const changed = recordingClient(() => wireError("Conflict"));
  await assert.rejects(createClipActions(changed.client, "r1", open).paste(""), { message: /changed since it was copied/ });
});

test("a held action sends nothing: a write needs edits, copy needs nothing", async () => {
  const { sent, client } = recordingClient(() => ({ ok: true }));
  const readOnly = createClipActions(client, "r1", { edits: () => false });
  await assert.rejects(readOnly.paste(""), { message: HELD.readOnly });
  await assert.rejects(readOnly.cut("a.md"), { message: HELD.readOnly });
  await assert.rejects(readOnly.duplicate("a.md"), { message: HELD.readOnly });
  await readOnly.copy("a.md");
  assert.deepEqual(sent.map(([op]) => op), ["clip"]);
});

const request = (rel: string, kind: "dir" | "page" = "page"): ExplorerMenuRequest => ({
  rel, kind, pageId: undefined, x: 10, y: 20,
  rename: () => undefined, remove: () => undefined, restoreFocus: () => undefined, create: () => undefined,
  open: () => undefined, collapseAll: () => undefined,
});
const noClip: ClipActions = { copy: async () => undefined, cut: async () => undefined, paste: async () => undefined, duplicate: async () => undefined };
const menuItems = (html: string) => [...html.matchAll(/role="menuitem"[^>]*>(?:<span[^>]*>)?([^<]*)/g)].map((match) => match[1]);

test("the desktop menu names the clip items the way VS Code does", () => {
  const render = (rel: string) => renderToStaticMarkup(React.createElement(DesktopRowMenu, { request: request(rel), held: null, edits: true, root: { kind: "local", readOnly: false }, os: "linux", clip: noClip, onHost: () => undefined, onAllowEdits: () => undefined, onMakeReadOnly: () => undefined, onClose: () => undefined, onClipFailed: () => undefined }));
  assert.deepEqual(menuItems(render("a.md")), ["Open", "Open to the Side", "New file", "New folder", "Open Containing Folder", "Open in Integrated Terminal", "Cut", "Copy", "Paste", "Duplicate", "Copy Path", "Copy Relative Path", "Rename", "Delete", "Make file read-only"]);
  assert.deepEqual(menuItems(render("")), ["New file", "New folder", "Open Containing Folder", "Open in Integrated Terminal", "Start Live Server", "Paste", "Copy Path", "Copy Relative Path", "Collapse Folders in Explorer", "Hide Dot Files", "Make read-only"]);
});

// A row is a `[data-rel]` element; a folder row carries aria-expanded; the rename box is an INPUT.
function keyOn(key: string, target: { tagName: string; rel?: string; dir?: boolean } | null) {
  const row = target?.rel === undefined ? null : { getAttribute: () => target.rel ?? null, hasAttribute: () => target.dir === true };
  const event = { key, ctrlKey: true, metaKey: false, shiftKey: false, altKey: false, prevented: false, preventDefault() { event.prevented = true; },
    target: target && { tagName: target.tagName, closest: () => row } };
  return event;
}

test("a clip key acts on its row, pastes at the top on the empty area, and leaves the rename box alone", async () => {
  const calls: string[] = [];
  const lines: (string | null)[] = [];
  const clip: ClipActions = {
    copy: async (rel) => { calls.push(`copy ${rel}`); }, cut: async (rel) => { calls.push(`cut ${rel}`); },
    paste: async (to) => { calls.push(`paste ${to}`); }, duplicate: async () => { throw new Error("no room"); },
  };
  const onKey = clipKeyHandler(clip, false, (line) => lines.push(line));
  const keys = [keyOn("c", { tagName: "DIV", rel: "a/b.md" }), keyOn("v", { tagName: "DIV", rel: "a/b.md" }), keyOn("v", { tagName: "DIV", rel: "a", dir: true }),
    keyOn("v", { tagName: "DIV" }), keyOn("x", { tagName: "DIV" }), keyOn("c", { tagName: "INPUT", rel: "a/b.md" }), keyOn("q", { tagName: "DIV", rel: "a" }), keyOn("d", { tagName: "DIV", rel: "a" })];
  for (const event of keys) onKey(event);
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(calls, ["copy a/b.md", "paste a", "paste a", "paste "]);
  assert.deepEqual(keys.map((event) => event.prevented), [true, true, true, true, false, false, false, true]);
  assert.deepEqual(lines, [null, null, null, null, "no room"]);
});

test("a cut pasted inside its own root moves the entry's open tabs; a copy or a Cancel moves nothing (asap #239)", async () => {
  const moves: Array<[string, string]> = [];
  const onMoved = (from: string, to: string) => { moves.push([from, to]); };
  const cut = recordingClient(() => ({ ok: true, pasted: true, rel: "notes/b.md", from: "b.md", kept: [] }));
  await createClipActions(cut.client, "r1", open, onMoved).paste("notes");
  const copied = recordingClient(() => ({ ok: true, pasted: true, rel: "notes/b copy.md", kept: [] }));
  await createClipActions(copied.client, "r1", open, onMoved).paste("notes");
  const cancelled = recordingClient(() => ({ ok: true, pasted: false }));
  await createClipActions(cancelled.client, "r1", open, onMoved).paste("notes");
  assert.deepEqual(moves, [["b.md", "notes/b.md"]]);
});

test("only a pasted answer that names both places is a move", () => {
  assert.deepEqual(movedByPaste({ ok: true, pasted: true, rel: "d/x.txt", from: "x.txt" }), { from: "x.txt", to: "d/x.txt" });
  assert.equal(movedByPaste({ ok: true, pasted: false, rel: "d/x.txt", from: "x.txt" }), null);
  assert.equal(movedByPaste({ ok: true, pasted: true, rel: "d/x.txt", from: "" }), null);
  assert.equal(movedByPaste({ ok: true, pasted: true, rel: 3, from: "x.txt" }), null);
});
