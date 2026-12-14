// What a dragged row of a "This computer" folder carries and which drops its trees take (ruling
// 2026-12-13 amendment E): a token and nothing else (LF62), only a drag this document saw a
// person start, in the same folder (LF63), armed at its start with no arming since and still visible at
// its drop (LF64 as amendment 5 MW86 reads it).
import assert from "node:assert/strict";
import test from "node:test";

import { createDragLedger } from "../../src/editor-client/diskDrags.ts";
import { PATH_DRAGS } from "../../src/features/ide/ui/explorerContext.ts";
import { EXPLORER_DRAG_MIME, droppedRow, rowDragData } from "../../src/features/ide/ui/WorkspaceExplorerRow.tsx";

const ROOT_A = "d15c5a0be0000001";
const ROOT_B = "d15c5a0be0000002";
const NONCE = /^[a-z0-9]{16,32}$/;

function armedLedger() {
  const ledger = createDragLedger();
  ledger.setVisible(true);
  ledger.setArmed(true);
  return ledger;
}

test("LF62: a file row and a folder row, in each of two folders, carry one flavour holding only a token", () => {
  const ledger = armedLedger();
  const seen = new Set<string>();
  for (const root of [ROOT_A, ROOT_B]) {
    for (const [rel, pageId] of [["docs/notes.omd", `${root}:docs/notes.omd`], ["docs", undefined]] as const) {
      const data = rowDragData(ledger.forRoot(root), rel, pageId, true);
      assert.deepEqual(data.map(([flavour]) => flavour), [EXPLORER_DRAG_MIME]);
      const [[, value]] = data;
      assert.match(value, NONCE);
      assert.ok(!value.includes("/") && !value.includes(root) && !value.includes("notes"));
      seen.add(value);
    }
  }
  assert.equal(seen.size, 4, "a fresh token per drag");
});

test("the app's own tree still names a row by its path and its page", () => {
  assert.deepEqual(rowDragData(PATH_DRAGS, "a/b", "page-1", true), [[EXPLORER_DRAG_MIME, "a/b"], ["text/plain", "page-1"]]);
  assert.deepEqual(rowDragData(PATH_DRAGS, "a", undefined, true), [[EXPLORER_DRAG_MIME, "a"]]);
  assert.equal(PATH_DRAGS.claim("a/b"), "a/b");
});

test("LF63: only a drag this document saw a person start, in the same folder, is taken", () => {
  const ledger = armedLedger();
  const a = ledger.forRoot(ROOT_A);
  const b = ledger.forRoot(ROOT_B);
  // (a) a drag from elsewhere carrying a path: no record, so no highlight and no move.
  assert.equal(a.accepts(), false);
  assert.equal(a.claim("a/b"), null);
  // (b) the right drag, the wrong token.
  a.start("a/x", true);
  assert.equal(a.claim("0000000000000000"), null);
  // (c) a row of folder A over and onto folder B.
  const fromA = a.start("a/x", true);
  assert.equal(b.accepts(), false);
  assert.equal(b.claim(fromA), null);
  // (d) a dragstart no person made leaves no record.
  const scripted = a.start("a/x", false);
  assert.equal(a.accepts(), false);
  assert.equal(a.claim(scripted), null);
  // The ordinary case, once, and never twice.
  const real = a.start("a/x", true);
  assert.equal(a.accepts(), true);
  assert.equal(a.claim(real), "a/x");
  assert.equal(a.claim(real), null);
});

test("LF64 as MW86 reads it: armed at dragstart, no arming since, still visible", () => {
  const ledger = armedLedger();
  const a = ledger.forRoot(ROOT_A);
  // X blurs the window when it takes the pointer grab for the drag: the drop still moves.
  const blurred = a.start("a/x", true);
  ledger.setArmed(false);
  assert.equal(a.claim(blurred), "a/x");
  ledger.setArmed(true);
  // Covered during the drag: the gate reads visibility false, and nothing moves.
  const covered = a.start("a/x", true);
  ledger.setVisible(false);
  ledger.setArmed(false);
  assert.equal(a.claim(covered), null);
  ledger.setVisible(true);
  ledger.setArmed(true);
  // The page hidden during the drag takes the held drag with it, even once shown again.
  const hidden = a.start("a/x", true);
  ledger.pageHidden();
  assert.equal(a.accepts(), false);
  assert.equal(a.claim(hidden), null);
  // A new arming (MW87) drops the held drag: another press is another gesture.
  const rearmed = a.start("a/x", true);
  ledger.setArmed(false);
  ledger.setArmed(true);
  assert.equal(a.accepts(), false);
  assert.equal(a.claim(rearmed), null);
  // Never armed at the start.
  ledger.setArmed(false);
  const unarmed = a.start("a/x", true);
  ledger.setArmed(true);
  assert.equal(a.claim(unarmed), null);
  // A drag that ended takes its record with it; an armed, untouched one moves.
  const ended = a.start("a/x", true);
  a.end();
  assert.equal(a.claim(ended), null);
  assert.equal(a.claim(a.start("a/x", true)), "a/x");
});

test("MW88: a scripted drop carrying the right token moves nothing", () => {
  const a = armedLedger().forRoot(ROOT_A);
  const token = a.start("a/x", true);
  const data = { getData: (flavour: string) => (flavour === EXPLORER_DRAG_MIME ? token : "") };
  assert.equal(droppedRow(a, data, false), null);
  assert.equal(droppedRow(a, data, true), "a/x");
});
