// A machine's picker never offers hidden folders: its main refuses `hidden` (MS22), so a ticked box
// there turned the whole listing into "This folder could not be read." (native smoke, 2026-12-14).
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { FolderPicker } from "@/editor-client/FolderPicker";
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
