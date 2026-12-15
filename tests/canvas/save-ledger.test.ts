// The file editor's save ledger: what this editor last put on the disk and what it is putting
// there now, so the folder watcher can tell the echo of its own save from another program's write.
// An undo landing while an autosave is in flight once read that echo as the disk's news, reloaded
// the undone edit and left it on the disk (files smoke unsaved-edit-undone, 2026-12-14).
import assert from "node:assert/strict";
import test from "node:test";

import { askSave, diskNews, endSave, isDirty, ledgerOf, startSave, takeQueued } from "../../src/editor-client/saveLedger.ts";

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

// The autosave fires after 1.2 s of quiet; a save slower than that once sent the next one expecting
// the hash the disk held before the slow save landed, and the disk refused it as a conflict.
test("a save asked during a slow save waits for it, then writes expecting that save's hash", () => {
  const asked = askSave(startSave(ledgerOf("h0", 1), "h1", 2));
  assert.equal(asked.expect, null, "no write while another is in flight");
  const next = takeQueued(endSave(asked.ledger));
  assert.equal(next.expect, "h1", "the queued save expects what the slow save put on the disk");
  assert.equal(takeQueued(next.ledger).expect, null, "the queue empties once taken");
});

test("a save asked while idle writes now, expecting the disk's hash", () => {
  const asked = askSave(ledgerOf("h0", 1));
  assert.equal(asked.expect, "h0");
  assert.equal(takeQueued(asked.ledger).expect, null);
});

test("a slow save that fails drops the save queued behind it; the failure asks the person", () => {
  const asked = askSave(startSave(ledgerOf("h0", 1), "h1", 2));
  assert.equal(takeQueued(endSave(asked.ledger, false)).expect, null);
});

// The hash a save sends is awaited before the save is marked as writing; two saves asked in that
// gap both wrote, the second expecting the hash the first was replacing.
test("two saves asked in the same tick: one writes, the other waits for it", () => {
  const first = askSave(ledgerOf("h0", 1));
  const second = askSave(first.ledger);
  assert.equal(first.expect, "h0");
  assert.equal(second.expect, null, "the second waits, though the first has no hash yet");
  const next = takeQueued(endSave(startSave(second.ledger, "h1", 2)));
  assert.equal(next.expect, "h1");
  assert.equal(askSave(next.ledger).expect, null, "the released save holds the disk in turn");
  assert.equal(askSave(endSave(next.ledger, false)).expect, "h1", "a failed save frees the disk");
});
