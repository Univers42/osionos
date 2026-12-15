/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   file-writable.test.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The editor shows what the OS allows before a save is refused (os-permissions P2, FP11/FP12/FP13):
// the OS lock wins over the arm gate with its own message, a stat that failed keeps the last answer,
// and a refusal the OS gave (detail os) asks the stat again.
import assert from "node:assert/strict";
import test from "node:test";

import { OS_READ_ONLY_MESSAGE, editorLock, isOsRefusal, osReadOnlyAfter, watchOsReadOnly } from "@/editor-client/fileWritable";
import { fsError } from "@/features/ide/vfs/errors";

const ARM_MESSAGE = "Click in the file to edit it.";
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

test("editorLock: the OS wins with its own message; otherwise the arm gate decides", () => {
  assert.equal(OS_READ_ONLY_MESSAGE, "Your system does not let you change this file.");
  assert.deepEqual(editorLock({ osReadOnly: true, phase: "ARMED" }), { readOnly: true, message: OS_READ_ONLY_MESSAGE });
  assert.deepEqual(editorLock({ osReadOnly: true, phase: "UNARMED" }), { readOnly: true, message: OS_READ_ONLY_MESSAGE });
  assert.deepEqual(editorLock({ osReadOnly: false, phase: "ARMED" }), { readOnly: false, message: ARM_MESSAGE });
  assert.deepEqual(editorLock({ osReadOnly: false, phase: "UNARMED" }), { readOnly: true, message: ARM_MESSAGE });
});

test("the stat reducer takes a good answer and keeps the last one when the stat failed", () => {
  assert.equal(osReadOnlyAfter(false, { readOnly: true }), true);
  assert.equal(osReadOnlyAfter(true, { readOnly: false }), false);
  assert.equal(osReadOnlyAfter(true, null), true);
  assert.equal(osReadOnlyAfter(false, null), false);
});

test("only a PermissionDenied or ReadOnly with detail os is the OS refusing", () => {
  assert.equal(isOsRefusal(fsError("PermissionDenied", undefined, "os")), true);
  assert.equal(isOsRefusal(fsError("ReadOnly", undefined, "os")), true);
  assert.equal(isOsRefusal(fsError("ReadOnly", undefined, "not-yours")), false);
  assert.equal(isOsRefusal(fsError("ReadOnly")), false);
  assert.equal(isOsRefusal(fsError("Io", undefined, "os")), false);
  assert.equal(isOsRefusal(new Error("x")), false);
});

function fakeOsWatch() {
  const changes: boolean[] = [];
  const listeners = new Map<string, () => void>();
  let calls = 0;
  let answer = { readOnly: false };
  let fail = false;
  const view = {
    addEventListener: (type: "focus", run: () => void) => { listeners.set(type, run); },
    removeEventListener: (type: "focus") => { listeners.delete(type); },
  };
  const watch = watchOsReadOnly({
    stat: () => { calls += 1; return fail ? Promise.reject(new Error("stat failed")) : Promise.resolve(answer); },
    view,
    onChange: (osReadOnly) => changes.push(osReadOnly),
  });
  return {
    watch, changes, listeners,
    calls: () => calls,
    setAnswer: (readOnly: boolean) => { answer = { readOnly }; },
    setFail: (value: boolean) => { fail = value; },
    fireFocus: () => listeners.get("focus")?.(),
  };
}

test("a stat taken before a chmod that answers after a newer one does not lock the tab again", async () => {
  const changes: boolean[] = [];
  const answers: Array<(value: { readOnly: boolean }) => void> = [];
  const watch = watchOsReadOnly({
    stat: () => new Promise((resolve) => { answers.push(resolve); }),
    view: { addEventListener: () => undefined, removeEventListener: () => undefined },
    onChange: (osReadOnly) => changes.push(osReadOnly),
  });
  watch.refresh();
  watch.refresh();
  answers[1]({ readOnly: false });
  answers[0]({ readOnly: true });
  await tick();
  assert.deepEqual(changes, []);
  watch.stop();
});

test("the watcher keeps the last answer through a failed stat, and re-stats on an OS refusal and on focus", async () => {
  const os = fakeOsWatch();
  os.setAnswer(true);
  os.watch.refresh();
  await tick();
  assert.deepEqual(os.changes, [true]);
  assert.equal(os.calls(), 1);

  os.setFail(true);
  os.watch.refresh();
  await tick();
  assert.deepEqual(os.changes, [true]);
  assert.equal(os.calls(), 2);

  os.setFail(false);
  os.setAnswer(false);
  os.watch.refused(fsError("PermissionDenied", undefined, "os"));
  await tick();
  assert.deepEqual(os.changes, [true, false]);
  assert.equal(os.calls(), 3);

  os.watch.refused(fsError("ReadOnly", undefined, "not-yours"));
  await tick();
  assert.equal(os.calls(), 3);

  os.fireFocus();
  await tick();
  assert.equal(os.calls(), 4);
});

test("stopping the watcher removes the focus listener and drops a late answer", async () => {
  const os = fakeOsWatch();
  os.watch.stop();
  assert.equal(os.listeners.size, 0);
  os.setAnswer(true);
  os.watch.refresh();
  await tick();
  assert.deepEqual(os.changes, []);
});
