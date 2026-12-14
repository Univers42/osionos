// The desktop tree's Cut, Copy, Paste and Duplicate (machines-writes MW21-MW32). Main holds the clip,
// one per window, so a paste names only where to: the frame never learns what it pastes (MW21).
// Main's own box words and confirms each paste; the frame only words a refusal.
import type { NodeFsClient } from "../features/ide/vfs/nodeFsClient";
import { parentOf } from "../features/ide/model/workspacePath";
import { HELD } from "./desktopMenu";
import { refusalLine, type DiskWrite } from "./diskRefusals";

export type ClipActions = {
  copy(rel: string): Promise<void>;
  cut(rel: string): Promise<void>;
  paste(toDir: string): Promise<void>;
  duplicate(rel: string): Promise<void>;
};
export type ClipKey = keyof ClipActions;
type Gate = { isArmed(): boolean; edits(): boolean };

/** A paste on a folder goes into it; on a file, beside it; on the empty area (""), at the top. */
export function pasteDirOf(kind: string, rel: string): string {
  return kind === "dir" ? rel : parentOf(rel);
}

const CLIP_KEYS: Readonly<Record<string, ClipKey>> = { c: "copy", x: "cut", v: "paste", d: "duplicate" };

/** Cmd+C/X/V/D on a Mac, Ctrl elsewhere; any other modifier leaves the key to someone else.
 *  Caveat: matches `key`, not the physical `code`: on a non-Latin layout the letters differ and the
 *  shortcut does not fire; the menu items still work. */
export function clipKeyOf(event: { key: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }, isMac: boolean): ClipKey | null {
  if (event.shiftKey || event.altKey) return null;
  const mod = isMac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
  return mod ? CLIP_KEYS[event.key.toLowerCase()] ?? null : null;
}

/** The four actions for one root. Each is read against LF31's gate at send time, like rename and
 *  delete; a refusal is thrown as its sentence. A Cancel in main's box answers ok and is not one. */
export function createClipActions(client: NodeFsClient, rootId: string, gate: Gate): ClipActions {
  const send = async (op: DiskWrite, fields: Record<string, unknown>, writes: boolean): Promise<void> => {
    if (!gate.isArmed()) throw new Error(HELD.unarmed);
    if (writes && !gate.edits()) throw new Error(HELD.readOnly);
    try {
      await client.request(op, { root: rootId, ...fields });
    } catch (error) {
      const said = refusalLine(op, error);
      throw said === undefined ? error : new Error(said, { cause: error });
    }
  };
  return {
    copy: (rel) => send("clip", { rel, mode: "copy" }, false),
    cut: (rel) => send("clip", { rel, mode: "cut" }, true),
    paste: (toDir) => send("paste", { toDir }, true),
    duplicate: (rel) => send("duplicate", { rel }, true),
  };
}
