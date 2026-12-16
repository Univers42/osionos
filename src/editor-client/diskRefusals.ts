// What the files frame says when main refuses a write or a host action (writes contract, `why`; ADR 0109). One table, keyed by
// `code:why` (the reason, whatever the op), by `op:why` (a reason only one op answers), by `op:code` (a code whose meaning depends on the op) and
// by `code`. Every line is fixed here; nothing is built from what a server sent.
import { isFsError } from "../features/ide/vfs/errors";
import type { WorkspaceFileOps } from "../features/ide/model/workspaceFileOps";

export type DiskWrite = "create" | "rename" | "move" | "delete" | "save" | "clip" | "paste" | "duplicate" | "drop";
/** The ops main runs from root + rel for the Explorer's host items (WB5 WB6 WB10). */
export type HostOp = "reveal" | "copyPath" | "openTerminal" | "open" | "downloadCopy" | "openInBrowser" | "serveStart";

const REFUSALS: Readonly<Record<string, string>> = {
  "Io:no-trash": "This could not be moved to the Trash, so it was not deleted.",
  "Unsupported:link": "This is a link, and ASAP does not delete links yet.",
  "PermissionDenied:git": "This is, holds or leads into a .git folder, which ASAP leaves as it is.",
  "ReadOnly:page": "This is a page, or a folder holding or beside one, in a folder open as a workspace; it stays as it is.",
  "TooLarge:too-large": "This folder holds too many items to check first, so ASAP left it as it is.",
  "PermissionDenied:shared-path": "A folder on the way to this one can be changed by other accounts on that machine, so ASAP will not write here.",
  "ReadOnly:not-yours": "This belongs to another account on that machine, so ASAP will not change it.",
  "ReadOnly:unsafe-rename": "That machine replaces a file when it renames one, so edits stay off there.",
  "Unsupported:no-atomic-replace": "That machine cannot replace a file safely, so saving over a file is off. New files and folders still work.",
  "Unsupported:name": "That machine takes names of plain text up to 255 bytes, and this one is not.",
  "ReadOnly:server-read-only": "That machine only lets this key read. Give the key write access there to edit.",
  "Unsupported:machine": "This folder is on another machine, so there is nothing on this computer to reveal, copy the path of or open a terminal in.",
  "PermissionDenied:link-outside": "This link points outside the folder, so ASAP does not follow it.",
  "PermissionDenied:unsafe-name": "This name holds a control character, so ASAP will not copy it as a path.",

  "move:AlreadyExists": "That folder already has something with this name.",
  "move:ReadOnly": "This folder is read-only, or the item is a page, which stays where it is.",
  "move:PermissionDenied": "This item or that folder is protected (.git, or a folder that is open on its own).",
  "move:Unsupported": "A folder cannot move into itself, and nothing moves from one disk to another.",
  "move:TooLarge": "The folder holds too much to check before a move (more than 10 000 items).",
  "move:Interrupted": "Another question is still open. Answer it, then move again.",
  // A case-only rename on a case-blind disk (macOS) answers this too, so it names no other file.
  "rename:AlreadyExists": "A file or folder with this name is already there (names may ignore case on this disk).",
  // Main's declined rename box and a .git reached through a link both answer it bare.
  "rename:PermissionDenied": "This was not renamed: it is protected, or the change was declined.",
  "rename:Unsupported": "A name can change only within its folder, and never over another item.",
  "delete:Conflict": "This changed while ASAP was asking, so nothing was deleted. Try again.",
  "delete:TooLarge": "The folder holds too much to check before it is deleted.",
  "save:TooLarge": "This file is too large to save here.",
  // The engine answers NotFound for an empty clip and for a source gone since it was copied.
  "paste:NotFound": "Nothing to paste: copy or cut something first, or what was copied is gone.",
  "paste:Conflict": "What was copied has changed since it was copied, so nothing was pasted. Copy it again.",
  "duplicate:Conflict": "This changed while ASAP was copying it, so nothing was duplicated. Try again.",
  "paste:Unsupported": "A folder cannot be pasted into itself, and this cannot be pasted here.",
  "paste:PermissionDenied": "This is protected (.git, or a folder that is open on its own), so it was not pasted.",
  "paste:Interrupted": "Another question is still open. Answer it, then paste again.",
  // groot #233: main names the end it lost. drag-ended: the token ended, ran past 30 s, was revoked or
  // was already taken (MW69). A bare NotFound names neither end.
  "drop:drag-ended": "This drag ended or timed out before it landed, so nothing moved. Drag it again.",
  "drop:source-gone": "What was dragged is no longer there, so nothing moved.",
  "drop:target-gone": "The folder it was dropped in is no longer there, so nothing moved.",
  "paste:source-gone": "What was copied is no longer there, so nothing was pasted.",
  "paste:target-gone": "The folder to paste into is no longer there, so nothing was pasted.",
  "drop:NotFound": "What was dragged, or the folder it was dropped in, is no longer there, so nothing moved.",
  "drop:Conflict": "What was dragged changed on the way, so nothing moved. Drag it again.",
  "drop:Unsupported": "A folder cannot be dropped into itself, and this cannot be dropped here.",
  "drop:Interrupted": "Another question is still open. Answer it, then drop again.",
  // Main's open answers and refusals (groot ADR 0113 BF9, BF13-cap), whatever code carries them.
  "open:not-previewable": "This file has no preview: ASAP shows PDF, HTML, SVG and images in a web tab.",
  "open:mismatch": "This file's contents do not match its name, so it opens as a file instead of in a web tab.",
  "open:machine-html": "Web pages on another machine open as files: their images and styles cannot be loaded safely from there.",
  "open:no-web-tab": "Web tabs are turned off in this app, so this file opens as a file.",
  "open:too-large": "This file is too large to show from another machine (16 MiB at most), so it opens as a file.",
  "open:too-slow": "This file took more than a minute to arrive from the other machine, so it opens as a file.",
  "open:busy": "Too many files from other machines are open in web tabs. Close one, then open this again.",
  "open:media": "Sound and video open as files for now: ASAP cannot play them in a web tab yet.",
  "downloadCopy:busy": "A copy of this file is still being saved. Wait for it, then try again.",
  "downloadCopy:private": "This is ASAP's own data, so no copy is saved.",
  "downloadCopy:Interrupted": "The copy stopped before it was complete, so nothing was saved.",
  "downloadCopy:NotFound": "This file is no longer there.",
  "downloadCopy:IsADirectory": "This is a folder; only a file can be saved as a copy.",
  "open:NotFound": "This file is no longer there.",
  "open:Interrupted": "The other machine stopped answering, so this file opens as a file.",
  "open:PermissionDenied": "This is ASAP's own data, so it is not shown in a web tab.",
  "openTerminal:PermissionDenied": "The terminal could not open here. Open the panel and try again.",
  // groot ADR 0117 HL14. The owner's own Cancel ("declined") says nothing: desktopHostActions drops it.
  "Unsupported:not-html": "Only an HTML page (.html, .htm or .xhtml) opens in the browser. This is not one, or it links to something that is not.",
  "openInBrowser:private": "This page is hidden or is ASAP's own data, so it does not open in the browser.",
  "openInBrowser:Conflict": "This page changed while ASAP was asking, so it was not opened. Try again.",
  "openInBrowser:Io": "The browser did not start. Check that this computer has a default browser, then try again.",

  AlreadyExists: "Something with this name is already there.",
  ReadOnly: "This folder is read-only.",
  PermissionDenied: "This item is protected.",
  Unsupported: "This cannot be done here.",
  TooLarge: "This is too large.",
  NotFound: "It is no longer there.",
  NotADirectory: "The destination is not a folder.",
  NotEmpty: "The folder is not empty.",
  NoSpace: "The disk is full.",
  Interrupted: "Another question is still open. Answer it, then try again.",
};

/** The sentence for a reason main gave in an `open` answer; an unknown reason still says something true. */
export const openLine = (why: string): string => REFUSALS[`open:${why}`] ?? "This file cannot be shown in a web tab, so it opens as a file.";

/** The line for a refusal of `op`, or undefined when the error is not a refusal this table words. */
export function refusalLine(op: DiskWrite | HostOp, error: unknown): string | undefined {
  if (!isFsError(error)) return undefined;
  const byWhy = error.detail === undefined ? undefined : REFUSALS[`${error.code}:${error.detail}`] ?? REFUSALS[`${op}:${error.detail}`];
  return byWhy ?? REFUSALS[`${op}:${error.code}`] ?? REFUSALS[error.code];
}

const wording = <Args extends unknown[]>(op: DiskWrite, run: (...args: Args) => Promise<void>) => async (...args: Args): Promise<void> => {
  try {
    await run(...args);
  } catch (error) {
    const said = refusalLine(op, error);
    throw said === undefined ? error : new Error(said, { cause: error });
  }
};

/** The same ops, where a refused write says why in a sentence instead of the wire's code. */
export function wordingRefusals(ops: WorkspaceFileOps): WorkspaceFileOps {
  return {
    ...ops,
    createFile: wording("create", ops.createFile),
    createDir: wording("create", ops.createDir),
    rename: wording("rename", ops.rename),
    move: wording("move", ops.move),
    remove: wording("delete", ops.remove),
  };
}
