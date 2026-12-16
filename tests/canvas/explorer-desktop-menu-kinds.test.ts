// The desktop tree's right-click menu per root kind (ruling workbench WB3): a folder on this computer
// gets VS Code's row menu, a machine's folder drops what needs a local item (reveal, the absolute
// path, a terminal), and a Windows folder, read-only (LF49), drops every write.
import assert from "node:assert/strict";
import test from "node:test";

import { HELD, HOST_ITEMS, desktopMenuItems, heldReason, type MenuRoot } from "@/editor-client/desktopMenu";
import { osOfAgent } from "@/shared/lib/hostOs";

const LOCAL: MenuRoot = { kind: "local", readOnly: false };
const MACHINE: MenuRoot = { kind: "machine", readOnly: false };
const WINDOWS: MenuRoot = { kind: "local", readOnly: true };
const ids = (items: { id: string }[]) => items.map((item) => item.id);
const open = { held: null, edits: true } as const;
const HELD_READ_ONLY = HELD.readOnly;

test("a file on this computer: Open, Open to the Side, reveal, terminal, both paths, then Rename and Delete", () => {
  assert.deepEqual(ids(desktopMenuItems({ row: true, file: true, ...open, root: LOCAL })),
    ["open", "openToSide", "newFile", "newFolder", "reveal", "openTerminal", "cut", "copy", "paste", "duplicate", "copyPath", "copyRelPath", "rename", "delete", "makeFileReadOnly"]);
});

test("a folder on this computer has no Open: a click already expands it", () => {
  assert.deepEqual(ids(desktopMenuItems({ row: true, file: false, ...open, root: LOCAL })),
    ["newFile", "newFolder", "reveal", "openTerminal", "cut", "copy", "paste", "duplicate", "copyPath", "copyRelPath", "rename", "delete"]);
});

test("the empty area and a folder header add Collapse Folders, and no Rename or Delete", () => {
  assert.deepEqual(ids(desktopMenuItems({ row: false, file: false, ...open, root: LOCAL })),
    ["newFile", "newFolder", "reveal", "openTerminal", "serveStart", "paste", "copyPath", "copyRelPath", "collapse", "hideDotFiles", "makeReadOnly"]);
});

test("a machine's folder keeps Copy Relative Path and the clip items: no local item to reveal, no shell grant", () => {
  const items = ids(desktopMenuItems({ row: true, file: true, ...open, root: MACHINE }));
  assert.deepEqual(items, ["open", "openToSide", "newFile", "newFolder", "cut", "copy", "paste", "duplicate", "copyRelPath", "rename", "delete"]);
  assert.deepEqual(ids(desktopMenuItems({ row: false, file: false, ...open, root: MACHINE })), ["newFile", "newFolder", "paste", "copyRelPath", "collapse", "hideDotFiles", "makeReadOnly"]);
});

test("a machine's folder with edits off holds Cut, Paste and Duplicate, and still allows Copy (MW21)", () => {
  const items = desktopMenuItems({ row: true, file: true, held: HELD_READ_ONLY, edits: false, root: MACHINE });
  const disabled = items.filter((item) => item.disabled).map((item) => item.id);
  assert.deepEqual(disabled, ["cut", "paste", "duplicate", "rename", "delete"]);
});

test("a Windows folder is read-only: no create, cut, paste, rename, delete or edits switch; Copy and the host items stay", () => {
  for (const edits of [true, false]) {
    assert.deepEqual(ids(desktopMenuItems({ row: true, file: true, held: null, edits, root: WINDOWS })),
      ["open", "openToSide", "reveal", "openTerminal", "copy", "copyPath", "copyRelPath"]);
    assert.deepEqual(ids(desktopMenuItems({ row: false, file: false, held: null, edits, root: WINDOWS })),
      ["reveal", "openTerminal", "copyPath", "copyRelPath", "collapse", "hideDotFiles"]);
  }
});

test("held writes stay greyed with the reason; the host items are never held, they write nothing on disk", () => {
  const items = desktopMenuItems({ row: true, file: true, name: "index.html", held: heldReason({ edits: false }), edits: false, root: LOCAL });
  const disabled = items.filter((item) => item.disabled).map((item) => item.id);
  assert.deepEqual(disabled, ["cut", "paste", "duplicate", "rename", "delete"]);
  // Start Live Server is on the folder's own menu, Open in Browser on a page's row: each is never held.
  const header = desktopMenuItems({ row: false, file: false, held: heldReason({ edits: false }), edits: false, root: LOCAL });
  for (const id of HOST_ITEMS) assert.equal((items.find((item) => item.id === id) ?? header.find((item) => item.id === id))?.disabled, false, id);
});

test("groups follow VS Code: open/create, reveal/terminal, clip, paths, edits, view", () => {
  const items = desktopMenuItems({ row: true, file: true, held: null, edits: false, root: LOCAL });
  const groups = items.map((item) => `${item.id}:${item.group}`);
  assert.deepEqual(groups, ["open:0", "openToSide:0", "newFile:0", "newFolder:0", "reveal:1", "openTerminal:1", "cut:2", "copy:2", "paste:2", "duplicate:2", "copyPath:3", "copyRelPath:3", "rename:4", "delete:4", "allowEdits:5"]);
});

test("Reveal is named as the OS names it", () => {
  const label = (agent: string) => desktopMenuItems({ row: true, file: true, ...open, root: LOCAL, os: osOfAgent(agent) }).find((item) => item.id === "reveal")?.label;
  assert.equal(label("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) Electron/33"), "Reveal in Finder");
  assert.equal(label("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Electron/33"), "Reveal in File Explorer");
  assert.equal(label("Mozilla/5.0 (X11; Linux x86_64) Electron/33"), "Open Containing Folder");
});

test("the host items are exactly the ones main runs: reveal, terminal, Live Server, both copies and Open in Browser", () => {
  assert.deepEqual([...HOST_ITEMS], ["reveal", "openTerminal", "serveStart", "copyPath", "copyRelPath", "openInBrowser"]);
});

test("Make file read-only shows only on a local file row with edits on, enabled with no click gate", () => {
  const item = (at: Parameters<typeof desktopMenuItems>[0]) => desktopMenuItems(at).find((entry) => entry.id === "makeFileReadOnly");
  const shown = item({ row: true, file: true, held: null, edits: true, root: LOCAL });
  assert.deepEqual(shown, { id: "makeFileReadOnly", label: "Make file read-only", group: 5, disabled: false });
  assert.equal(item({ row: true, file: false, held: null, edits: true, root: LOCAL }), undefined);
  assert.equal(item({ row: false, file: false, held: null, edits: true, root: LOCAL }), undefined);
  assert.equal(item({ row: true, file: true, held: null, edits: true, root: MACHINE }), undefined);
  assert.equal(item({ row: true, file: true, held: null, edits: true, root: WINDOWS }), undefined);
  assert.equal(item({ row: true, file: true, held: HELD_READ_ONLY, edits: false, root: LOCAL }), undefined);
});
