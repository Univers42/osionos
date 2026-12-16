// The messages the right-click menus add to the app <-> files frame protocol (ruling workbench WB3):
// a file item names a key and one of main's host items, never a path; anything else reads as null.
import assert from "node:assert/strict";
import test from "node:test";

import {
  EDITOR_HOST, EDITOR_OPEN_TAB, EDITOR_REVEAL, EDITOR_REVEAL_IN_EXPLORER, EDITOR_THEME, readAppToEditor, readEditorToApp,
} from "@/features/machines/model/editorFrameProtocol";

const KEY = "abcdefghij0123456789";

test("the app may ask a file's frame to run one of main's host items on its file", () => {
  for (const item of ["copyPath", "copyRelPath", "reveal", "openTerminal"]) {
    assert.deepEqual(readAppToEditor({ type: EDITOR_HOST, key: KEY, item }), { type: EDITOR_HOST, key: KEY, item });
  }
  assert.equal(readAppToEditor({ type: EDITOR_HOST, key: KEY, item: "delete" }), null);
  assert.equal(readAppToEditor({ type: EDITOR_HOST, key: "/etc/passwd", item: "reveal" }), null);
  assert.equal(readAppToEditor({ type: EDITOR_HOST, key: KEY }), null);
});

test("the app may ask a folders frame to reveal a file by its key, and by nothing else", () => {
  assert.deepEqual(readAppToEditor({ type: EDITOR_REVEAL, key: KEY, rel: "x" }), { type: EDITOR_REVEAL, key: KEY });
  assert.equal(readAppToEditor({ type: EDITOR_REVEAL, key: "notes/a.md" }), null);
});

test("a file's frame may ask the app to reveal its file in the Explorer, by key", () => {
  assert.deepEqual(readEditorToApp({ type: EDITOR_REVEAL_IN_EXPLORER, key: KEY }), { type: EDITOR_REVEAL_IN_EXPLORER, key: KEY });
  assert.equal(readEditorToApp({ type: EDITOR_REVEAL_IN_EXPLORER, key: 7 }), null);
});

test("an open-tab may ask for the side, and anything but true leaves it out", () => {
  assert.deepEqual(readEditorToApp({ type: EDITOR_OPEN_TAB, key: KEY, title: "a.md", side: true }), { type: EDITOR_OPEN_TAB, key: KEY, title: "a.md", side: true });
  assert.deepEqual(readEditorToApp({ type: EDITOR_OPEN_TAB, key: KEY, title: "a.md", side: "yes" }), { type: EDITOR_OPEN_TAB, key: KEY, title: "a.md" });
});

// Explorer fit (2026-12-15): a files frame painted the plain material's inks inside the Liquid Glass explorer.
test("the app's material and motion reach a frame, and an unsafe value does not", () => {
  const theme = { theme: "dark", material: "liquid-glass", motion: "reduce" };
  assert.deepEqual(readAppToEditor({ type: EDITOR_THEME, theme }), { type: EDITOR_THEME, theme });
  assert.equal(readAppToEditor({ type: EDITOR_THEME, theme: { material: "glass;color:red" } }), null);
});

test("only the app can request editor focus and the reader drops extra fields", () => {
  const focus = { type: "osionos-editor/focus" };
  assert.deepEqual(readAppToEditor(focus), focus);
  assert.deepEqual(readAppToEditor({ ...focus, line: 13 }), focus);
  assert.equal(readEditorToApp(focus), null);
});
