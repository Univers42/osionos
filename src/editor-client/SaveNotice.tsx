// What stands between an edit and the disk, said above the editor with the one step that settles it.
import { TriangleAlert } from "lucide-react";
import React from "react";

import { Button } from "@osionos/ui/atoms/Button";

import { isFsError } from "../features/ide/vfs/errors";
import { DiskConflict } from "../features/ide/vfs/nodeFsClient";
import { refusalLine } from "./diskRefusals";
import { isOsRefusal } from "./fileWritable";

export type SaveState = "saved" | "saving" | "conflict" | "readOnly" | "osReadOnly" | "locked" | "gone" | "deleted" | "failed";

export const SAVE_WORDS: Record<SaveState, string> = {
  saved: "Saved", saving: "Saving…", conflict: "Changed on this computer", readOnly: "Read-only folder", osReadOnly: "Read-only file", locked: "Read-only folder", gone: "Folder removed", deleted: "File deleted", failed: "Could not save",
};

// The reasons main gives that no "Allow edits…" can lift (writes contract): the folder is locked and
// says why. A plain ReadOnly, or any other reason, still leaves the person a step.
const LOCKING_WHYS: ReadonlySet<string> = new Set(["PermissionDenied:shared-path", "ReadOnly:not-yours", "ReadOnly:unsafe-rename", "ReadOnly:server-read-only"]);

/** The fixed line a locking refusal shows, or null when `error` is not one. */
export function lockedLine(error: unknown): string | null {
  if (!isFsError(error) || !LOCKING_WHYS.has(`${error.code}:${error.detail}`)) return null;
  return refusalLine("save", error) ?? null;
}

/** What a refused save shows: the conflict choice, the OS's own refusal, main's lock, the "Allow edits…" step, or a failure. */
export function saveStateOf(error: unknown): SaveState {
  if (error instanceof DiskConflict) return "conflict";
  if (isOsRefusal(error)) return "osReadOnly";
  if (lockedLine(error) !== null) return "locked";
  return isFsError(error) && error.code === "ReadOnly" ? "readOnly" : "failed";
}

/** What a press on "Allow edits…" leads to. A no in main's box, a lost box or a plain ReadOnly asks
 *  again next time; only a locking reason from main settles it. */
export function afterAllowEdits(answer: unknown): "save" | "ask" | "locked" {
  if (isFsError(answer)) return lockedLine(answer) === null ? "ask" : "locked";
  return (answer as { allowEdits?: unknown } | null)?.allowEdits === true ? "save" : "ask";
}

/** What the tab shows. `missingAt` is the place a read or a save last found missing: a tab that has
 *  followed its file elsewhere since (a watch event can arrive before the rename's FILES_MOVED) is
 *  not deleted. A removed folder says so first. */
export function shownSaveState(at: { gone: boolean; missingAt: string | null; rel: string; saveState: SaveState }): SaveState {
  if (at.gone) return "gone";
  return at.missingAt === at.rel ? "deleted" : at.saveState;
}

/** True when a roots answer no longer lists `root`: its folder was removed or its machine forgotten. */
export function isRootGone(answer: unknown, root: string): boolean {
  const roots = (answer as { roots?: unknown } | null)?.roots;
  return Array.isArray(roots) && !roots.some((listed) => (listed as { id?: unknown } | null)?.id === root);
}

const Bar: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div role="alert" className="flex shrink-0 items-center gap-2 border-b border-[var(--osio-code-border)] px-3 py-1.5 text-sm">
    <TriangleAlert size={14} aria-hidden="true" className="shrink-0 text-[var(--osio-warning,var(--osio-danger))]" />
    {children}
  </div>
);

type NoticeProps = { state: SaveState; refusal?: string; onKeepMine(): void; onTakeDisk(): void; onAllowEdits(): void; onMakeWritable?: () => void; onMakePrivate?: () => void };

/** `refusal`: the locking line from `lockedLine`, shown while `state` is "locked". */
export const SaveNotice: React.FC<NoticeProps> = ({ state, refusal, onKeepMine, onTakeDisk, onAllowEdits, onMakeWritable, onMakePrivate }) => {
  if (state === "conflict") {
    return (
      <Bar>
        <span className="min-w-0 flex-1">This file changed on this computer after you opened it.</span>
        <Button size="sm" onClick={onKeepMine}>Keep mine</Button>
        <Button size="sm" onClick={onTakeDisk}>Take the disk</Button>
      </Bar>
    );
  }
  if (state === "readOnly") {
    return (
      <Bar>
        <span className="min-w-0 flex-1">This folder is read-only, so your changes are not saved yet.</span>
        <Button size="sm" onClick={onAllowEdits}>Allow edits…</Button>
      </Bar>
    );
  }
  if (state === "osReadOnly") {
    return (
      <Bar>
        <span className="min-w-0 flex-1">Your system does not let you change this file. Your changes are not saved.</span>
        {onMakeWritable && <Button size="sm" onClick={onMakeWritable}>Make writable…</Button>}
      </Bar>
    );
  }
  if (state === "locked") {
    return (
      <Bar>
        <span className="min-w-0 flex-1">{refusal ?? "This folder is read-only here."} Your changes are not saved.</span>
        {onMakePrivate && <Button size="sm" onClick={onMakePrivate}>Make private…</Button>}
      </Bar>
    );
  }
  if (state === "gone") {
    return (
      <Bar>
        <span className="min-w-0 flex-1">This file is gone from the Explorer: its folder was removed, so your changes are not saved.</span>
      </Bar>
    );
  }
  if (state === "deleted") {
    return (
      <Bar>
        <span className="min-w-0 flex-1">This file was deleted or moved away, so your changes are not saved.</span>
      </Bar>
    );
  }
  return null;
};
