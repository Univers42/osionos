// The arm gate's v2 visibility, told to whoever asks (groot MW72): a target frame takes a drop from
// another frame only while drawn unobscured, armed or not.
import assert from "node:assert/strict";
import test from "node:test";

import { watchArm, type VisibilityEntry } from "../../src/editor-client/armGate.ts";

const shown = (isVisible: boolean): VisibilityEntry => ({ isVisible, isIntersecting: true, intersectionRect: { width: 800, height: 600 } });

test("each change of visibility is told once, whatever the arm does", () => {
  const listeners = new Map<string, (event: Event) => void>();
  const add = (type: string, run: (event: Event) => void) => { listeners.set(type, run); };
  const host = { visibilityState: "visible", addEventListener: add, removeEventListener: () => undefined };
  let report: (entry: VisibilityEntry) => void = () => undefined;
  const seen: boolean[] = [];
  watchArm({
    target: {} as Element, view: host as never, page: host as never,
    observe: (_target, onEntry) => { report = onEntry; return () => undefined; },
    onChange: () => undefined,
    onVisible: (visible) => seen.push(visible),
  });
  report(shown(true));
  report(shown(true));
  listeners.get("pointerdown")?.({ isTrusted: true } as Event);
  listeners.get("blur")?.({ isTrusted: true } as Event);
  report(shown(false));
  assert.deepEqual(seen, [true, false]);
});
