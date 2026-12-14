// This computer's frame asks main for its native folder box and keeps its tree drawn while the box is
// open: a blank frame there was the only thing a remount (closing and reopening the side bar) could
// lose, because main tells every live frame the roots changed. Other pages browse in FolderPicker.
import assert from "node:assert/strict";
import test from "node:test";

import { showsFolderBrowser } from "@/editor-client/desktopSession";

const local = { desktop: true, machine: undefined };
const machine = { desktop: true, machine: "0f8fad5b-d9cb-469f-a165-70867728950e" };
const web = { desktop: undefined, machine: undefined };

test("this computer's frame keeps its tree while main's native folder box is open", () => {
  assert.equal(showsFolderBrowser(true, local), false);
});

test("a machine's frame and the web page browse in FolderPicker while picking", () => {
  assert.equal(showsFolderBrowser(true, machine), true);
  assert.equal(showsFolderBrowser(true, web), true);
});

test("no page shows FolderPicker when nothing is being picked", () => {
  for (const session of [local, machine, web]) assert.equal(showsFolderBrowser(false, session), false);
});
