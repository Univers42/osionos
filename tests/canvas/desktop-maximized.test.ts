import assert from "node:assert/strict";
import test from "node:test";

import { watchMaximized } from "../../src/widgets/top-bar/model/desktop.ts";

test("watchMaximized reads the state now, follows changes, and stops after unsubscribe", async () => {
  let relay: ((maximized: boolean) => void) | null = null;
  const g = globalThis as unknown as { osionosDesktop?: unknown };
  g.osionosDesktop = {
    minimize() {}, toggleMaximize() {}, close() {},
    isMaximized: async () => true,
    onMaximizedChange: (listener: (maximized: boolean) => void) => { relay = listener; return () => { relay = null; }; },
  };
  try {
    const seen: boolean[] = [];
    const stop = watchMaximized((maximized) => seen.push(maximized));
    await Promise.resolve();
    relay!(false);
    stop();
    assert.equal(relay, null);
    assert.deepEqual(seen, [true, false]);
  } finally {
    delete g.osionosDesktop;
  }
});

test("watchMaximized is a no-op outside the desktop shell", () => {
  const stop = watchMaximized(() => assert.fail("no state outside a shell"));
  stop();
});
