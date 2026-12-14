// What stands between an edit and the disk, said above the editor with the one step that settles it.
import { TriangleAlert } from "lucide-react";
import React from "react";

import { Button } from "@osionos/ui/atoms/Button";

import { isFsError } from "../features/ide/vfs/errors";

export type SaveState = "saved" | "saving" | "conflict" | "readOnly" | "locked" | "failed";

export const SAVE_WORDS: Record<SaveState, string> = {
  saved: "Saved", saving: "Saving…", conflict: "Changed on this computer", readOnly: "Read-only folder", locked: "Read-only folder", failed: "Could not save",
};

/**
 * What a press on "Allow edits…" leads to. A no in main's box or a lost box asks again next time;
 * ReadOnly from main itself means this folder never takes edits here (a machine's, phase 1).
 */
export function afterAllowEdits(answer: unknown): "save" | "ask" | "locked" {
  if (isFsError(answer)) return answer.code === "ReadOnly" ? "locked" : "ask";
  return (answer as { allowEdits?: unknown } | null)?.allowEdits === true ? "save" : "ask";
}

const Bar: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div role="alert" className="flex shrink-0 items-center gap-2 border-b border-[var(--osio-code-border)] px-3 py-1.5 text-sm">
    <TriangleAlert size={14} aria-hidden="true" className="shrink-0 text-[var(--osio-warning,var(--osio-danger))]" />
    {children}
  </div>
);

export const SaveNotice: React.FC<{ state: SaveState; onKeepMine(): void; onTakeDisk(): void; onAllowEdits(): void }> = ({ state, onKeepMine, onTakeDisk, onAllowEdits }) => {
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
  if (state === "locked") {
    return (
      <Bar>
        <span className="min-w-0 flex-1">This folder opens read-only here, so your changes are not saved.</span>
      </Bar>
    );
  }
  return null;
};
