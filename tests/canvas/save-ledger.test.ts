// The file editor's save ledger: what this editor last put on the disk and what it is putting
// there now, so the folder watcher can tell the echo of its own save from another program's write.
// An undo landing while an autosave is in flight once read that echo as the disk's news, reloaded
// the undone edit and left it on the disk (files smoke unsaved-edit-undone, 2026-12-14).
import assert from "node:assert/strict";
import test from "node:test";

import { diskNews, endSave, isDirty, ledgerOf, startSave } from "../../src/editor-client/saveLedger.ts";

test("undo after autosave saves", () => {
  // Opened at version 1; the person types "x" (version 2) and the autosave sends it.
  let ledger = startSave(ledgerOf("before", 1), "before+x", 2);
  // The undo lands while that save is in flight: Monaco gives the buffer back version 1.
  const undone = 1;
  assert.equal(diskNews(ledger, "before+x", undone), "ignore", "the echo of the own save is not news");
  ledger = endSave(ledger);
  assert.equal(isDirty(ledger, undone), true, "the undone buffer still owes the disk a save");
  ledger = endSave(startSave(ledger, "before", undone));
  assert.equal(isDirty(ledger, undone), false);
  assert.equal(diskNews(ledger, "before", undone), "ignore");
});

test("another program's write reloads a clean editor and is a conflict for an unsaved one", () => {
  const ledger = ledgerOf("before", 1);
  assert.equal(diskNews(ledger, "theirs", 1), "reload");
  assert.equal(diskNews(ledger, "theirs", 2), "conflict");
});

test("another program's write during an own save is a conflict, never a reload", () => {
  const ledger = startSave(ledgerOf("before", 1), "mine", 2);
  assert.equal(diskNews(ledger, "theirs", 1), "conflict");
});

test("a save that failed keeps what the disk held and leaves the buffer unsaved", () => {
  const ledger = endSave(startSave(ledgerOf("before", 1), "mine", 2), false);
  assert.deepEqual(ledger, ledgerOf("before", 1));
  assert.equal(isDirty(ledger, 2), true);
});
