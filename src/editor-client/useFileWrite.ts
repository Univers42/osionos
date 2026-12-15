// How a file editor's text reaches the disk: each write is kept in the save ledger, so the folder
// watcher tells its echo from another program's write, beside the lock main named when it refused one.
import React from "react";

import { textToBytes } from "../features/ide/vfs/bytes";
import { sha256Hex } from "../features/ide/vfs/diskBytes";
import type { DiskProvider } from "../features/ide/vfs/diskProvider";
import type { useMonacoEditor } from "../features/ide/ui/useMonacoEditor";
import { isMissing } from "./fileLoad";
import { askSave, endSave, isDirty, startSave, takeQueued, type SaveLedger } from "./saveLedger";
import { lockedLine, saveStateOf, type SaveState } from "./SaveNotice";
import { isSharedPathRefusal } from "./useMakePrivate";

type FileWriteOptions = {
  gated: boolean;
  /** The OS refuses the file: no save is asked, so none can hold the disk. */
  osReadOnly: boolean;
  refused(error: unknown): void;
  provider: DiskProvider;
  rel: string;
  ledgerRef: { current: SaveLedger };
  personEdited: { current: boolean };
  editorHandle: { current: ReturnType<typeof useMonacoEditor> | null };
  announce(dirty: boolean): void;
  setSaveState(state: SaveState): void;
  setMissingAt(rel: string): void;
};

export function useFileWrite(options: FileWriteOptions) {
  const { gated, osReadOnly, refused, provider, rel, ledgerRef, personEdited, editorHandle, announce, setSaveState, setMissingAt } = options;
  const [lockedBy, setLockedBy] = React.useState<string | null>(null);
  // Set with the refusal line, so "Make private…" is offered for exactly the refusal shown.
  const [sharedPath, setSharedPath] = React.useState(false);
  const lockWith = React.useCallback((error: unknown) => {
    setLockedBy(lockedLine(error));
    setSharedPath(isSharedPathRefusal(error));
  }, []);
  const write = React.useCallback(async (text: string, expect: string) => {
    if (gated && !personEdited.current) return;
    const version = editorHandle.current?.current?.getModel()?.getAlternativeVersionId() ?? 0;
    const bytes = textToBytes(text);
    setSaveState("saving");
    try {
      ledgerRef.current = startSave(ledgerRef.current, await sha256Hex(bytes), version);
      await provider.saveOver(rel, bytes, expect);
      ledgerRef.current = endSave(ledgerRef.current);
      setSaveState("saved");
      announce(isDirty(ledgerRef.current, editorHandle.current?.current?.getModel()?.getAlternativeVersionId() ?? version));
    } catch (error) {
      ledgerRef.current = endSave(ledgerRef.current, false);
      lockWith(error);
      setSaveState(saveStateOf(error));
      refused(error);
      if (gated && isMissing(error)) setMissingAt(rel);
    }
  }, [gated, refused, provider, rel, ledgerRef, personEdited, editorHandle, announce, setSaveState, setMissingAt, lockWith]);
  // The autosave and the save after "allow edits": one asked during a slow save waits for it, then
  // writes the text as it is by then over what that save put on the disk.
  // The gate is read before asking: an ask holds the disk, and a write that turns back at the gate
  // would never give it back.
  const save = React.useCallback(async () => {
    if ((gated && !personEdited.current) || osReadOnly) return;
    for (let ask = askSave(ledgerRef.current); ; ask = takeQueued(ledgerRef.current)) {
      ledgerRef.current = ask.ledger;
      if (ask.expect === null) return;
      await write(editorHandle.current?.current?.getValue() ?? "", ask.expect);
    }
  }, [gated, osReadOnly, personEdited, ledgerRef, editorHandle, write]);
  return { write, save, lockedBy, setLockedBy, lockWith, sharedPath, setSharedPath };
}

/** The editor's text differs from what the last load or save recorded. */
export function isEditorDirty(editorHandle: FileWriteOptions["editorHandle"], ledger: { current: SaveLedger }): boolean {
  const version = editorHandle.current?.current?.getModel()?.getAlternativeVersionId();
  return version !== undefined && isDirty(ledger.current, version);
}
