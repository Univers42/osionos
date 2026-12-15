// Dragging near a scroller's top or bottom edge scrolls it, faster nearer the edge.

import assert from "node:assert/strict";
import test from "node:test";

import { autoScrollSpeed, createVerticalAutoScroller } from "../../src/shared/lib/dom/verticalAutoScroller.ts";

test("the speed is zero outside the zone and grows toward each edge", () => {
  const zone = { zonePx: 24, maxSpeed: 16 };
  assert.equal(autoScrollSpeed(100, 300, zone), 0);
  assert.equal(autoScrollSpeed(24, 300, zone), 0);
  assert.equal(autoScrollSpeed(276, 300, zone), 0);
  assert.ok(autoScrollSpeed(290, 300, zone) > autoScrollSpeed(280, 300, zone));
  assert.ok(autoScrollSpeed(280, 300, zone) > 0);
  assert.equal(autoScrollSpeed(300, 300, zone), 16);
  assert.ok(autoScrollSpeed(2, 300, zone) < autoScrollSpeed(12, 300, zone));
  assert.ok(autoScrollSpeed(12, 300, zone) < 0);
  assert.equal(autoScrollSpeed(-40, 300, zone), -16);
});

test("the default zone stays the block editor's 72 px at 28 px a frame", () => {
  assert.equal(autoScrollSpeed(100, 300), 0);
  assert.equal(autoScrollSpeed(300, 300), 28);
  assert.ok(autoScrollSpeed(240, 300) > 0);
});

test("a container scrolls each frame while the pointer stays in the zone, and stops on stop()", () => {
  const frames: Array<() => void> = [];
  globalThis.requestAnimationFrame = (run: FrameRequestCallback) => frames.push(() => run(0));
  globalThis.cancelAnimationFrame = () => void frames.splice(0);
  const scrolled: number[] = [];
  const box = { getBoundingClientRect: () => ({ top: 100 }), clientHeight: 200, scrollBy: (_x: number, y: number) => scrolled.push(y) };
  const scroller = createVerticalAutoScroller(box as unknown as HTMLElement, { zonePx: 24, maxSpeed: 16 });
  scroller.update(295);
  frames.shift()?.();
  frames.shift()?.();
  assert.equal(scrolled.length, 2);
  assert.ok(scrolled.every((y) => y > 0));
  scroller.stop();
  frames.shift()?.();
  assert.equal(scrolled.length, 2);
});
