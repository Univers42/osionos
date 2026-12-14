/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-completion-keys.test.ts                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The launcher input's keys with gray text shown (ADR 0114 LS3) and what the live region says
// about it (LS5): Tab and → accept, Esc clears it first, and a Tab that accepts never reaches
// the list, whose Tab starts Quick AI.

import assert from "node:assert/strict";
import test from "node:test";

import { completionKeyAction, createCompletionAnnouncer, routeInputKey, type InputKeyRoute } from "../../src/widgets/top-bar/model/launcher/completionKeys.ts";
import { createKeyBuffer, type LauncherKey, type LauncherKeyHandler } from "../../src/widgets/top-bar/model/launcherKeyBuffer.ts";

function press(key: string, extra: Partial<LauncherKey> = {}): LauncherKey & { prevented: boolean } {
  const event = {
    key, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, prevented: false,
    preventDefault: () => { event.prevented = true; },
    currentTarget: { value: "pyt" },
    ...extra,
  };
  return event;
}

/** The list's own Tab, as LauncherResults wires it: Tab without Shift starts Quick AI. */
function listSpy() {
  const calls = { startQuickAi: 0, keys: [] as string[] };
  const handler: LauncherKeyHandler = (event) => {
    calls.keys.push(event.key);
    if (event.key === "Tab" && !event.shiftKey) calls.startQuickAi += 1;
  };
  return { calls, handler };
}

function route(gray: string, handler: LauncherKeyHandler | null, extra: Partial<InputKeyRoute> = {}) {
  const done = { accepted: 0, dismissed: 0 };
  const value: InputKeyRoute = {
    completion: { gray, accept: () => { done.accepted += 1; }, dismiss: () => { done.dismissed += 1; } },
    handler: { current: handler },
    buffer: createKeyBuffer(),
    holdsListKeys: true,
    ...extra,
  };
  return { value, done };
}

test("Tab and → accept only while gray text is shown; Shift+Tab, modifiers and other keys never do", () => {
  assert.equal(completionKeyAction(press("Tab"), "hon"), "accept");
  assert.equal(completionKeyAction(press("ArrowRight"), "hon"), "accept");
  assert.equal(completionKeyAction(press("Escape"), "hon"), "dismiss");
  assert.equal(completionKeyAction(press("Tab", { shiftKey: true }), "hon"), null);
  assert.equal(completionKeyAction(press("ArrowRight", { shiftKey: true }), "hon"), null);
  assert.equal(completionKeyAction(press("Tab", { metaKey: true }), "hon"), null);
  assert.equal(completionKeyAction(press("Enter"), "hon"), null);
  for (const key of ["Tab", "ArrowRight", "Escape"]) assert.equal(completionKeyAction(press(key), ""), null);
});

test("a Tab that accepts gray text never reaches the list's Quick AI, mounted or not", () => {
  const mounted = listSpy();
  const live = route("hon", mounted.handler);
  const tab = press("Tab");
  routeInputKey(tab, live.value);
  assert.equal(live.done.accepted, 1);
  assert.ok(tab.prevented, "the browser does not move focus either");
  assert.equal(mounted.calls.startQuickAi, 0);

  // The list chunk has not loaded: the accepting Tab is not held for a later replay.
  const early = listSpy();
  const waiting = route("hon", null);
  routeInputKey(press("Tab"), waiting.value);
  assert.equal(waiting.value.buffer.size(), 0);
  waiting.value.handler.current = early.handler;
  waiting.value.buffer.drain(waiting.value.handler, { current: { value: "python" } });
  assert.equal(early.calls.startQuickAi, 0);
  assert.equal(waiting.done.accepted, 1);
});

test("without gray text Tab, → and Esc keep their meaning: held while the list loads, then replayed", () => {
  const list = listSpy();
  const waiting = route("", null);
  routeInputKey(press("Tab"), waiting.value);
  routeInputKey(press("ArrowRight"), waiting.value);
  assert.equal(waiting.value.buffer.size(), 1, "Tab is a list key and is held; → is the caret's");
  waiting.value.handler.current = list.handler;
  waiting.value.buffer.drain(waiting.value.handler, { current: { value: "zz" } });
  assert.equal(list.calls.startQuickAi, 1);
  assert.equal(waiting.done.accepted, 0);

  let escaped = 0;
  const closing = route("", list.handler, { escape: () => { escaped += 1; } });
  routeInputKey(press("Escape"), closing.value);
  assert.equal(escaped, 1);
});

test("Esc clears the gray text first and the second Esc keeps its meaning", () => {
  let escaped = 0;
  const shown = route("hon", null, { escape: () => { escaped += 1; } });
  const first = press("Escape");
  routeInputKey(first, shown.value);
  assert.equal(shown.done.dismissed, 1);
  assert.ok(first.prevented, "the dialog's Esc reads defaultPrevented and stays open");
  assert.equal(escaped, 0);

  const cleared = route("", null, { escape: () => { escaped += 1; } });
  const second = press("Escape");
  routeInputKey(second, cleared.value);
  assert.equal(escaped, 1);
  assert.equal(second.prevented, false);
});

test("Enter goes to the list untouched by gray text that was not accepted", () => {
  const list = listSpy();
  const shown = route("hon", list.handler);
  routeInputKey(press("Enter"), shown.value);
  assert.deepEqual(list.calls.keys, ["Enter"]);
  assert.equal(shown.done.accepted, 0);
});

test("the live region says each distinct completion once, and nothing for no completion", () => {
  const announcer = createCompletionAnnouncer();
  assert.equal(announcer.say("Python notes"), "Python notes, Tab to accept");
  assert.equal(announcer.say("Python notes"), "");
  assert.equal(announcer.say(""), "");
  assert.equal(announcer.say("Pyramid plan"), "Pyramid plan, Tab to accept");
  announcer.reset();
  assert.equal(announcer.say("Python notes"), "Python notes, Tab to accept");
});
