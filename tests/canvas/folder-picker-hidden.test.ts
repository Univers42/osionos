// A machine's picker never offers hidden folders: its main refuses `hidden` (MS22), so a ticked box
// there turned the whole listing into "This folder could not be read." (native smoke, 2026-12-14).
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { offersHiddenFolders } from "@/editor-client/desktopSession";
import { FolderPicker } from "@/editor-client/FolderPicker";
import { describePickFailure } from "@/editor-client/folderPickerFailure";
import { fsError } from "@/features/ide/vfs/errors";
import type { NodeFsClient } from "@/features/ide/vfs/nodeFsClient";

const client = { request: () => new Promise(() => undefined), onRootsChanged: () => () => undefined, onWatch: () => () => undefined, close: () => undefined } as unknown as NodeFsClient;
const picker = (hiddenFolders: boolean) => renderToStaticMarkup(React.createElement(FolderPicker, { client, hiddenFolders, onOpened: () => undefined, onCancel: () => undefined }));

test("this computer's picker offers hidden folders", () => {
  assert.match(picker(true), /name="show-hidden-folders"/);
});

test("a picker whose host refuses hidden folders does not offer them", () => {
  const html = picker(false);
  assert.equal(html.includes("show-hidden-folders"), false);
  assert.equal(html.includes("Show hidden folders"), false);
});

test("a machine-scoped frame's picker does not offer hidden folders, this computer's does", () => {
  const machine = "0b1e4c2a-6f3d-4e8b-9a71-5c2d8e0f4b13";
  assert.equal(offersHiddenFolders({ desktop: true }), true);
  assert.equal(offersHiddenFolders({ desktop: true, machine }), false);
  assert.equal(picker(offersHiddenFolders({ desktop: true, machine })).includes("show-hidden-folders"), false);
});

test("F11: each refusal a picker can meet reads its own fixed line", () => {
  const lines = (["Unsupported", "NoSpace", "Interrupted", "PermissionDenied"] as const).map((code) => describePickFailure(fsError(code, undefined, "server text")));
  assert.equal(new Set(lines).size, lines.length);
  for (const line of lines) assert.equal(line.includes("server text"), false);
  assert.match(lines[3], /inside your home folder/);
  assert.equal(describePickFailure(new Error("boom")), "This folder could not be read.");
  assert.equal(describePickFailure(fsError("Io")), "This folder could not be read.");
});
