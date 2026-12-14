// What the desktop tree's right-click menu offers (rulings disk-file-tabs LF60, workbench WB3), as one
// table: an item is one row. Reveal, Copy Path and Open in Integrated Terminal are run by main from
// root + rel, so no absolute path ever enters the frame (LF25). Cut, Copy, Paste and Duplicate name a
// root and a rel to main, which holds the clip itself (machines-writes MW21). Preview asks main for a
// token URL (ADR 0112 LP11) and writes nothing, so neither gate holds it.
import { isPreviewable } from "./filePreview";

/** Why rename and delete are held. Fixed strings: never built from what main answered. */
export const HELD = {
  unarmed: "Click in the Explorer first: Rename and Delete wait for a click inside it.",
  readOnly: "This folder is read-only. Choose Allow edits… to turn edits back on.",
} as const;

export type DesktopMenuItemId =
  | "open" | "preview" | "previewFull" | "newFile" | "newFolder" | "reveal" | "openTerminal" | "cut" | "copy" | "paste" | "duplicate"
  | "copyPath" | "copyRelPath" | "rename" | "delete" | "collapse" | "allowEdits" | "makeReadOnly";
export type DesktopMenuItem = { id: DesktopMenuItemId; label: string; group: number; disabled: boolean; reason?: string };
/** A machine's folder has no local item to reveal and no shell grant; a read-only one (Windows, LF49) takes no write. */
export type MenuRoot = { kind: "local" | "machine"; readOnly: boolean };
export type MenuOs = "mac" | "windows" | "linux";
type MenuAt = { row: boolean; file?: boolean; name?: string; held: string | null; edits: boolean; root?: MenuRoot; os?: MenuOs };

/** The items main runs from root + rel; they write nothing on disk, so the arm and edits gates do not hold them. */
export const HOST_ITEMS: readonly DesktopMenuItemId[] = ["reveal", "openTerminal", "copyPath", "copyRelPath"];

const REVEAL_LABEL: Record<MenuOs, string> = {
  mac: "Reveal in Finder",
  windows: "Reveal in File Explorer",
  linux: "Open Containing Folder",
};

export function osOfAgent(agent: string): MenuOs {
  if (/Macintosh|Mac OS X/.test(agent)) return "mac";
  return /Windows/.test(agent) ? "windows" : "linux";
}

/** `held`: true waits for the arm gate and edits; "arm" only for the arm gate, for an item that writes nothing. */
type Row = { id: DesktopMenuItemId; group: number; label: (at: Required<MenuAt>) => string; shows: (at: Required<MenuAt>) => boolean; held?: true | "arm" };
const local = (at: Required<MenuAt>) => at.root.kind === "local";
const writable = (at: Required<MenuAt>) => !at.root.readOnly;
const previews = (at: Required<MenuAt>) => at.row && at.file && local(at) && isPreviewable(at.name);

const ROWS: Row[] = [
  { id: "open", group: 0, label: () => "Open", shows: (at) => at.row && at.file },
  { id: "preview", group: 0, label: () => "Preview", shows: previews },
  { id: "previewFull", group: 0, label: () => "Open Preview Full Size", shows: previews },
  { id: "newFile", group: 0, label: () => "New file", shows: writable },
  { id: "newFolder", group: 0, label: () => "New folder", shows: writable },
  { id: "reveal", group: 1, label: (at) => REVEAL_LABEL[at.os], shows: local },
  { id: "openTerminal", group: 1, label: () => "Open in Integrated Terminal", shows: local },
  { id: "cut", group: 2, label: () => "Cut", shows: (at) => at.row && local(at) && writable(at), held: true },
  { id: "copy", group: 2, label: () => "Copy", shows: (at) => at.row && local(at), held: "arm" },
  { id: "paste", group: 2, label: () => "Paste", shows: (at) => local(at) && writable(at), held: true },
  { id: "duplicate", group: 2, label: () => "Duplicate", shows: (at) => at.row && local(at) && writable(at), held: true },
  { id: "copyPath", group: 3, label: () => "Copy Path", shows: local },
  { id: "copyRelPath", group: 3, label: () => "Copy Relative Path", shows: () => true },
  { id: "rename", group: 4, label: () => "Rename", shows: (at) => at.row && writable(at), held: true },
  { id: "delete", group: 4, label: () => "Delete", shows: (at) => at.row && writable(at), held: true },
  { id: "collapse", group: 5, label: () => "Collapse Folders in Explorer", shows: (at) => !at.row },
  { id: "allowEdits", group: 5, label: () => "Allow edits…", shows: (at) => !at.edits && writable(at) },
  { id: "makeReadOnly", group: 5, label: () => "Make read-only", shows: (at) => at.edits && writable(at) },
];

/** The arm gate is checked first: a frame nobody clicked says so before it says the folder is read-only. */
export function heldReason(state: { armed: boolean; edits: boolean }): string | null {
  if (!state.armed) return HELD.unarmed;
  return state.edits ? null : HELD.readOnly;
}

function agentOs(): MenuOs {
  return typeof navigator === "undefined" ? "linux" : osOfAgent(navigator.userAgent);
}

/** A row gets its own items; the empty area and a folder header get create, the host items, Paste
 *  and Collapse. Create and the host items are never held (LF60); Copy writes nothing, so it waits
 *  only for the arm gate. A writable folder's menu ends with the edits switch (MW40): Make read-only
 *  while edits are on, which main does with no box, or Allow edits…,
 *  which main asks its owner about. */
export function desktopMenuItems(at: MenuAt): DesktopMenuItem[] {
  const full: Required<MenuAt> = { ...at, file: at.file ?? false, name: at.name ?? "", root: at.root ?? { kind: "local", readOnly: false }, os: at.os ?? agentOs() };
  return ROWS.filter((row) => row.shows(full)).map((row) => {
    const item: DesktopMenuItem = { id: row.id, label: row.label(full), group: row.group, disabled: false };
    const reason = row.held === "arm" && full.held !== HELD.unarmed ? null : full.held;
    return row.held && reason !== null ? { ...item, disabled: true, reason } : item;
  });
}

/** A key inside the open menu: the index to focus next, "close", or null for a key it does not use. */
export function menuKeyStep(key: string, index: number, count: number): number | "close" | null {
  switch (key) {
    case "ArrowDown": return (index + 1) % count;
    case "ArrowUp": return (index - 1 + count) % count;
    case "Home": return 0;
    case "End": return count - 1;
    case "Escape":
    case "Tab": return "close";
    default: return null;
  }
}

export const MENU_EDGE = 8;

/**
 * Where the menu sits for a press at `at`: at the pointer, kept MENU_EDGE inside the window, and no
 * taller than the window so a long menu in a short frame scrolls instead of being cut off. Sized by
 * its layout box, not getBoundingClientRect: the layout effect runs under the pop-in's first frame,
 * scale(0.98), and the scaled rect left the menu 3-4 px from the edge instead of 8 (packaged smoke).
 */
export function clampedMenuPlace(at: { x: number; y: number }, menu: { offsetWidth: number; offsetHeight: number }, view: { innerWidth: number; innerHeight: number }) {
  return {
    left: Math.max(MENU_EDGE, Math.min(at.x, view.innerWidth - menu.offsetWidth - MENU_EDGE)),
    top: Math.max(MENU_EDGE, Math.min(at.y, view.innerHeight - menu.offsetHeight - MENU_EDGE)),
    maxHeight: view.innerHeight - 2 * MENU_EDGE,
  };
}
