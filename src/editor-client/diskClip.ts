// The desktop tree's Cut, Copy, Paste and Duplicate (machines-writes MW21-MW32). Main holds the clip,
// one per window, so a paste names only where to: the frame never names what it pastes (MW21). Main
// answers a cut moved inside one root with the entry it moved, so the entry's open tabs follow it.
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
type Gate = { edits(): boolean };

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

type ClipKeyEvent = Parameters<typeof clipKeyOf>[0] & { target: unknown; preventDefault(): void };
type KeyRow = { getAttribute(name: string): string | null; hasAttribute(name: string): boolean };
type KeyTarget = { tagName?: string; closest?(selector: string): KeyRow | null };

/** The tree's key handler: a clip key on a row acts on that row, Paste on the empty area pastes at
 *  the top, and a key typed in the rename box stays the box's. `tell` gets each refusal, null on success. */
export function clipKeyHandler(clip: ClipActions, isMac: boolean, tell: (line: string | null) => void): (event: ClipKeyEvent) => void {
  return (event) => {
    const action = clipKeyOf(event, isMac);
    const target = event.target as KeyTarget | null;
    if (!action || target?.tagName === "INPUT") return;
    const row = target?.closest?.("[data-rel]") ?? null;
    const rel = row?.getAttribute("data-rel") ?? "";
    if (action !== "paste" && rel === "") return;
    event.preventDefault();
    const to = action === "paste" ? pasteDirOf(row?.hasAttribute("aria-expanded") ? "dir" : "page", rel) : rel;
    clip[action](to).then(() => tell(null), (error: unknown) => tell(error instanceof Error ? error.message : String(error)));
  };
}

type Moved = (from: string, to: string) => void;

/** The entry a paste moved inside this root: main names it only for a cut pasted in the root it
 *  came from (a move, MW33), so its open tabs follow it as they follow a drag (asap #239). */
export function movedByPaste(answer: Record<string, unknown>): { from: string; to: string } | null {
  const { pasted, from, rel } = answer;
  return pasted === true && typeof from === "string" && from !== "" && typeof rel === "string" && rel !== "" ? { from, to: rel } : null;
}

/** The four actions for one root. A write is held while the folder's edits are off, read at send
 *  time; a refusal is thrown as its sentence. A Cancel in main's box answers ok and is not one. */
export function createClipActions(client: NodeFsClient, rootId: string, gate: Gate, onMoved?: Moved): ClipActions {
  const send = async (op: DiskWrite, fields: Record<string, unknown>, writes: boolean): Promise<Record<string, unknown>> => {
    if (writes && !gate.edits()) throw new Error(HELD.readOnly);
    try {
      return await client.request(op, { root: rootId, ...fields });
    } catch (error) {
      const said = refusalLine(op, error);
      throw said === undefined ? error : new Error(said, { cause: error });
    }
  };
  return {
    copy: async (rel) => { await send("clip", { rel, mode: "copy" }, false); },
    cut: async (rel) => { await send("clip", { rel, mode: "cut" }, true); },
    paste: async (toDir) => {
      const moved = movedByPaste(await send("paste", { toDir }, true));
      if (moved) onMoved?.(moved.from, moved.to);
    },
    duplicate: async (rel) => { await send("duplicate", { rel }, true); },
  };
}
