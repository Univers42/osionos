// A refused save asks for edits unless main named a reason that no box can lift (writes contract,
// machines-writes MW16): a machine's folder offers "Allow edits…" like this computer's, and only
// shared-path, not-yours, unsafe-rename and server-read-only lock it, each saying its own line. An
// OS refusal (detail os) is its own read-only file state with no button (os-permissions FP5).
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { SAVE_WORDS, SaveNotice, afterAllowEdits, lockedLine, saveStateOf, type SaveState } from "@/editor-client/SaveNotice";
import { fsError } from "@/features/ide/vfs/errors";
import { DiskConflict } from "@/features/ide/vfs/nodeFsClient";

const notice = (state: SaveState, refusal?: string) => renderToStaticMarkup(React.createElement(SaveNotice, {
  state, refusal, onKeepMine: () => undefined, onTakeDisk: () => undefined, onAllowEdits: () => undefined,
}));
const refused = (code: Parameters<typeof fsError>[0], why?: string) => fsError(code, undefined, why);
const LOCKING = [["PermissionDenied", "shared-path"], ["ReadOnly", "not-yours"], ["ReadOnly", "unsafe-rename"], ["ReadOnly", "server-read-only"]] as const;

test("a press on Allow edits saves after the owner's yes, keeps asking after a no, a lost box or a plain ReadOnly", () => {
  assert.equal(afterAllowEdits({ ok: true, allowEdits: true }), "save");
  assert.equal(afterAllowEdits({ ok: true, allowEdits: false }), "ask");
  assert.equal(afterAllowEdits(refused("Interrupted")), "ask");
  assert.equal(afterAllowEdits(null), "ask");
  assert.equal(afterAllowEdits(refused("ReadOnly")), "ask", "a machine's folder asks again, it is not locked");
});

test("only main's four locking reasons lock the folder, each with its own line", () => {
  const lines = LOCKING.map(([code, why]) => lockedLine(refused(code, why)));
  for (const line of lines) assert.ok(typeof line === "string" && line.length > 0);
  assert.equal(new Set(lines).size, LOCKING.length);
  for (const [code, why] of LOCKING) assert.equal(afterAllowEdits(refused(code, why)), "locked", why);
  assert.equal(lockedLine(refused("ReadOnly")), null);
  assert.equal(lockedLine(refused("ReadOnly", "page")), null);
  assert.equal(lockedLine(refused("Unsupported", "name")), null);
  assert.equal(lockedLine(new Error("x")), null);
});

test("a refused save becomes the state that settles it", () => {
  assert.equal(saveStateOf(new DiskConflict()), "conflict");
  assert.equal(saveStateOf(refused("ReadOnly")), "readOnly");
  for (const [code, why] of LOCKING) assert.equal(saveStateOf(refused(code, why)), "locked", why);
  assert.equal(saveStateOf(refused("ReadOnly", "page")), "readOnly");
  assert.equal(saveStateOf(refused("Io")), "failed");
  assert.equal(saveStateOf(refused("NotFound")), "failed");
});

test("a read-only folder's notice offers Allow edits; a locked one says main's reason and offers none", () => {
  assert.match(notice("readOnly"), /Allow edits/);
  const line = lockedLine(refused("ReadOnly", "server-read-only")) ?? "";
  const html = notice("locked", line);
  assert.equal(html.includes("Allow edits"), false);
  assert.ok(html.includes(line), html);
  assert.match(html, /not saved/);
  assert.equal(SAVE_WORDS.locked, "Read-only folder");
});

test("an OS refusal (detail os) is the read-only file state; the folder cases keep their states", () => {
  assert.equal(saveStateOf(refused("PermissionDenied", "os")), "osReadOnly");
  assert.equal(saveStateOf(refused("ReadOnly", "os")), "osReadOnly");
  assert.equal(saveStateOf(refused("ReadOnly", "not-yours")), "locked");
  assert.equal(saveStateOf(refused("ReadOnly")), "readOnly");
  assert.equal(SAVE_WORDS.osReadOnly, "Read-only file");
});

test("the read-only file notice says the system refuses and offers no button; the folder keeps Allow edits", () => {
  const html = notice("osReadOnly");
  assert.ok(html.includes("Your system does not let you change this file."), html);
  assert.match(html, /not saved/);
  assert.equal(html.includes("Allow edits"), false);
  assert.equal(html.includes("This folder is read-only"), false);
  assert.match(notice("readOnly"), /Allow edits/);
});
