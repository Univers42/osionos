// A machine's folder never takes edits in phase 1: its main answers ReadOnly to allowEdits as well
// (machines-ssh, phase 1 read-only), so "Allow edits…" on its file was a button that did nothing
// (native smoke, 2026-12-14). That refusal now settles the notice: no button, the reason said.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { SAVE_WORDS, SaveNotice, afterAllowEdits, type SaveState } from "@/editor-client/SaveNotice";
import { fsError } from "@/features/ide/vfs/errors";

const notice = (state: SaveState) => renderToStaticMarkup(React.createElement(SaveNotice, {
  state, onKeepMine: () => undefined, onTakeDisk: () => undefined, onAllowEdits: () => undefined,
}));

test("a press on Allow edits saves after the owner's yes, keeps asking after a no or a lost box", () => {
  assert.equal(afterAllowEdits({ ok: true, allowEdits: true }), "save");
  assert.equal(afterAllowEdits({ ok: true, allowEdits: false }), "ask");
  assert.equal(afterAllowEdits(fsError("Interrupted")), "ask");
  assert.equal(afterAllowEdits(null), "ask");
});

test("a folder whose main refuses allowEdits itself is locked", () => {
  assert.equal(afterAllowEdits(fsError("ReadOnly")), "locked");
});

test("a locked folder's notice offers no Allow edits and says the changes are not saved", () => {
  const html = notice("locked");
  assert.equal(html.includes("Allow edits"), false);
  assert.match(html, /not saved/);
  assert.equal(SAVE_WORDS.locked, "Read-only folder");
  assert.match(notice("readOnly"), /Allow edits/);
});
