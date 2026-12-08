// The cut of a menu's scroll region must land on a row edge, never inside a row.

import assert from "node:assert/strict";
import test from "node:test";

import { revealInline, snappedHeight, syncInlineScrollCue, syncScrollCue } from "../../src/shared/lib/dom/wholeRowScroll.ts";

const ROWS = [28, 56, 84, 112, 140, 168];

test("the region ends at the last row that fits whole", () => {
  assert.equal(snappedHeight(ROWS, 100), 84);
  assert.equal(snappedHeight(ROWS, 112), 112);
  assert.equal(snappedHeight(ROWS, 400), 168);
});

test("a first row taller than the limit keeps the limit, as there is no boundary to use", () => {
  assert.equal(snappedHeight([200, 228], 150), 150);
});

test("a region with no rows keeps the limit", () => {
  assert.equal(snappedHeight([], 150), 150);
});

const cue = (scrollTop: number, scrollHeight: number, clientHeight: number) => {
  const attributes = new Set<string>();
  const region = {
    scrollTop,
    scrollHeight,
    clientHeight,
    toggleAttribute: (name: string, on: boolean) => void (on ? attributes.add(name) : attributes.delete(name)),
  };
  syncScrollCue(region as unknown as HTMLElement);
  return [...attributes].sort();
};

test("the cue fades the bottom while rows remain below, and the top once scrolled", () => {
  assert.deepEqual(cue(0, 500, 300), ["data-fade-bottom"]);
  assert.deepEqual(cue(100, 500, 300), ["data-fade-bottom", "data-fade-top"]);
  assert.deepEqual(cue(200, 500, 300), ["data-fade-top"]);
});

test("a region that fits shows no cue, and a sub-pixel remainder counts as the end", () => {
  assert.deepEqual(cue(0, 300, 300), []);
  assert.deepEqual(cue(199.5, 500, 300), ["data-fade-top"]);
});

const inlineCue = (scrollLeft: number, scrollWidth: number, clientWidth: number) => {
  const attributes = new Set<string>();
  const region = {
    scrollLeft,
    scrollWidth,
    clientWidth,
    toggleAttribute: (name: string, on: boolean) => void (on ? attributes.add(name) : attributes.delete(name)),
  };
  syncInlineScrollCue(region as unknown as HTMLElement);
  return [...attributes].sort();
};

test("the inline cue fades the end while tabs remain past it, and the start once scrolled", () => {
  assert.deepEqual(inlineCue(0, 900, 600), ["data-fade-end"]);
  assert.deepEqual(inlineCue(100, 900, 600), ["data-fade-end", "data-fade-start"]);
  assert.deepEqual(inlineCue(299.5, 900, 600), ["data-fade-start"]);
  assert.deepEqual(inlineCue(0, 600, 600), []);
});

// scrollIntoView also moved Chrome's sequential-focus start onto the active tab, so the
// first Tab after a reload skipped the skip link (rgaaStructure.spec.mjs:22).
const reveal = (start: number, end: number) => {
  const region = { scrollLeft: 50, getBoundingClientRect: () => ({ left: 100, right: 300 }) };
  revealInline(region as unknown as HTMLElement, { getBoundingClientRect: () => ({ left: start, right: end }) } as unknown as HTMLElement);
  return region.scrollLeft;
};

test("revealInline scrolls only the strip, by the clipped amount on either side", () => {
  assert.equal(reveal(150, 250), 50);
  assert.equal(reveal(80, 180), 30);
  assert.equal(reveal(250, 340), 90);
});

// A strip beside the page actions has a fractional right edge: the last tab sat 0.16px past
// it, and adding 0.16 to a whole-pixel scrollLeft scrolled nothing (panelLayout.spec.mjs:97).
test("revealInline rounds a fractional clip outward so the tab ends fully in view", () => {
  assert.equal(reveal(250, 300.16), 51);
  assert.equal(reveal(99.6, 150), 49);
});
