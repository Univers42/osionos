// What the desktop tree's right-click menu offers (rulings disk-file-tabs LF60, workbench WB3), as one
// table: an item is one row. Reveal, Copy Path and Open in Integrated Terminal are run by main from
// root + rel, so no absolute path ever enters the frame (LF25). Cut, Copy, Paste and Duplicate of
// files are not offered: nothing runs them.

/** Why rename and delete are held. Fixed strings: never built from what main answered. */
export const HELD = {
  unarmed: "Click in the Explorer first: Rename and Delete wait for a click inside it.",
  readOnly: "Edits are off for this folder. Choose Allow edits… to turn them on.",
} as const;

export type DesktopMenuItemId =
  | "open" | "newFile" | "newFolder" | "reveal" | "openTerminal" | "copyPath" | "copyRelPath"
  | "rename" | "delete" | "collapse" | "allowEdits";
export type DesktopMenuItem = { id: DesktopMenuItemId; label: string; group: number; disabled: boolean; reason?: string };
/** A machine's folder has no local item to reveal and no shell grant; a read-only one (Windows, LF49) takes no write. */
export type MenuRoot = { kind: "local" | "machine"; readOnly: boolean };
export type MenuOs = "mac" | "windows" | "linux";
type MenuAt = { row: boolean; file?: boolean; held: string | null; edits: boolean; root?: MenuRoot; os?: MenuOs };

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

type Row = { id: DesktopMenuItemId; group: number; label: (at: Required<MenuAt>) => string; shows: (at: Required<MenuAt>) => boolean; held?: true };
const local = (at: Required<MenuAt>) => at.root.kind === "local";
const writable = (at: Required<MenuAt>) => !at.root.readOnly;

const ROWS: Row[] = [
  { id: "open", group: 0, label: () => "Open", shows: (at) => at.row && at.file },
  { id: "newFile", group: 0, label: () => "New file", shows: writable },
  { id: "newFolder", group: 0, label: () => "New folder", shows: writable },
  { id: "reveal", group: 1, label: (at) => REVEAL_LABEL[at.os], shows: local },
  { id: "openTerminal", group: 1, label: () => "Open in Integrated Terminal", shows: local },
  { id: "copyPath", group: 2, label: () => "Copy Path", shows: local },
  { id: "copyRelPath", group: 2, label: () => "Copy Relative Path", shows: () => true },
  { id: "rename", group: 3, label: () => "Rename", shows: (at) => at.row && writable(at), held: true },
  { id: "delete", group: 3, label: () => "Delete", shows: (at) => at.row && writable(at), held: true },
  { id: "collapse", group: 4, label: () => "Collapse Folders in Explorer", shows: (at) => !at.row },
  { id: "allowEdits", group: 4, label: () => "Allow edits…", shows: (at) => !at.edits && writable(at) },
];

/** The arm gate is checked first: a frame nobody clicked says so before it says the folder is read-only. */
export function heldReason(state: { armed: boolean; edits: boolean }): string | null {
  if (!state.armed) return HELD.unarmed;
  return state.edits ? null : HELD.readOnly;
}

function agentOs(): MenuOs {
  return typeof navigator === "undefined" ? "linux" : osOfAgent(navigator.userAgent);
}

/** A row gets its own items; the empty area and a folder header get create, the host items and
 *  Collapse. Only rename and delete are ever held (LF60). `edits` off adds the way to turn them on,
 *  which main asks its owner about. */
export function desktopMenuItems(at: MenuAt): DesktopMenuItem[] {
  const full: Required<MenuAt> = { ...at, file: at.file ?? false, root: at.root ?? { kind: "local", readOnly: false }, os: at.os ?? agentOs() };
  return ROWS.filter((row) => row.shows(full)).map((row) => {
    const item: DesktopMenuItem = { id: row.id, label: row.label(full), group: row.group, disabled: false };
    return row.held && full.held !== null ? { ...item, disabled: true, reason: full.held } : item;
  });
}
