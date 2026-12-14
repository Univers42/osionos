// A file tab that lost its file says where the file was: a machine's tab never blames this computer,
// and a read that stayed interrupted is not reported as an unreadable file.
import assert from "node:assert/strict";
import test from "node:test";

import { fileGoneCopy, FILE_INTERRUPTED } from "../../src/editor-client/desktopSession.ts";

const MACHINE = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";

test("a missing file is on this computer for a local tab and on the machine for a machine's tab", () => {
  assert.equal(fileGoneCopy({}), "It was moved or deleted on this computer.");
  assert.equal(fileGoneCopy({ machine: MACHINE }), "It was moved or deleted on that machine, or the machine was removed from the Explorer.");
});

test("an interrupted read says the folder is busy, that ASAP retries, and what to do after", () => {
  assert.deepEqual(FILE_INTERRUPTED, { title: "This file is not answering yet", body: "Its folder is busy or still connecting. ASAP tries again for about two minutes; after that, close this tab and open the file again." });
});
