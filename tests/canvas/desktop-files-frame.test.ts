// The app's side of the desktop files edition's folder frame (ruling 2026-12-11 local folders, LF2,
// LF11, LF24; 2026-12-13 disk file tabs): the section exists only when the desktop app says its local
// folders are on, the Explorer and each file tab frame exactly the one page main serves, and each
// hears only its own frame, at exactly the files origin.
import assert from "node:assert/strict";
import test from "node:test";

import { DESKTOP_FILES_ORIGIN, DESKTOP_FILES_PAGE, hasDesktopLocalFolders, isFromFilesFrame } from "../../src/features/machines/model/desktopFilesFrame.ts";
import { EDITOR_READY, readEditorToApp } from "../../src/features/machines/model/editorFrameProtocol.ts";

test("the frame is exactly the files host's index page, with no query", () => {
  assert.equal(DESKTOP_FILES_ORIGIN, "app://files");
  assert.equal(DESKTOP_FILES_PAGE, "app://files/index.html");
});

test("the section exists only when the desktop bridge says local folders are on", () => {
  assert.equal(hasDesktopLocalFolders({ osionosDesktop: { localFolders: true } }), true);
  assert.equal(hasDesktopLocalFolders({ osionosDesktop: {} }), false);
  assert.equal(hasDesktopLocalFolders({ osionosDesktop: { localFolders: "yes" } }), false);
  assert.equal(hasDesktopLocalFolders({}), false);
});

test("the app hears only its own frame, at exactly the files origin", () => {
  const frame = {};
  assert.equal(isFromFilesFrame({ origin: "app://files", source: frame }, frame), true);
  assert.equal(isFromFilesFrame({ origin: "app://files", source: {} }, frame), false);
  assert.equal(isFromFilesFrame({ origin: "app://osionos", source: frame }, frame), false);
  assert.equal(isFromFilesFrame({ origin: "app://files.evil", source: frame }, frame), false);
  assert.equal(isFromFilesFrame({ origin: "app://files", source: null }, null), false);
});

test("the frame's ready message reads as ready, and nothing else rides on it", () => {
  assert.deepEqual(readEditorToApp({ type: EDITOR_READY, path: "/home" }), { type: EDITOR_READY });
  assert.equal(readEditorToApp({ type: "osionos-editor/readyx" }), null);
});
