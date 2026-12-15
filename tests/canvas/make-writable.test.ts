/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   make-writable.test.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Make writable… in the OS read-only bar (os-permissions-change FC1, FC2, FC8, FC16, L9):
// only `{ ok: true, unlockable: true }` shows the button, `makeFileWritable` refreshes at once
// without waiting for a watch event, and a dirty buffer saves once the re-stat says writable.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { SaveNotice, type SaveState } from "@/editor-client/SaveNotice";
import { watchOsReadOnly } from "@/editor-client/fileWritable";
import { isUnlockableAnswer, requestMakeWritable, takeUnlockSave, type MakeWritableClient } from "@/editor-client/useMakeWritable";
import { fsError } from "@/features/ide/vfs/errors";

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

const notice = (state: SaveState, onMakeWritable?: () => void) => renderToStaticMarkup(React.createElement(SaveNotice, {
  state, onKeepMine: () => undefined, onTakeDisk: () => undefined, onAllowEdits: () => undefined, onMakeWritable,
}));

test("FC1: only { ok: true, unlockable: true } is unlockable; false, missing, malformed or errors hide the button", () => {
  assert.equal(isUnlockableAnswer({ ok: true, unlockable: true }), true);
  assert.equal(isUnlockableAnswer({ ok: true, unlockable: false }), false);
  assert.equal(isUnlockableAnswer({ ok: true }), false);
  assert.equal(isUnlockableAnswer({ unlockable: true }), false);
  assert.equal(isUnlockableAnswer({ ok: false, unlockable: true }), false);
  assert.equal(isUnlockableAnswer({ error: "Unsupported" }), false);
  assert.equal(isUnlockableAnswer(null), false);
  assert.equal(isUnlockableAnswer(undefined), false);
});

test("FC2: osReadOnly keeps its sentence and shows zero buttons without onMakeWritable, one with it; other bars are unchanged", () => {
  const withoutButton = notice("osReadOnly");
  assert.ok(withoutButton.includes("Your system does not let you change this file. Your changes are not saved."));
  assert.equal(withoutButton.match(/<button/g)?.length ?? 0, 0);

  const withButton = notice("osReadOnly", () => undefined);
  assert.ok(withButton.includes("Your system does not let you change this file. Your changes are not saved."));
  assert.equal(withButton.match(/<button/g)?.length ?? 0, 1);
  assert.ok(withButton.includes("Make writable…"));

  assert.equal(notice("readOnly", () => undefined).includes("Make writable"), false);
  assert.match(notice("readOnly", () => undefined), /Allow edits…/);
  assert.equal(notice("conflict", () => undefined).match(/<button/g)?.length ?? 0, 2);
});

test("FC8 & FC16/L9: ok refreshes once with silent watches, then saves a dirty buffer once writable and leaves a clean one", async () => {
  let readOnly = true;
  let statCalls = 0;
  let dirty = true;
  let saves = 0;
  const pending = { current: false };
  const watch = watchOsReadOnly({
    stat: async () => { statCalls += 1; return { readOnly }; },
    view: { addEventListener: () => undefined, removeEventListener: () => undefined },
    onChange: (next) => { if (takeUnlockSave(pending, next, () => dirty)) saves += 1; },
  });
  watch.refresh();
  await tick();
  assert.equal(statCalls, 1);

  const client: MakeWritableClient = {
    request: async (op) => {
      assert.equal(op, "makeFileWritable");
      readOnly = false;
      return { ok: true, readOnly: false };
    },
  };
  let allowEditsCalls = 0;
  const told: Array<string | null> = [];
  const outcome = await requestMakeWritable({
    client,
    root: "r1",
    rel: "notes.md",
    refresh: () => { pending.current = true; watch.refresh(); },
    allowEdits: () => { allowEditsCalls += 1; },
    tell: (line) => told.push(line),
  });
  assert.equal(outcome, "unlocked");
  await tick();
  assert.equal(statCalls, 2);
  assert.equal(saves, 1);
  assert.equal(allowEditsCalls, 0);
  assert.deepEqual(told, []);

  // A clean buffer is not saved after unlock.
  dirty = false;
  readOnly = true;
  watch.refresh();
  await tick();
  await requestMakeWritable({
    client,
    root: "r1",
    rel: "notes.md",
    refresh: () => { pending.current = true; watch.refresh(); },
    allowEdits: () => { allowEditsCalls += 1; },
    tell: (line) => told.push(line),
  });
  await tick();
  assert.equal(saves, 1);
  watch.stop();
});

test("ReadOnly runs allowEdits and asks nothing else; changed: false does nothing; other errors tell a fixed sentence", async () => {
  let refreshes = 0;
  let allowEditsCalls = 0;
  const told: Array<string | null> = [];

  const readOnlyClient: MakeWritableClient = { request: async () => { throw fsError("ReadOnly"); } };
  assert.equal(await requestMakeWritable({
    client: readOnlyClient, root: "r1", rel: "a.md",
    refresh: () => { refreshes += 1; }, allowEdits: () => { allowEditsCalls += 1; }, tell: (line) => told.push(line),
  }), "done");
  assert.deepEqual([refreshes, allowEditsCalls, told], [0, 1, []]);

  const cancelClient: MakeWritableClient = { request: async () => ({ ok: true, changed: false }) };
  assert.equal(await requestMakeWritable({
    client: cancelClient, root: "r1", rel: "a.md",
    refresh: () => { refreshes += 1; }, allowEdits: () => { allowEditsCalls += 1; }, tell: (line) => told.push(line),
  }), "done");
  assert.deepEqual([refreshes, allowEditsCalls, told], [0, 1, []]);

  const secret = "/Users/alice/secret/path";
  const failClient: MakeWritableClient = { request: async () => { throw new Error(secret); } };
  await requestMakeWritable({
    client: failClient, root: "r1", rel: "a.md",
    refresh: () => { refreshes += 1; }, allowEdits: () => { allowEditsCalls += 1; }, tell: (line) => told.push(line),
  });
  assert.equal(told.length, 1);
  assert.ok(typeof told[0] === "string" && !told[0].includes(secret));
});
