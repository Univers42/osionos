// The desktop tree's right-click menu and its write gate (ruling disk-file-tabs LF60): create is
// never held; rename and delete wait for the arm gate and for edits, shown disabled with the
// reason, and an unarmed rename or delete never reaches main. The web tree keeps its old menu.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { DesktopRowMenu } from "@/editor-client/DesktopRowMenu";
import { HELD, clampedMenuPlace, desktopMenuItems, heldReason, menuKeyStep } from "@/editor-client/desktopMenu";
import type { ClipActions } from "@/editor-client/diskClip";
import { createDragLedger } from "@/editor-client/diskDrags";
import { heldUnlessArmed } from "@/editor-client/diskOps";
import { RowMenu } from "@/editor-client/ExplorerView";
import { explorerKeyAction, treeKeyOf } from "@/features/ide/model/explorerKeys";
import type { VisibleItem } from "@/features/ide/model/explorerRows";
import type { WorkspaceFileOps } from "@/features/ide/model/workspaceFileOps";
import type { ExplorerPending } from "@/features/ide/ui/explorerContext";
import { pendingStarter } from "@/features/ide/ui/explorerPending";
import type { ExplorerMenuRequest } from "@/features/ide/ui/useExplorerController";

const ids = (items: { id: string }[]) => items.map((item) => item.id);

test("a row offers New file, New folder, the clip items, Rename and Delete, all enabled while armed with edits on", () => {
  const items = desktopMenuItems({ row: true, held: heldReason({ armed: true, edits: true }), edits: true });
  assert.deepEqual(ids(items), ["newFile", "newFolder", "cut", "copy", "paste", "duplicate", "rename", "delete"]);
  assert.deepEqual(items.filter((item) => item.disabled), []);
});

test("unarmed: rename and delete show disabled with the reason, and create stays enabled", () => {
  const items = desktopMenuItems({ row: true, held: heldReason({ armed: false, edits: true }), edits: true });
  const byId = Object.fromEntries(items.map((item) => [item.id, item]));
  assert.deepEqual([byId.rename?.disabled, byId.rename?.reason, byId.delete?.disabled, byId.delete?.reason], [true, HELD.unarmed, true, HELD.unarmed]);
  assert.deepEqual([byId.newFile?.disabled, byId.newFolder?.disabled], [false, false]);
});

test("edits off: rename and delete say so, and Allow edits reaches main's box", () => {
  const items = desktopMenuItems({ row: true, held: heldReason({ armed: true, edits: false }), edits: false });
  const byId = Object.fromEntries(items.map((item) => [item.id, item]));
  assert.deepEqual(ids(items), ["newFile", "newFolder", "cut", "copy", "paste", "duplicate", "rename", "delete", "allowEdits"]);
  assert.deepEqual([byId.rename?.reason, byId.allowEdits?.disabled], [HELD.readOnly, false]);
});

test("the gate's reason comes first: an unarmed frame says click before it says read-only", () => {
  assert.equal(heldReason({ armed: false, edits: false }), HELD.unarmed);
  assert.equal(heldReason({ armed: true, edits: true }), null);
});

test("the empty area and the folder header offer only New file, New folder and Paste", () => {
  assert.deepEqual(ids(desktopMenuItems({ row: false, held: null, edits: true })), ["newFile", "newFolder", "paste"]);
  assert.deepEqual(ids(desktopMenuItems({ row: false, held: HELD.unarmed, edits: false })), ["newFile", "newFolder", "paste", "allowEdits"]);
});

test("no item needs a path to leave the frame", () => {
  for (const row of [true, false]) for (const edits of [true, false]) for (const armed of [true, false]) {
    const labels = desktopMenuItems({ row, held: heldReason({ armed, edits }), edits }).map((item) => item.label);
    assert.deepEqual(labels.filter((label) => /path|reveal|terminal/i.test(label)), []);
  }
});

test("the menu's arrow keys cycle, Home and End jump, Escape and Tab close", () => {
  assert.deepEqual([menuKeyStep("ArrowDown", 3, 4), menuKeyStep("ArrowUp", 0, 4), menuKeyStep("Home", 2, 4), menuKeyStep("End", 0, 4)], [0, 3, 0, 3]);
  assert.deepEqual([menuKeyStep("Escape", 1, 4), menuKeyStep("Tab", 1, 4), menuKeyStep("a", 1, 4)], ["close", "close", null]);
});

function recordingOps() {
  const sent: string[] = [];
  const op = (name: string) => async () => { sent.push(name); };
  const ops = { createFile: op("createFile"), createDir: op("createDir"), move: op("move"), rename: op("rename"), remove: op("remove") } as unknown as WorkspaceFileOps;
  return { sent, ops };
}

test("an unarmed rename or delete sends nothing and fails with the reason; create and move pass", async () => {
  const { sent, ops } = recordingOps();
  const held = heldUnlessArmed(ops, () => false);
  await assert.rejects(held.rename("a.md", "b.md"), { message: HELD.unarmed });
  await assert.rejects(held.remove("a.md"), { message: HELD.unarmed });
  await held.createFile("n.md");
  await held.createDir("d");
  await held.move("a.md", "d");
  assert.deepEqual(sent, ["createFile", "createDir", "move"]);
});

test("an armed rename or delete is sent", async () => {
  const { sent, ops } = recordingOps();
  const held = heldUnlessArmed(ops, () => true);
  await held.rename("a.md", "b.md");
  await held.remove("a.md");
  assert.deepEqual(sent, ["rename", "remove"]);
});

test("the ledger says whether the frame is armed now", () => {
  const ledger = createDragLedger(() => "n");
  assert.equal(ledger.isArmed(), false);
  ledger.setArmed(true);
  assert.equal(ledger.isArmed(), true);
  ledger.setArmed(false);
  assert.equal(ledger.isArmed(), false);
});

test("a held rename or delete from a key is told, not started; create still starts", () => {
  const pending: Array<ExplorerPending | null> = [];
  const deleted: string[] = [];
  const told: string[] = [];
  const start = pendingStarter({ confirmsDelete: false, held: HELD.unarmed }, { setPending: (next) => { pending.push(next); }, confirmDelete: (rel) => { deleted.push(rel); }, tell: (line) => { told.push(line); } });
  assert.equal(start({ type: "rename", rel: "a" }), false);
  assert.equal(start({ type: "delete", rel: "a" }), false);
  assert.equal(start({ type: "create", parent: "", kind: "file" }), true);
  assert.deepEqual([pending, deleted, told], [[{ type: "create", parent: "", kind: "file" }], [], [HELD.unarmed, HELD.unarmed]]);
});

const item = (rel: string): VisibleItem => ({ rel, row: { name: rel, kind: "page", label: rel }, parentRel: "", level: 1, setSize: 1, posInSet: 1 });

test("Backspace deletes only where the tree asks for it (the desktop); the web keeps it unmapped", () => {
  const visible = [item("a.md")];
  const desktop = explorerKeyAction(treeKeyOf({ key: "Backspace", shiftKey: false }, true), visible, "a.md", new Set());
  const web = explorerKeyAction(treeKeyOf({ key: "Backspace", shiftKey: false }, false), visible, "a.md", new Set());
  assert.deepEqual([desktop, web], [{ type: "delete", rel: "a.md" }, null]);
  assert.equal(treeKeyOf({ key: "F10", shiftKey: true }, false), "ContextMenu");
});

const request = (kind: "dir" | "page", rel = "notes/a.md"): ExplorerMenuRequest => ({
  rel, kind, pageId: undefined, x: 10, y: 20,
  rename: () => undefined, remove: () => undefined, restoreFocus: () => undefined, create: () => undefined,
});

const clip: ClipActions = { copy: async () => undefined, cut: async () => undefined, paste: async () => undefined, duplicate: async () => undefined };
const menuItems = (html: string) => [...html.matchAll(/role="menuitem"[^>]*>(?:<span[^>]*>)?([^<]*)/g)].map((match) => match[1]);

test("the desktop menu names each item, and a held item is aria-disabled and points at its reason", () => {
  const html = renderToStaticMarkup(React.createElement(DesktopRowMenu, { request: request("page"), held: HELD.unarmed, edits: true, clip, onClipFailed: () => undefined, onAllowEdits: () => undefined, onClose: () => undefined }));
  assert.match(html, /role="menu"/);
  assert.match(html, /aria-label="Close menu"/);
  assert.deepEqual(menuItems(html), ["New file", "New folder", "Cut", "Copy", "Paste", "Duplicate", "Rename", "Delete"]);
  assert.equal(html.match(/aria-disabled="true"/g)?.length, 6);
  const described = html.match(/aria-describedby="([^"]+)"/);
  assert.ok(described);
  assert.match(html, new RegExp(`id="${described[1]}"[^>]*>${HELD.unarmed}`));
});

test("the desktop menu of an open, armed folder has nothing disabled", () => {
  const html = renderToStaticMarkup(React.createElement(DesktopRowMenu, { request: request("dir", ""), held: null, edits: true, clip, onClipFailed: () => undefined, onAllowEdits: () => undefined, onClose: () => undefined }));
  assert.deepEqual(menuItems(html), ["New file", "New folder", "Paste"]);
  assert.doesNotMatch(html, /aria-disabled/);
});

test("the web tree's menu is unchanged: Rename and Delete, plus Open in Terminal on a folder", () => {
  // The web menu clamps to the window, which a server render has no measure of.
  Object.assign(globalThis, { innerWidth: 1280, innerHeight: 800 });
  const render = (kind: "dir" | "page") => renderToStaticMarkup(React.createElement(RowMenu, { request: request(kind), onTerminal: () => undefined, onClose: () => undefined }));
  assert.deepEqual(menuItems(render("page")), ["Rename", "Delete"]);
  assert.deepEqual(menuItems(render("dir")), ["Open in Terminal", "Rename", "Delete"]);
  assert.doesNotMatch(render("dir"), /aria-disabled|New file/);
});

test("the menu clamps by its laid-out size, not the pop-in's scaled first frame", () => {
  // Measured in the packaged app: a 224x252 menu read as 219.5x247 under scale(0.98) sat at 30,51
  // in a 258x306 frame, 4 and 3 px from its edges instead of 8.
  const menu = { offsetWidth: 224, offsetHeight: 252, getBoundingClientRect: () => ({ width: 224 * 0.98, height: 252 * 0.98 }) };
  assert.deepEqual(clampedMenuPlace({ x: 41, y: 184 }, menu, { innerWidth: 258, innerHeight: 306 }), { left: 26, top: 46, maxHeight: 290 });
  assert.deepEqual(clampedMenuPlace({ x: 20, y: 30 }, menu, { innerWidth: 1280, innerHeight: 800 }), { left: 20, top: 30, maxHeight: 784 });
});

test("a menu taller than its frame stays inside it and scrolls, never past the frame's bottom", () => {
  // Measured in the packaged app: nine items made a 224x400 menu in a 258x306 files frame; it sat
  // at top 8 and ran 102 px past the frame's bottom, so "Allow edits…" was out of reach.
  const menu = { offsetWidth: 224, offsetHeight: 400 };
  const place = clampedMenuPlace({ x: 40, y: 125 }, menu, { innerWidth: 258, innerHeight: 306 });
  assert.deepEqual(place, { left: 26, top: 8, maxHeight: 290 });
  assert.ok(place.top + place.maxHeight <= 306 - 8);
});
