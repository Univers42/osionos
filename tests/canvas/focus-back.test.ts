/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   focus-back.test.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026-12-15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026-12-15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// A file frame that gets focus back gives it to its editor (measured on packaged 0.6.80, Linux
// 2026-12-15): the page's iframe.focus() leaves the frame's active element at BODY, so the next
// keys go nowhere. Only a shown editor with nothing focused takes it back, one frame late, and
// a press that already placed the caret keeps it. Focus the page took before the deferred frame
// runs is never pulled back (measured on packaged 0.6.81).
import assert from "node:assert/strict";
import test from "node:test";

import { shouldFocusBack, watchFocusBack, type FocusBackState } from "@/editor-client/useFocusBack";

const BODY = {} as Element;
const OTHER = {} as Element;

test("shouldFocusBack: body or nothing active in a shown editor takes focus back", () => {
  assert.equal(shouldFocusBack({ active: BODY, body: BODY, focused: true, shown: true }), true);
  assert.equal(shouldFocusBack({ active: null, body: BODY, focused: true, shown: true }), true);
  assert.equal(shouldFocusBack({ active: OTHER, body: BODY, focused: true, shown: true }), false);
  assert.equal(shouldFocusBack({ active: BODY, body: BODY, focused: true, shown: false }), false);
  assert.equal(shouldFocusBack({ active: null, body: BODY, focused: true, shown: false }), false);
});

test("shouldFocusBack: a frame that no longer holds focus never takes it back", () => {
  assert.equal(shouldFocusBack({ active: BODY, body: BODY, focused: false, shown: true }), false);
  assert.equal(shouldFocusBack({ active: null, body: BODY, focused: false, shown: true }), false);
});

function fakeFocusBack(initial: FocusBackState) {
  const listeners = new Map<string, () => void>();
  const frames = new Map<number, () => void>();
  let nextId = 1;
  let focused = 0;
  let state = initial;
  const stop = watchFocusBack({
    view: {
      addEventListener: (type, run) => { listeners.set(type, run); },
      removeEventListener: (type) => { listeners.delete(type); },
    },
    frame: (run) => { const id = nextId++; frames.set(id, run); return id; },
    cancel: (id) => { frames.delete(id); },
    state: () => state,
    focus: () => { focused += 1; },
  });
  return {
    stop,
    listeners,
    fireFocus: () => listeners.get("focus")?.(),
    fireBlur: () => listeners.get("blur")?.(),
    flush: () => { const runs = [...frames.values()]; frames.clear(); for (const run of runs) run(); },
    setState: (next: FocusBackState) => { state = next; },
    focused: () => focused,
    pending: () => frames.size,
  };
}

test("a frame that regains focus with nothing focused focuses its editor one frame late", () => {
  const h = fakeFocusBack({ active: BODY, body: BODY, focused: true, shown: true });
  h.fireFocus();
  assert.equal(h.focused(), 0, "the focus waits for the page's focus sequence to settle");
  assert.equal(h.pending(), 1);
  h.flush();
  assert.equal(h.focused(), 1);
  assert.equal(h.pending(), 0);
});

test("a caret a press already placed is not taken away, even if it lands after the focus event", () => {
  const h = fakeFocusBack({ active: OTHER, body: BODY, focused: true, shown: true });
  h.fireFocus();
  h.flush();
  assert.equal(h.focused(), 0);

  const late = fakeFocusBack({ active: null, body: BODY, focused: true, shown: true });
  late.fireFocus();
  late.setState({ active: OTHER, body: BODY, focused: true, shown: true });
  late.flush();
  assert.equal(late.focused(), 0, "the decision reads the state when the frame runs, not at the event");
});

test("a hidden editor never takes focus, even one shown when the focus event fired", () => {
  const hidden = fakeFocusBack({ active: BODY, body: BODY, focused: true, shown: false });
  hidden.fireFocus();
  hidden.flush();
  assert.equal(hidden.focused(), 0);

  const hidAfter = fakeFocusBack({ active: BODY, body: BODY, focused: true, shown: true });
  hidAfter.fireFocus();
  hidAfter.setState({ active: BODY, body: BODY, focused: true, shown: false });
  hidAfter.flush();
  assert.equal(hidAfter.focused(), 0);
});

test("two focus events before the frame keep only the latest ask", () => {
  const h = fakeFocusBack({ active: null, body: BODY, focused: true, shown: true });
  h.fireFocus();
  h.fireFocus();
  assert.equal(h.pending(), 1);
  h.flush();
  assert.equal(h.focused(), 1);
});

test("a blur before the frame runs cancels the give-back, so the page keeps its focus", () => {
  const h = fakeFocusBack({ active: BODY, body: BODY, focused: true, shown: true });
  h.fireFocus();
  assert.equal(h.pending(), 1);
  h.fireBlur();
  assert.equal(h.pending(), 0);
  h.flush();
  assert.equal(h.focused(), 0, "the focus dep is never called once the frame lost focus");
});

test("a frame that lost focus by the time the callback runs does not pull it back", () => {
  const h = fakeFocusBack({ active: BODY, body: BODY, focused: true, shown: true });
  h.fireFocus();
  h.setState({ active: BODY, body: BODY, focused: false, shown: true });
  h.flush();
  assert.equal(h.focused(), 0);
});

test("stop removes the focus and blur listeners and cancels the pending frame", () => {
  const h = fakeFocusBack({ active: BODY, body: BODY, focused: true, shown: true });
  h.fireFocus();
  assert.equal(h.pending(), 1);
  h.stop();
  assert.equal(h.listeners.size, 0);
  assert.equal(h.pending(), 0);
  h.flush();
  h.fireFocus();
  h.fireBlur();
  assert.equal(h.focused(), 0);
});
