// The desktop tree's right-click menu and its write gate (ruling disk-file-tabs LF60): create is
// never held; rename and delete wait for the arm gate and for edits, shown disabled with the
// reason, and an unarmed rename or delete never reaches main. The web tree keeps its old menu.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { DesktopRowMenu, menuRunners } from "@/editor-client/DesktopRowMenu";
import { HELD, desktopMenuItems, heldReason } from "@/editor-client/desktopMenu";
import type { ClipActions } from "@/editor-client/diskClip";
import { clampedMenuPlace, menuKeyStep } from "@/shared/ui/molecules/contextMenuPlace";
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
// LF60 is about the write items; the host items around them are explorer-desktop-menu-kinds.test.ts.
const WRITES = new Set(["newFile", "newFolder", "cut", "copy", "paste", "duplicate", "rename", "delete", "allowEdits", "makeReadOnly"]);
const writeIds = (items: { id: string }[]) => ids(items).filter((id) => WRITES.has(id));

test("a row offers New file, New folder, the clip items, Rename, Delete and Make read-only, all enabled while armed with edits on (MW40)", () => {
  const items = desktopMenuItems({ row: true, held: heldReason({ armed: true, edits: true }), edits: true });
  assert.deepEqual(writeIds(items), ["newFile", "newFolder", "cut", "copy", "paste", "duplicate", "rename", "delete", "makeReadOnly"]);
  assert.equal(items.at(-1)?.label, "Make read-only");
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
  assert.deepEqual(writeIds(items), ["newFile", "newFolder", "cut", "copy", "paste", "duplicate", "rename", "delete", "allowEdits"]);
  assert.deepEqual([byId.rename?.reason, byId.allowEdits?.disabled, byId.allowEdits?.label], [HELD.readOnly, false, "Allow edits…"]);
});

test("MW40: a read-only folder's reason names the way back", () => {
  assert.equal(HELD.readOnly, "This folder is read-only. Choose Allow edits… to turn edits back on.");
});

test("the gate's reason comes first: an unarmed frame says click before it says read-only", () => {
  assert.equal(heldReason({ armed: false, edits: false }), HELD.unarmed);
  assert.equal(heldReason({ armed: true, edits: true }), null);
});

test("the empty area and the folder header offer create, Paste and the edits switch but never Rename or Delete", () => {
  assert.deepEqual(writeIds(desktopMenuItems({ row: false, held: null, edits: true })), ["newFile", "newFolder", "paste", "makeReadOnly"]);
  assert.deepEqual(writeIds(desktopMenuItems({ row: false, held: HELD.unarmed, edits: false })), ["newFile", "newFolder", "paste", "allowEdits"]);
});

test("a machine's folder gets Cut, Copy, Paste and Duplicate held exactly as this computer's folder does (MW21)", () => {
  const clipOf = (kind: "local" | "machine", at: { row: boolean; armed: boolean; edits: boolean }) =>
    desktopMenuItems({ row: at.row, held: heldReason(at), edits: at.edits, root: { kind, readOnly: false } })
      .filter((item) => ["cut", "copy", "paste", "duplicate"].includes(item.id));
  for (const row of [true, false]) for (const edits of [true, false]) for (const armed of [true, false]) {
    assert.deepEqual(clipOf("machine", { row, armed, edits }), clipOf("local", { row, armed, edits }));
  }
  assert.equal(clipOf("machine", { row: true, armed: true, edits: true }).length, 4);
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
  open: () => undefined, collapseAll: () => undefined,
});
const LINUX = { root: { kind: "local", readOnly: false }, os: "linux" } as const;

const clip: ClipActions = { copy: async () => undefined, cut: async () => undefined, paste: async () => undefined, duplicate: async () => undefined };
const menuItems = (html: string) => [...html.matchAll(/role="menuitem"[^>]*>(?:<span[^>]*>)?([^<]*)/g)].map((match) => match[1]);

test("the desktop menu names each item, and a held item is aria-disabled and points at its reason", () => {
  const html = renderToStaticMarkup(React.createElement(DesktopRowMenu, { request: request("page"), held: HELD.unarmed, edits: true, ...LINUX, clip, onClipFailed: () => undefined, onHost: () => undefined, onAllowEdits: () => undefined, onMakeReadOnly: () => undefined, onMakeFileReadOnly: () => undefined, onOpenToSide: () => undefined, onClose: () => undefined }));
  assert.match(html, /role="menu"/);
  assert.match(html, /aria-label="Close menu"/);
  assert.deepEqual(menuItems(html), ["Open", "Open to the Side", "New file", "New folder", "Open Containing Folder", "Open in Integrated Terminal", "Cut", "Copy", "Paste", "Duplicate", "Copy Path", "Copy Relative Path", "Rename", "Delete", "Make file read-only", "Make read-only"]);
  // Five lines part six groups: open/create, reveal/terminal, clip, paths, rename/delete, the edits switch.
  assert.equal(html.match(/role="separator"/g)?.length, 5);
  assert.equal(html.match(/aria-disabled="true"/g)?.length, 7);
  const described = html.match(/aria-describedby="([^"]+)"/);
  assert.ok(described);
  assert.match(html, new RegExp(`id="${described[1]}"[^>]*>${HELD.unarmed}`));
});

test("the desktop menu of an open, armed folder has nothing disabled", () => {
  const html = renderToStaticMarkup(React.createElement(DesktopRowMenu, { request: request("dir", ""), held: null, edits: true, ...LINUX, clip, onClipFailed: () => undefined, onHost: () => undefined, onAllowEdits: () => undefined, onMakeReadOnly: () => undefined, onOpenToSide: () => undefined, onClose: () => undefined }));
  assert.deepEqual(menuItems(html), ["New file", "New folder", "Open Containing Folder", "Open in Integrated Terminal", "Paste", "Copy Path", "Copy Relative Path", "Collapse Folders in Explorer", "Make read-only"]);
  assert.doesNotMatch(html, /aria-disabled/);
});

test("each item reaches its runner: the host items go to main by id, Open and Collapse stay in the tree", () => {
  const calls: string[] = [];
  const at = { ...request("page"), open: () => calls.push("open"), collapseAll: () => calls.push("collapse"), create: (kind: string) => calls.push(`create:${kind}`) };
  const run = menuRunners(at, { clip, onClipFailed: () => undefined, onHost: (id) => calls.push(`host:${id}`), onAllowEdits: () => calls.push("allow"), onMakeReadOnly: () => calls.push("readOnly"), onMakeFileReadOnly: (rel) => calls.push(`fileReadOnly:${rel}`), onOpenToSide: () => calls.push("side") });
  for (const id of ["open", "openToSide", "newFile", "reveal", "openTerminal", "copyPath", "copyRelPath", "collapse", "allowEdits", "makeFileReadOnly", "makeReadOnly"] as const) run[id]();
  assert.deepEqual(calls, ["open", "side", "create:file", "host:reveal", "host:openTerminal", "host:copyPath", "host:copyRelPath", "collapse", "allow", "fileReadOnly:notes/a.md", "readOnly"]);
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

test("a menu taller than its frame starts at the top edge and scrolls inside the frame", () => {
  // Measured in the packaged app: the ten-item row menu is 224x473 in a 258x306 Explorer frame.
  const menu = { offsetWidth: 224, offsetHeight: 473 };
  const place = clampedMenuPlace({ x: 41, y: 184 }, menu, { innerWidth: 258, innerHeight: 306 });
  assert.deepEqual(place, { left: 26, top: 8, maxHeight: 290 });
  assert.ok(place.top + place.maxHeight <= 306 - 8);
});
