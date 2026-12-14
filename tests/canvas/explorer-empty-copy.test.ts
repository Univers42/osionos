// R9: a machine's frame with no folder shown says it browses that machine, read-only until its owner allows edits; this
// computer's keeps its own words.
import assert from "node:assert/strict";
import test from "node:test";

import { emptyFoldersCopy } from "../../src/editor-client/desktopSession.ts";

const MACHINE = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";

test("a machine-scoped frame with no folder offers to show one, read-only until edits are allowed", () => {
  assert.deepEqual(emptyFoldersCopy({ machine: MACHINE }), {
    title: "No folder shown yet",
    body: "Choose a folder on this machine to browse it here. It opens read-only until you allow edits.",
    action: "Show a folder",
  });
});

test("this computer's frame with no folder keeps its own empty state", () => {
  const local = {
    title: "No folder open",
    body: "Open a project from this computer to edit and run it here. Your files stay on this computer.",
    action: "Open folder",
  };
  assert.deepEqual(emptyFoldersCopy({}), local);
  assert.deepEqual(emptyFoldersCopy({ machine: undefined }), local);
});
