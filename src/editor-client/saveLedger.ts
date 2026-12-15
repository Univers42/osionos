// What a file editor last put on the disk and what it is putting there now. The folder watcher
// reports the editor's own save too; read as another program's write, that echo once reloaded an
// edit the person had just undone and left it on the disk (files smoke, 2026-12-14). A save also
// records the version of the text it sent, never the buffer's version when the save returns.
// Version 0 stands for "not known yet": Monaco reports the opened text's version after mount.
// A save asked while another is in flight is queued, never sent: its expected hash is only known
// once the slow save lands (an autosave behind a save slower than 1.2 s read as a conflict).
// `busy` is taken when a save is asked, before its hash is awaited: `writing` is set only after
// that await, and two saves asked in that gap both wrote.
export type SaveLedger = { hash: string; version: number; writing: { hash: string; version: number } | null; queued: boolean; busy: boolean };
export type DiskNews = "ignore" | "reload" | "conflict";

export const ledgerOf = (hash: string, version: number): SaveLedger => ({ hash, version, writing: null, queued: false, busy: false });

export const startSave = (ledger: SaveLedger, hash: string, version: number): SaveLedger => ({ ...ledger, writing: { hash, version }, busy: true });

export function endSave(ledger: SaveLedger, saved = true): SaveLedger {
  if (saved && ledger.writing) return { ...ledgerOf(ledger.writing.hash, ledger.writing.version), queued: ledger.queued };
  return { ...ledger, writing: null, queued: false, busy: false };
}

export const isDirty = (ledger: SaveLedger, version: number): boolean => version !== ledger.version;

/** What a change seen on the disk means for a buffer at `version`. */
export function diskNews(ledger: SaveLedger, freshHash: string, version: number): DiskNews {
  if (freshHash === ledger.hash || freshHash === ledger.writing?.hash) return "ignore";
  return ledger.writing || isDirty(ledger, version) ? "conflict" : "reload";
}

/** A save asked now: `expect` is the hash to write over, or null when it waits for the one in flight. */
export type SaveAsk = { ledger: SaveLedger; expect: string | null };

export function askSave(ledger: SaveLedger): SaveAsk {
  return ledger.busy ? { ledger: { ...ledger, queued: true }, expect: null } : { ledger: { ...ledger, busy: true }, expect: ledger.hash };
}

/** The save that waited, released once nothing is in flight; `expect` is null when none waits. */
export function takeQueued(ledger: SaveLedger): SaveAsk {
  return ledger.queued && !ledger.busy ? { ledger: { ...ledger, queued: false, busy: true }, expect: ledger.hash } : { ledger, expect: null };
}
