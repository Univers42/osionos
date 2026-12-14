// The desktop file frame's arm gate (groot ADR 0099, LF31): typing and saving count only after a
// real pointer press inside the frame while the browser reports the frame drawn unobscured, and
// stop counting on blur, on a hidden page and when the frame is covered. No v2 visibility, no arming.
import assert from "node:assert/strict";
import test from "node:test";

import { UNARMED, nextArm, visibilityOf, watchArm, type ArmEvent, type VisibilityEntry } from "../../src/editor-client/armGate.ts";

const seen = { type: "visibility", visible: true } as const;
const press = { type: "pointerdown", trusted: true } as const;
const after = (...events: ArmEvent[]) => events.reduce(nextArm, UNARMED);
const entry = (isVisible: boolean | undefined, width = 800, height = 600, isIntersecting = true): VisibilityEntry =>
  ({ isVisible, isIntersecting, intersectionRect: { width, height } });

test("a press arms only a frame the browser has reported visible", () => {
  assert.equal(after(press).armed, false);
  assert.equal(after(seen, press).armed, true);
  assert.equal(after(seen, { type: "pointerdown", trusted: false }).armed, false);
});

test("blur and a hidden page disarm, and the next press arms again while still visible", () => {
  assert.equal(after(seen, press, { type: "blur" }).armed, false);
  assert.equal(after(seen, press, { type: "hidden" }).armed, false);
  assert.equal(after(seen, press, { type: "blur" }, press).armed, true);
});

test("a covered frame disarms and cannot be armed until it is seen again", () => {
  const covered = { type: "visibility", visible: false } as const;
  assert.equal(after(seen, press, covered).armed, false);
  assert.equal(after(seen, press, covered, press).armed, false);
  assert.equal(after(seen, press, covered, seen, press).armed, true);
});

test("a browser with no v2 visibility never arms", () => {
  const unknown = { type: "visibility", visible: null } as const;
  assert.equal(after(unknown, press).armed, false);
  assert.equal(after(seen, press, unknown).armed, false);
});

test("visible means v2 says unobscured, intersecting, and more than a sliver", () => {
  assert.equal(visibilityOf(entry(true)), true);
  assert.equal(visibilityOf(entry(false)), false);
  assert.equal(visibilityOf(entry(undefined)), null);
  assert.equal(visibilityOf(entry(true, 1, 1)), false);
  assert.equal(visibilityOf(entry(true, 800, 40)), false);
  assert.equal(visibilityOf(entry(true, 800, 600, false)), false);
});

function fakeFrame(visibilityState = "visible") {
  const listeners = new Map<string, (event: Event) => void>();
  const target = {} as Element;
  const changes: boolean[] = [];
  const seen: string[] = [];
  let report: (value: VisibilityEntry) => void = () => {};
  let observing = false;
  const page = { visibilityState, addEventListener: (type: string, run: (event: Event) => void) => { listeners.set(type, run); }, removeEventListener: (type: string) => { listeners.delete(type); } };
  const view = { addEventListener: (type: string, run: (event: Event) => void) => { listeners.set(type, run); }, removeEventListener: (type: string) => { listeners.delete(type); } };
  const stop = watchArm({
    target, view: view as never, page: page as never,
    observe: (_target, onEntry) => { report = onEntry; observing = true; return () => { observing = false; }; },
    onChange: (armed) => changes.push(armed),
    onVisible: (visible) => seen.push(visible ? "visible" : "covered"),
    onHidden: () => seen.push("hidden"),
  });
  const fire = (type: string, isTrusted = true) => listeners.get(type)?.({ isTrusted } as Event);
  return { changes, seen, page, fire, report: (value: VisibilityEntry) => report(value), stop, listeners, isObserving: () => observing };
}

test("the watcher reports each change once and follows the frame's own events", () => {
  const frame = fakeFrame();
  frame.fire("pointerdown");
  assert.deepEqual(frame.changes, []);
  frame.report(entry(true));
  frame.fire("pointerdown", false);
  frame.fire("pointerdown");
  frame.fire("pointerdown");
  assert.deepEqual(frame.changes, [true]);
  frame.fire("blur");
  frame.fire("pointerdown");
  frame.report(entry(true, 1, 1));
  assert.deepEqual(frame.changes, [true, false, true, false]);
});

test("a page that turns hidden disarms; one that stays visible does not", () => {
  const frame = fakeFrame();
  frame.report(entry(true));
  frame.fire("pointerdown");
  frame.fire("visibilitychange");
  assert.deepEqual(frame.changes, [true]);
  frame.page.visibilityState = "hidden";
  frame.fire("visibilitychange");
  assert.deepEqual(frame.changes, [true, false]);
});

test("the watcher tells visibility apart from a blur, and a hidden page apart from both (MW86)", () => {
  const frame = fakeFrame();
  frame.report(entry(true));
  frame.fire("pointerdown");
  frame.fire("blur");
  frame.report(entry(true, 1, 1));
  frame.report(entry(true));
  frame.page.visibilityState = "hidden";
  frame.fire("visibilitychange");
  assert.deepEqual(frame.seen, ["visible", "covered", "visible", "hidden"]);
});

test("stopping removes every listener and the observer", () => {
  const frame = fakeFrame();
  frame.stop();
  assert.equal(frame.listeners.size, 0);
  assert.equal(frame.isObserving(), false);
});
