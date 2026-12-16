// What the desktop tree's right-click menu offers (rulings disk-file-tabs LF60, workbench WB3), as one
// table: an item is one row. Reveal, Copy Path and Open in Integrated Terminal are run by main from
// root + rel, so no absolute path ever enters the frame (LF25). Cut, Copy, Paste and Duplicate name a
// root and a rel to main, which holds the clip itself (machines-writes MW21), on this computer or a
// machine alike: main carries a paste across the two (MW21-MW32). Preview asks main for a token URL
// (ADR 0112 LP11) and writes nothing, so the edits gate does not hold it.
import { agentOs, revealLabel, type HostOs } from "../shared/lib/hostOs";
import { isHtmlName } from "../shared/lib/webTab/previewUrl";

/** Why a write is held. Fixed strings: never built from what main answered. */
export const HELD = {
  readOnly: "This folder is read-only. Choose Allow edits… to turn edits back on.",
} as const;

export type DesktopMenuItemId =
  | "open" | "openToSide" | "preview" | "livePreview" | "openInBrowser" | "previewFull" | "newFile" | "newFolder" | "reveal" | "openTerminal" | "serveStart" | "cut" | "copy" | "paste" | "duplicate"
  | "copyPath" | "copyRelPath" | "rename" | "delete" | "collapse" | "hideDotFiles" | "showDotFiles" | "allowEdits" | "makeFileReadOnly" | "makeReadOnly";
export type DesktopMenuItem = { id: DesktopMenuItemId; label: string; group: number; disabled: boolean; reason?: string };
/** A machine's folder has no local item to reveal and no shell grant; a read-only one (Windows, LF49) takes no write. */
export type MenuRoot = { kind: "local" | "machine"; readOnly: boolean };
export type MenuOs = HostOs;
/** `dotHidden`: the Explorer's dot-file switch is on (asap #247). */
type MenuAt = { row: boolean; file?: boolean; name?: string; held: string | null; edits: boolean; root?: MenuRoot; os?: MenuOs; dotHidden?: boolean };

/** The items main runs from root + rel; they write nothing on disk, so the edits gate does not hold them. */
export const HOST_ITEMS: readonly DesktopMenuItemId[] = ["reveal", "openTerminal", "serveStart", "copyPath", "copyRelPath", "openInBrowser"];

/** `held`: the item writes, so it waits while the folder's edits are off. */
type Row = { id: DesktopMenuItemId; group: number; label: (at: Required<MenuAt>) => string; shows: (at: Required<MenuAt>) => boolean; held?: true };
const local = (at: Required<MenuAt>) => at.root.kind === "local";
const writable = (at: Required<MenuAt>) => !at.root.readOnly;
// Which rows offer Preview. What opens is main's `open` answer (groot ADR 0113 BF4); this only hides the row on
// files that obviously have none, as VS Code does. Caveat: a copy of main's browser types (BF8). A type main adds
// stays hidden here until added; a type main drops still shows the row, and main's refusal then says why.
const PREVIEW_HINT = /\.(pdf|html?|xhtml|svg|png|jpe?g|gif|webp)$/i;
const previews = (at: Required<MenuAt>) => at.row && at.file && PREVIEW_HINT.test(at.name);
// Only an HTML page has a save worth reloading on (HL4); a PDF or an image is opened again instead.
const livePreviews = (at: Required<MenuAt>) => previews(at) && isHtmlName(at.name);

const ROWS: Row[] = [
  { id: "open", group: 0, label: () => "Open", shows: (at) => at.row && at.file },
  { id: "preview", group: 0, label: () => "Open Preview to the Side", shows: previews },
  { id: "livePreview", group: 0, label: () => "Open Live Preview", shows: livePreviews },
  // groot ADR 0117 HL14: a page of this computer only; main checks it and asks the owner every time.
  { id: "openInBrowser", group: 0, label: () => "Open in Browser", shows: (at) => livePreviews(at) && local(at) },
  { id: "previewFull", group: 0, label: () => "Open Preview Full Size", shows: previews },
  { id: "openToSide", group: 0, label: () => "Open to the Side", shows: (at) => at.row && at.file },
  { id: "newFile", group: 0, label: () => "New file", shows: writable },
  { id: "newFolder", group: 0, label: () => "New folder", shows: writable },
  { id: "reveal", group: 1, label: (at) => revealLabel(at.os), shows: local },
  { id: "openTerminal", group: 1, label: () => "Open in Integrated Terminal", shows: local },
  // groot ADR 0122: the whole folder is served, so only where the menu is about the folder; not on a
  // Windows folder (LF49's read-only root), where no browser was measured (HL20).
  { id: "serveStart", group: 1, label: () => "Start Live Server", shows: (at) => !at.row && local(at) && writable(at) },
  { id: "cut", group: 2, label: () => "Cut", shows: (at) => at.row && writable(at), held: true },
  { id: "copy", group: 2, label: () => "Copy", shows: (at) => at.row },
  { id: "paste", group: 2, label: () => "Paste", shows: writable, held: true },
  { id: "duplicate", group: 2, label: () => "Duplicate", shows: (at) => at.row && writable(at), held: true },
  { id: "copyPath", group: 3, label: () => "Copy Path", shows: local },
  { id: "copyRelPath", group: 3, label: () => "Copy Relative Path", shows: () => true },
  { id: "rename", group: 4, label: () => "Rename", shows: (at) => at.row && writable(at), held: true },
  { id: "delete", group: 4, label: () => "Delete", shows: (at) => at.row && writable(at), held: true },
  { id: "collapse", group: 5, label: () => "Collapse Folders in Explorer", shows: (at) => !at.row },
  // asap #247: one switch for every tree; it changes what is listed, never what is on disk. Two ids, not
  // one computed label, because main labels its native menu from ids alone (asap #235).
  { id: "hideDotFiles", group: 5, label: () => "Hide Dot Files", shows: (at) => !at.row && !at.dotHidden },
  { id: "showDotFiles", group: 5, label: () => "Show Dot Files", shows: (at) => !at.row && at.dotHidden },
  { id: "allowEdits", group: 5, label: () => "Allow edits…", shows: (at) => !at.edits && writable(at) },
  { id: "makeFileReadOnly", group: 5, label: () => "Make file read-only", shows: (at) => at.row && at.file && at.edits && local(at) && writable(at), held: true },
  // The whole folder's switch, so only where the menu is about the folder: never on a row (asap #238).
  { id: "makeReadOnly", group: 5, label: () => "Make read-only", shows: (at) => !at.row && at.edits && writable(at) },
];

/** Why the folder's writes are held: its edits are off, or nothing holds them. */
export function heldReason(state: { edits: boolean }): string | null {
  return state.edits ? null : HELD.readOnly;
}

/** A row gets its own items; the empty area and a folder header get create, the host items, Paste
 *  and Collapse. Create and the host items are never held (LF60); Copy writes nothing, so it is
 *  never held either. A writable folder's menu ends with the edits switch (MW40): Make read-only
 *  while edits are on, which main does with no box, on the area and header only, or Allow edits…,
 *  which main asks its owner about, on rows too. */
export function desktopMenuItems(at: MenuAt): DesktopMenuItem[] {
  const full: Required<MenuAt> = { ...at, file: at.file ?? false, name: at.name ?? "", root: at.root ?? { kind: "local", readOnly: false }, os: at.os ?? agentOs(), dotHidden: at.dotHidden ?? false };
  return ROWS.filter((row) => row.shows(full)).map((row) => {
    const item: DesktopMenuItem = { id: row.id, label: row.label(full), group: row.group, disabled: false };
    return row.held && full.held !== null ? { ...item, disabled: true, reason: full.held } : item;
  });
}
