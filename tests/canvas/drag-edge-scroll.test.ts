// A drag held near the edge of the tree's scroller scrolls it so a hidden row can be reached.

import assert from "node:assert/strict";
import test from "node:test";

import { createDragEdgeScroll } from "../../src/shared/lib/dom/dragEdgeScroll.ts";

interface FakeNode {
  parentElement: FakeNode | null;
  overflowY: string;
  scrollHeight: number;
  clientHeight: number;
  scrollTop: number;
  contains: (other: unknown) => boolean;
  getBoundingClientRect: () => { top: number };
  scrollBy: (x: number, y: number) => void;
}

const node = (parentElement: FakeNode | null, overflowY = "visible", scrollHeight = 0): FakeNode => {
  const self: FakeNode = {
    parentElement,
    overflowY,
    scrollHeight,
    clientHeight: 100,
    scrollTop: 0,
    contains: (other) => {
      for (let at = other as FakeNode | null; at; at = at.parentElement) if (at === self) return true;
      return false;
    },
    getBoundingClientRect: () => ({ top: 0 }),
    scrollBy: (_x, y) => void (self.scrollTop += y),
  };
  return self;
};

const frames: Array<() => void> = [];
const runFrames = (count: number) => {
  for (let index = 0; index < count; index += 1) frames.shift()?.();
};

const setup = () => {
  frames.splice(0);
  globalThis.requestAnimationFrame = (run: FrameRequestCallback) => frames.push(() => run(0));
  globalThis.cancelAnimationFrame = () => void frames.splice(0);
  globalThis.getComputedStyle = ((el: FakeNode) => ({ overflowY: el.overflowY })) as unknown as typeof getComputedStyle;
  const root = node(null);
  const tree = node(root, "auto", 600);
  const row = node(tree);
  const outside = node(null);
  const handlers = createDragEdgeScroll();
  const over = (clientY: number, target: FakeNode = row) =>
    handlers.onDragOverCapture({ target, clientY, currentTarget: root } as unknown as DragEvent);
  return { root, tree, row, outside, handlers, over };
};

test("a drag held within 24 px of the bottom scrolls the tree, faster nearer the edge", () => {
  const near = setup();
  near.over(80);
  runFrames(1);
  const slow = near.tree.scrollTop;
  const edge = setup();
  edge.over(99);
  runFrames(1);
  assert.ok(slow > 0);
  assert.ok(edge.tree.scrollTop > slow);
  assert.ok(edge.tree.scrollTop <= 16);
});

test("a drag near the top scrolls the tree back up", () => {
  const { tree, over } = setup();
  tree.scrollTop = 200;
  over(2);
  runFrames(1);
  assert.ok(tree.scrollTop < 200);
});

test("a drag away from the edges leaves the tree where it is", () => {
  const { tree, over } = setup();
  over(50);
  runFrames(3);
  assert.equal(tree.scrollTop, 0);
});

test("a tree that has nothing to scroll is left alone", () => {
  const { tree, over } = setup();
  tree.scrollHeight = 100;
  over(99);
  runFrames(2);
  assert.equal(tree.scrollTop, 0);
});

for (const end of ["onDropCapture", "onDragEndCapture"] as const) {
  test(`${end} stops the scrolling`, () => {
    const { tree, handlers, over } = setup();
    over(99);
    runFrames(1);
    const at = tree.scrollTop;
    handlers[end]();
    runFrames(3);
    assert.equal(tree.scrollTop, at);
  });
}

test("leaving the tree stops the scrolling, moving between its rows does not", () => {
  const { tree, row, root, outside, handlers, over } = setup();
  over(99);
  handlers.onDragLeave({ currentTarget: root, relatedTarget: row } as unknown as DragEvent);
  runFrames(1);
  const at = tree.scrollTop;
  assert.ok(at > 0);
  handlers.onDragLeave({ currentTarget: root, relatedTarget: outside } as unknown as DragEvent);
  runFrames(3);
  assert.equal(tree.scrollTop, at);
});

test("a later drag scrolls again after a drop", () => {
  const { tree, handlers, over } = setup();
  over(99);
  handlers.onDropCapture();
  over(99);
  runFrames(1);
  assert.ok(tree.scrollTop > 0);
});
