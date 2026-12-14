// Forgetting a machine (or removing a folder) left its file tab showing the old text as if nothing
// happened (native smoke, 2026-12-14): the tab re-read only on a new key or a reconnect. The tab
// now asks for the roots when main says they changed; a root no longer listed says the file is
// gone, and the text stays on screen so nothing typed is lost.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { SAVE_WORDS, SaveNotice, isRootGone } from "@/editor-client/SaveNotice";

const notice = renderToStaticMarkup(React.createElement(SaveNotice, {
  state: "gone", onKeepMine: () => undefined, onTakeDisk: () => undefined, onAllowEdits: () => undefined,
}));

test("a root still listed is not gone; one missing from the answer is", () => {
  const roots = { ok: true, roots: [{ id: "a", label: "A" }, { id: "b", label: "B" }] };
  assert.equal(isRootGone(roots, "a"), false);
  assert.equal(isRootGone(roots, "c"), true);
  assert.equal(isRootGone({ ok: true, roots: [] }, "a"), true);
});

test("an answer that is not a roots list says nothing about the root", () => {
  assert.equal(isRootGone(null, "a"), false);
  assert.equal(isRootGone({ ok: true }, "a"), false);
});

test("a gone file's notice says so and offers no save", () => {
  assert.match(notice, /This file is gone/);
  assert.equal(notice.includes("Allow edits"), false);
  assert.equal(notice.includes("Keep mine"), false);
  assert.equal(SAVE_WORDS.gone, "Folder removed");
});
