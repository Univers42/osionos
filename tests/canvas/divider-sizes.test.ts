// The sizes a pane divider drag gives its split, and what the layout refuses to keep.
import assert from "node:assert/strict";
import test from "node:test";

import { MIN_PANE_PERCENT, movedSizes } from "../../src/widgets/workspace-grid/model/dividerSizes.ts";
import { setSizes } from "../../src/widgets/workspace-grid/model/layoutMutations.ts";
import { findSplit, type LayoutNode, type PaneNode } from "../../src/widgets/workspace-grid/model/layoutTree.ts";

const pane = (id: string): PaneNode => ({ type: "pane", id, tabs: [], activeTabId: null });
const tree: LayoutNode = {
  type: "split", id: "outer", direction: "row", sizes: [50, 50],
  children: [{ type: "split", id: "inner", direction: "column", sizes: [30, 30, 40], children: [pane("a"), pane("b"), pane("c")] }, pane("d")],
};

test("a divider moves size from the pane after it to the pane before it, and touches no other", () => {
  assert.deepEqual(movedSizes([30, 30, 40], 1, 5), [30, 35, 35]);
  assert.deepEqual(movedSizes([30, 30, 40], 0, -10), [20, 40, 40]);
});

test("a divider stops where a neighbour would fall under the minimum", () => {
  assert.equal(movedSizes([50, 50], 0, 50 - MIN_PANE_PERCENT + 1), null);
  assert.equal(movedSizes([50, 50], 0, -(50 - MIN_PANE_PERCENT + 1)), null);
  assert.deepEqual(movedSizes([50, 50], 0, 50 - MIN_PANE_PERCENT), [100 - MIN_PANE_PERCENT, MIN_PANE_PERCENT]);
  assert.equal(movedSizes([50, 50], 0, Number.NaN), null);
});

test("a split is found by its id at any depth", () => {
  assert.equal(findSplit(tree, "inner")?.sizes.length, 3);
  assert.equal(findSplit(tree, "outer")?.direction, "row");
  assert.equal(findSplit(tree, "gone"), null);
});

test("sizes that do not count one per child are refused, so a pane closed mid-drag cannot save a broken split", () => {
  const kept = setSizes(tree, "inner", [60, 40]);
  assert.deepEqual(findSplit(kept, "inner")?.sizes, [30, 30, 40]);
  const set = setSizes(tree, "inner", [20, 30, 50]);
  assert.deepEqual(findSplit(set, "inner")?.sizes, [20, 30, 50]);
  assert.deepEqual(findSplit(set, "outer")?.sizes, [50, 50]);
});
