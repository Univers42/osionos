/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   make-private.test.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// "Make private…" on a machine folder's PermissionDenied:shared-path refusal (MC15-MC23):
// wireError carries cannot-repair and the six repair values only, makePrivateOutcome maps every
// row of the op table to retry/keep/fixed line, and both SaveNotice and Explorer retry once.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { createDesktopFsClient, type FsAnswer } from "@/editor-client/desktopFsClient";
import { SaveNotice, type SaveState } from "@/editor-client/SaveNotice";
import {
  MAKE_PRIVATE_REPAIR_LINES,
  isSharedPathRefusal,
  makePrivateOutcome,
  requestFileMakePrivate,
  requestMakePrivate,
  type MakePrivateClient,
  type MakePrivateRepair,
} from "@/editor-client/useMakePrivate";
import { ExplorerNotice } from "@/features/ide/ui/ExplorerStates";
import { applyExplorerMakePrivate, type ExplorerRepairable } from "@/features/ide/ui/useExplorerActions";
import { fsError, isFsError } from "@/features/ide/vfs/errors";
import { wireError } from "@/features/ide/vfs/nodeFsClient";

const saveNotice = (state: SaveState, refusal?: string, onMakePrivate?: () => void) => renderToStaticMarkup(React.createElement(SaveNotice, {
  state, refusal, onKeepMine: () => undefined, onTakeDisk: () => undefined, onAllowEdits: () => undefined, onMakePrivate,
}));

test("makePrivateOutcome maps every row of the op table and all six repair sentences", () => {
  assert.equal(makePrivateOutcome({ ok: true, private: true, changed: 2 }), "retry");
  assert.equal(makePrivateOutcome({ ok: true, private: false }), "keep");

  const repairs: Record<MakePrivateRepair, string> = {
    admin: "ASAP is signed in to that machine as its administrator (root), so it will not change folders there.",
    root: "A folder on the way belongs to that machine's administrator, so only they can make it private.",
    other: "A folder on the way belongs to another account on that machine, so only it can make it private.",
    "still-shared": "Even made private, a folder on the way would still let another account replace it.",
    server: "That machine does not let ASAP change a folder's permissions.",
    special: "A folder on the way is set up for sharing on that machine (setuid, setgid or sticky), so ASAP leaves it as it is.",
  };
  for (const [repair, expected] of Object.entries(repairs) as Array<[MakePrivateRepair, string]>) {
    assert.equal(MAKE_PRIVATE_REPAIR_LINES[repair], expected);
    assert.deepEqual(makePrivateOutcome({ error: "PermissionDenied", why: "cannot-repair", repair }), { line: expected });
    assert.deepEqual(makePrivateOutcome(wireError("PermissionDenied", "cannot-repair", repair)), { line: expected });
  }

  assert.deepEqual(
    makePrivateOutcome(wireError("PermissionDenied", "shared-path")),
    { line: "Some folders could not be made private, so ASAP still will not write here." },
  );
  assert.deepEqual(
    makePrivateOutcome({ error: "PermissionDenied", why: "shared-path", changed: 1 }),
    { line: "Some folders could not be made private, so ASAP still will not write here." },
  );
  assert.deepEqual(
    makePrivateOutcome(wireError("Interrupted")),
    { line: "Another question is still open. Answer it, then try again." },
  );
  assert.deepEqual(
    makePrivateOutcome(wireError("ReadOnly")),
    { line: "This folder is read-only." },
  );
});

test("unknown repair values are dropped by wireError and never leak into the outcome sentence", async () => {
  const secret = "/Users/alice/secret-folder";
  const dropped = wireError("PermissionDenied", "cannot-repair", secret);
  assert.ok(isFsError(dropped));
  assert.equal(dropped.code, "PermissionDenied");
  assert.equal(dropped.detail, "cannot-repair");
  assert.equal("repair" in dropped, false);

  const outcome = makePrivateOutcome(dropped);
  assert.equal(typeof outcome, "object");
  if (typeof outcome === "object") assert.equal(outcome.line.includes(secret), false);

  const post = (body: Record<string, unknown>): Promise<FsAnswer> => {
    if (body.op === "hello") return Promise.resolve({ status: 200, body: { ok: true, session: "s1" } });
    if (body.op === "events") return new Promise(() => undefined);
    return Promise.resolve({ status: 200, body: { error: "PermissionDenied", why: "cannot-repair", repair: "bogus" } });
  };
  const client = createDesktopFsClient({ post, onState: () => undefined, later: () => undefined });
  await assert.rejects(client.request("makePrivate", { root: "r1", rel: "a.md" }), (error: unknown) => (
    isFsError(error) && error.code === "PermissionDenied" && error.detail === "cannot-repair" && !("repair" in error)
  ));
  client.close();
});

test("SaveNotice and ExplorerNotice show Make private… only when offered", () => {
  const shared = "A folder on the way to this one can be changed by other accounts on that machine, so ASAP will not write here.";
  const withButton = saveNotice("locked", shared, () => undefined);
  assert.ok(withButton.includes(shared));
  assert.match(withButton, /Make private…/);
  assert.equal(withButton.match(/<button/g)?.length ?? 0, 1);

  const localOrOtherWhy = saveNotice("locked", shared);
  assert.equal(localOrOtherWhy.includes("Make private"), false);
  assert.equal(saveNotice("readOnly", undefined, () => undefined).includes("Make private"), false);
  assert.equal(saveNotice("osReadOnly", undefined, () => undefined).includes("Make private"), false);

  const explorerWith = renderToStaticMarkup(React.createElement(ExplorerNotice, {
    message: shared, onDismiss: () => undefined, action: { label: "Make private…", onClick: () => undefined },
  }));
  assert.match(explorerWith, /Make private…/);
  const explorerWithout = renderToStaticMarkup(React.createElement(ExplorerNotice, {
    message: shared, onDismiss: () => undefined,
  }));
  assert.equal(explorerWithout.includes("Make private"), false);
});

test("File tab makePrivate retries save once on private:true, keeps on Cancel, and drops button on cannot-repair", async () => {
  const sent: Array<{ op: string; fields: Record<string, unknown> }> = [];
  let saves = 0;
  let sharedPath = true;
  let lockedBy: string | null = "initial";

  const retryClient: MakePrivateClient = {
    request: async (op, fields) => { sent.push({ op, fields }); return { ok: true, private: true, changed: 1 }; },
  };
  assert.equal(await requestFileMakePrivate({
    client: retryClient, root: "r1", rel: "dir/notes.md",
    setSharedPath: (next) => { sharedPath = next; },
    setLockedBy: (line) => { lockedBy = line; },
    save: () => { saves += 1; },
  }), "retry");
  assert.deepEqual(sent, [{ op: "makePrivate", fields: { root: "r1", rel: "dir/notes.md" } }]);
  assert.equal(saves, 1);
  assert.equal(sharedPath, false);

  sharedPath = true;
  lockedBy = "initial";
  const cancelClient: MakePrivateClient = { request: async () => ({ ok: true, private: false }) };
  assert.equal(await requestFileMakePrivate({
    client: cancelClient, root: "r1", rel: "dir/notes.md",
    setSharedPath: (next) => { sharedPath = next; },
    setLockedBy: (line) => { lockedBy = line; },
    save: () => { saves += 1; },
  }), "keep");
  assert.equal(saves, 1);
  assert.equal(sharedPath, true);
  assert.equal(lockedBy, "initial");

  const cannotRepairClient: MakePrivateClient = {
    request: async () => { throw wireError("PermissionDenied", "cannot-repair", "other"); },
  };
  await requestFileMakePrivate({
    client: cannotRepairClient, root: "r1", rel: "dir/notes.md",
    setSharedPath: (next) => { sharedPath = next; },
    setLockedBy: (line) => { lockedBy = line; },
    save: () => { saves += 1; },
  });
  assert.equal(sharedPath, false);
  assert.equal(lockedBy, MAKE_PRIVATE_REPAIR_LINES.other);
});

test("Explorer makePrivate unwraps wordingRefusals errors, retries original work once, and handles Cancel/cannot-repair", async () => {
  const wrapped = new Error("worded", { cause: fsError("PermissionDenied", undefined, "shared-path") });
  assert.equal(isSharedPathRefusal(wrapped), true);
  assert.equal(isSharedPathRefusal(fsError("PermissionDenied", undefined, "git")), false);

  let workCalls = 0;
  let notice: string | null = "Could not create \"a.md\": ...";
  let repairable: ExplorerRepairable | null = {
    rel: "sub/a.md",
    retry: async () => { workCalls += 1; notice = null; repairable = null; },
  };
  const okClient: MakePrivateClient = { request: async () => ({ ok: true, private: true, changed: 1 }) };
  await applyExplorerMakePrivate(
    repairable,
    (rel) => requestMakePrivate(okClient, "r1", rel),
    (line) => { notice = line; },
    (next) => { repairable = next; },
  );
  assert.equal(workCalls, 1);
  assert.equal(notice, null);
  assert.equal(repairable, null);

  notice = "Could not create \"a.md\": ...";
  repairable = { rel: "sub/a.md", retry: async () => { workCalls += 1; } };
  const cancelClient: MakePrivateClient = { request: async () => ({ ok: true, private: false }) };
  await applyExplorerMakePrivate(
    repairable,
    (rel) => requestMakePrivate(cancelClient, "r1", rel),
    (line) => { notice = line; },
    (next) => { repairable = next; },
  );
  assert.equal(workCalls, 1);
  assert.equal(notice, "Could not create \"a.md\": ...");
  assert.notEqual(repairable, null);

  const adminClient: MakePrivateClient = {
    request: async () => { throw wireError("PermissionDenied", "cannot-repair", "admin"); },
  };
  await applyExplorerMakePrivate(
    repairable,
    (rel) => requestMakePrivate(adminClient, "r1", rel),
    (line) => { notice = line; },
    (next) => { repairable = next; },
  );
  assert.equal(notice, MAKE_PRIVATE_REPAIR_LINES.admin);
  assert.equal(repairable, null);
});
