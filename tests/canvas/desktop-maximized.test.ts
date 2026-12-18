import assert from "node:assert/strict";
import test from "node:test";

import { hasNativeWindowButtons, placeNativeWindowButtons, watchFullScreen, watchMaximized } from "../../src/widgets/top-bar/model/desktop.ts";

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

test("the system's own window buttons are reported only by a shell that says so, with its full-screen state", async () => {
  const g = globalThis as unknown as { osionosDesktop?: unknown };
  assert.equal(hasNativeWindowButtons(), false);
  let relay: ((fullScreen: boolean) => void) | null = null;
  g.osionosDesktop = {
    minimize() {}, toggleMaximize() {}, close() {},
    nativeWindowButtons: true,
    isFullScreen: async () => false,
    onFullScreenChange: (listener: (fullScreen: boolean) => void) => { relay = listener; return () => { relay = null; }; },
  };
  try {
    assert.equal(hasNativeWindowButtons(), true);
    const seen: boolean[] = [];
    const stop = watchFullScreen((fullScreen) => seen.push(fullScreen));
    await Promise.resolve();
    relay!(true);
    stop();
    assert.equal(relay, null);
    assert.deepEqual(seen, [false, true]);
  } finally {
    delete g.osionosDesktop;
  }
});

test("the system's buttons are centered in the bar at the page zoom, and their corner widens as the page shrinks", () => {
  const g = globalThis as unknown as { osionosDesktop?: unknown };
  assert.equal(placeNativeWindowButtons(40), 72);
  const sent: number[] = [];
  let zoom = 1;
  g.osionosDesktop = {
    minimize() {}, toggleMaximize() {}, close() {},
    nativeWindowButtons: true,
    zoomFactor: () => zoom,
    placeWindowButtons: (barHeight: number) => sent.push(barHeight),
  };
  try {
    assert.equal(placeNativeWindowButtons(40), 72);
    zoom = 1.5;
    assert.equal(placeNativeWindowButtons(48), 46);
    zoom = 0.5;
    assert.equal(placeNativeWindowButtons(36), 152);
    assert.deepEqual(sent, [40, 72, 18]);
  } finally {
    delete g.osionosDesktop;
  }
});
