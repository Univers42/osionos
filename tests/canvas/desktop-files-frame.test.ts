// The app's side of the desktop files edition's folder frame (ruling 2026-12-11 local folders, LF2,
// LF11, LF24; 2026-12-13 disk file tabs): the section exists only when the desktop app says its local
// folders are on, the Explorer and each file tab frame exactly the one page main serves, and each
// hears only its own frame, at exactly the files origin.
import assert from "node:assert/strict";
import test from "node:test";

import { DESKTOP_FILES_ORIGIN, DESKTOP_FILES_PAGE, desktopFilesPage, hasDesktopLocalFolders, isFromFilesFrame } from "../../src/features/machines/model/desktopFilesFrame.ts";
import { EDITOR_OPEN_PAGE, EDITOR_READY, readEditorToApp } from "../../src/features/machines/model/editorFrameProtocol.ts";

test("the frame is exactly the files host's index page, with no query", () => {
  assert.equal(DESKTOP_FILES_ORIGIN, "app://files");
  assert.equal(DESKTOP_FILES_PAGE, "app://files/index.html");
  assert.equal(desktopFilesPage(), DESKTOP_FILES_PAGE);
});

test("MS26: a machine's section frames the same page, scoped by the machine's id in the query", () => {
  const id = "3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b";
  assert.equal(desktopFilesPage(id), `app://files/index.html?machine=${id}`);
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

test("LF45: the frame may name a page by a served id and by nothing else", () => {
  const pageId = "0d15c5a0-0000-4000-8000-0000000000a1";
  assert.deepEqual(readEditorToApp({ type: EDITOR_OPEN_PAGE, pageId, path: "/home/x.omd" }), { type: EDITOR_OPEN_PAGE, pageId });
  assert.deepEqual(readEditorToApp({ type: EDITOR_OPEN_PAGE, pageId: `${pageId}~copy-0a1b2c3d` }), { type: EDITOR_OPEN_PAGE, pageId: `${pageId}~copy-0a1b2c3d` });
  for (const bad of ["", "tpl:welcome", "../x", "/Users/me/notes.omd", `${pageId}/../x`, `${pageId}~copy-XYZ`, pageId.toUpperCase(), 7, null]) {
    assert.equal(readEditorToApp({ type: EDITOR_OPEN_PAGE, pageId: bad }), null, String(bad));
  }
});
