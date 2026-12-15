/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   editor-arm.test.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import type { VisibilityEntry } from "@/editor-client/armGate";
import { createEditorArm, initialEditorArm, nextEditorArm, type EditorArmEvent } from "@/editor-client/editorArm";
import { editorLock, OS_READ_ONLY_MESSAGE } from "@/editor-client/fileWritable";
import { EDITOR_HOST, EDITOR_OPEN, EDITOR_REVEAL, EDITOR_REVEAL_LINE, EDITOR_THEME } from "@/features/machines/model/editorFrameProtocol";

const press = { type: "press", trusted: true } as const;
const seen = { type: "visibility", value: "visible", focused: true } as const;
const cover = { ...seen, value: "hidden" } as const;
const open = { type: "open", key: "a" } as const;
const after = (...events: EditorArmEvent[]) => events.reduce(nextEditorArm, initialEditorArm);
const away = { focused: false, sinceFocusMs: null };
const back = { focused: true, sinceFocusMs: 250 };

function fakeClock() {
  let time = 0;
  const timers = new Map<() => void, number>();
  return {
    now: () => time,
    schedule(run: () => void, ms: number) {
      timers.set(run, time + ms);
      return () => { timers.delete(run); };
    },
    async advance(ms = 0) {
      time += ms;
      for (const [run, due] of timers) {
        if (due > time) continue;
        timers.delete(run);
        run();
      }
      await Promise.resolve();
      await Promise.resolve();
    },
  };
}

function fakeFrame(...answers: Record<string, unknown>[]) {
  const clock = fakeClock();
  const listeners = new Map<string, (event: Event) => void>();
  const view = {
    addEventListener(type: string, run: (event: Event) => void, capture: boolean) {
      assert.equal(capture, true);
      listeners.set(type, run);
    },
    removeEventListener(type: string) { listeners.delete(type); },
  };
  const page = { ...view, documentElement: {}, visibilityState: "visible", hasFocus: () => true };
  let report: (entry: VisibilityEntry) => void = () => undefined;
  const store = createEditorArm({
    ...clock, view: view as never, page: page as never,
    askMain: () => answers.length ? Promise.resolve(answers.shift() ?? null) : new Promise<null>(() => undefined),
    observe(target, onEntry) {
      assert.equal(target, page.documentElement);
      report = onEntry;
      return () => undefined;
    },
  });
  const fire = (type: string, isTrusted = true, target = view) => listeners.get(type)?.({ target, isTrusted } as unknown as Event);
  const show = (isVisible: boolean) => report({ isVisible, isIntersecting: true, intersectionRect: { width: 800, height: 600 } });
  show(true);
  fire("pointerdown");
  store.open("a");
  const phase = () => store.getSnapshot().phase;
  assert.equal(phase(), "ARMED");
  return { ...store, ...clock, phase, fire, show, page, answers };
}

test("press while unreported → not armed", () => {
  assert.equal(after(press, seen).phase, "UNARMED");
});

test("an untrusted press never arms", () => {
  assert.equal(after(seen, { ...press, trusted: false }).phase, "UNARMED");
});

test("a click into an unfocused frame: pointerdown arms, the focus that follows keeps it", () => {
  const frame = fakeFrame();
  frame.fire("focus");
  assert.equal(frame.phase(), "ARMED");
});

test("a frame showing no file (the tree) drops its arm on blur and never asks main", () => {
  assert.equal(after(seen, press, { type: "blur" }).phase, "UNARMED");
});

test("EDITOR_OPEN swap keeps visibility, drops arm", () => {
  const state = after(seen, press, open, { ...open, key: "b" });
  assert.equal(state.phase, "UNARMED");
  assert.equal(state.file, "b");
  assert.equal(state.visibility, "visible");
});

test("OS blur (main false) → suspended, focus + main true within 250 ms → armed", async () => {
  const frame = fakeFrame(away, back);
  frame.fire("blur");
  assert.equal(frame.phase(), "PENDING_BLUR");
  await frame.advance();
  assert.equal(frame.phase(), "os");
  frame.fire("focus");
  assert.equal(frame.phase(), "os");
  await frame.advance();
  assert.equal(frame.phase(), "ARMED");
});

test("blur + main true twice → unarmed", async () => {
  const frame = fakeFrame(back, back);
  frame.fire("blur");
  await frame.advance();
  await frame.advance(49);
  assert.equal(frame.answers.length, 1);
  await frame.advance(1);
  assert.equal(frame.phase(), "UNARMED");
});

test("blur + no answer → unarmed", async () => {
  const frame = fakeFrame();
  frame.fire("blur");
  await frame.advance(499);
  assert.equal(frame.phase(), "PENDING_BLUR");
  await frame.advance(1);
  assert.equal(frame.phase(), "UNARMED");
});

test("suspended(os) + focus + sinceFocusMs 900 → unarmed", async () => {
  const frame = fakeFrame(away, { ...back, sinceFocusMs: 900 });
  frame.fire("blur");
  await frame.advance();
  frame.fire("focus");
  await frame.advance();
  assert.equal(frame.phase(), "UNARMED");
});

test("cover, uncover → armed", () => {
  const frame = fakeFrame();
  const changes: string[] = [];
  frame.subscribe(() => changes.push(frame.phase()));
  frame.show(false);
  frame.fire("paste", false);
  frame.pageMessage(EDITOR_THEME);
  frame.show(true);
  assert.deepEqual(changes, ["cover", "ARMED"]);
});

test("cover, ⌘A (keydown), uncover → not armed", () => {
  for (const name of ["keydown", "beforeinput", "paste", "drop", "compositionstart"]) {
    const frame = fakeFrame();
    frame.show(false);
    frame.fire(name);
    frame.show(true);
    assert.equal(frame.phase(), "UNARMED", name);
  }
});

test("cover, REVEAL_LINE, uncover → not armed", () => {
  for (const type of [EDITOR_OPEN, EDITOR_REVEAL, EDITOR_REVEAL_LINE, EDITOR_HOST]) {
    const frame = fakeFrame();
    frame.show(false);
    frame.pageMessage(type);
    frame.show(true);
    assert.equal(frame.phase(), "UNARMED", type);
  }
});

test("suspended(os) + OPEN → unarmed", async () => {
  const frame = fakeFrame(away);
  frame.fire("blur");
  await frame.advance();
  frame.open("a");
  assert.equal(frame.phase(), "UNARMED");
});

test("cover then blur → unarmed", () => {
  assert.equal(after(seen, press, cover, { type: "blur" }, seen).phase, "UNARMED");
  assert.equal(after(seen, press, { ...cover, focused: false }, seen).phase, "UNARMED");
});

test("hidden → unarmed", () => {
  const frame = fakeFrame();
  frame.page.visibilityState = "hidden";
  frame.fire("visibilitychange");
  assert.equal(frame.phase(), "UNARMED");
});

test("X11 retry can suspend, but a host action invalidates an outstanding resume", async () => {
  const frame = fakeFrame(back, away, back);
  frame.fire("blur");
  await frame.advance();
  await frame.advance(50);
  assert.equal(frame.phase(), "os");
  frame.fire("focus");
  frame.pageMessage(EDITOR_HOST);
  await frame.advance();
  assert.equal(frame.phase(), "UNARMED");
});

test("focus before classification drops the arm and ignores the late blur answer", async () => {
  const frame = fakeFrame(away);
  frame.fire("blur");
  frame.fire("focus");
  await frame.advance();
  assert.equal(frame.phase(), "UNARMED");
});

test("a missing main answer or unknown visibility fails closed", () => {
  assert.equal(after(seen, press, { type: "blur" }, { type: "main", answer: null }).phase, "UNARMED");
  assert.equal(after(seen, press, { ...seen, value: "unknown" }, seen).phase, "UNARMED");
});

test("FileView lock and message per state, with OS refusal first", () => {
  for (const phase of ["UNARMED", "ARMED", "PENDING_BLUR", "os", "cover"] as const) {
    assert.deepEqual(editorLock({ phase, osReadOnly: true }), { readOnly: true, message: OS_READ_ONLY_MESSAGE });
    assert.deepEqual(editorLock({ phase, osReadOnly: false }), {
      readOnly: phase !== "ARMED",
      message: phase === "cover" ? "Something is covering this file." : "Click in the file to edit it.",
    });
  }
});
