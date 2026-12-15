// What a file editor last put on the disk and what it is putting there now. The folder watcher
// reports the editor's own save too; read as another program's write, that echo once reloaded an
// edit the person had just undone and left it on the disk (files smoke, 2026-12-14). A save also
// records the version of the text it sent, never the buffer's version when the save returns.
// Version 0 stands for "not known yet": Monaco reports the opened text's version after mount.
export type SaveLedger = { hash: string; version: number; writing: { hash: string; version: number } | null };
export type DiskNews = "ignore" | "reload" | "conflict";

export const ledgerOf = (hash: string, version: number): SaveLedger => ({ hash, version, writing: null });

export const startSave = (ledger: SaveLedger, hash: string, version: number): SaveLedger => ({ ...ledger, writing: { hash, version } });

export function endSave(ledger: SaveLedger, saved = true): SaveLedger {
  if (saved && ledger.writing) return ledgerOf(ledger.writing.hash, ledger.writing.version);
  return { ...ledger, writing: null };
}

export const isDirty = (ledger: SaveLedger, version: number): boolean => version !== ledger.version;

/** What a change seen on the disk means for a buffer at `version`. */
export function diskNews(ledger: SaveLedger, freshHash: string, version: number): DiskNews {
  if (freshHash === ledger.hash || freshHash === ledger.writing?.hash) return "ignore";
  return ledger.writing || isDirty(ledger, version) ? "conflict" : "reload";
}
