// Which pane dividers one pointer grabs where they cross. A 2×2 is two columns of two panes: one
// upright divider (its split is a row) and one flat divider in each column (their splits are columns).
import assert from "node:assert/strict";
import test from "node:test";

import { endAtCrossing, junctionMembers, type DividerBox } from "../../src/widgets/workspace-grid/model/splitterJunction.ts";

const GAP = 6;
const upright = (x: number, top: number, bottom: number, group: number): DividerBox =>
  ({ left: x - GAP / 2, right: x + GAP / 2, top, bottom, direction: "row", group });
const flat = (y: number, left: number, right: number, group: number): DividerBox =>
  ({ left, right, top: y - GAP / 2, bottom: y + GAP / 2, direction: "column", group });

// Upright divider at x=500 over the whole height; a flat one in each column.
const cross = (leftY: number, rightY: number): DividerBox[] => [
  upright(500, 0, 800, 0),
  flat(leftY, 0, 497, 1),
  flat(rightY, 503, 1000, 2),
];

test("a divider grabbed away from any crossing moves alone", () => {
  assert.deepEqual(junctionMembers({ x: 500, y: 100 }, 0, cross(400, 400)), [0]);
  assert.deepEqual(junctionMembers({ x: 200, y: 400 }, 1, cross(400, 400)), [1]);
});

test("the middle of an aligned 2×2 grabs all three dividers, whichever one is under the pointer", () => {
  assert.deepEqual(junctionMembers({ x: 500, y: 401 }, 0, cross(400, 400)), [0, 1, 2]);
  assert.deepEqual(junctionMembers({ x: 495, y: 400 }, 1, cross(400, 400)), [1, 0, 2]);
  assert.deepEqual(junctionMembers({ x: 505, y: 400 }, 2, cross(400, 400)), [2, 0, 1]);
});

test("where only one flat divider meets the upright one, those two move and the far one stays", () => {
  const boxes = cross(400, 460);
  assert.deepEqual(junctionMembers({ x: 500, y: 400 }, 0, boxes), [0, 1]);
  assert.deepEqual(junctionMembers({ x: 494, y: 400 }, 1, boxes), [1, 0]);
  assert.deepEqual(junctionMembers({ x: 500, y: 460 }, 0, boxes), [0, 2]);
});

test("two flat dividers a few pixels apart still join, and keep their offset", () => {
  assert.deepEqual(junctionMembers({ x: 500, y: 402 }, 0, cross(400, 404)), [0, 1, 2]);
});

test("two dividers of one split never move together, however narrow the pane between them", () => {
  // Three columns whose middle one is 8 px wide: both upright dividers are within reach.
  const boxes = [upright(500, 0, 800, 0), upright(508, 0, 800, 0), flat(400, 0, 497, 1)];
  assert.deepEqual(junctionMembers({ x: 502, y: 400 }, 0, boxes), [0, 2]);
  assert.deepEqual(junctionMembers({ x: 495, y: 400 }, 2, boxes), [2, 0]);
});

test("of two flat dividers of one column within reach, only the nearer joins", () => {
  const boxes = [upright(500, 0, 800, 0), flat(400, 0, 497, 1), flat(412, 0, 497, 1)];
  assert.deepEqual(junctionMembers({ x: 500, y: 403 }, 0, boxes), [0, 1]);
  assert.deepEqual(junctionMembers({ x: 500, y: 410 }, 0, boxes), [0, 2]);
});

test("dividers that all run the same way never join: a phone stacks every split", () => {
  const boxes = [flat(300, 0, 400, 0), flat(302, 0, 400, 1), flat(600, 0, 400, 0)];
  assert.deepEqual(junctionMembers({ x: 200, y: 301 }, 0, boxes), [0]);
});

test("a divider in line with the grabbed one joins only across a crossing", () => {
  // The same two flat dividers with no upright one between them.
  const boxes = [flat(400, 0, 497, 1), flat(400, 503, 1000, 2)];
  assert.deepEqual(junctionMembers({ x: 496, y: 400 }, 0, boxes), [0]);
});

test("three equal columns crossed by one flat divider: only the two dividers at the pointer move", () => {
  // Columns end at x=333 and x=667; the first column is split at y=400.
  const boxes = [upright(333, 0, 800, 0), upright(667, 0, 800, 0), flat(400, 0, 330, 1)];
  assert.deepEqual(junctionMembers({ x: 333, y: 400 }, 0, boxes), [0, 2]);
  assert.deepEqual(junctionMembers({ x: 328, y: 400 }, 2, boxes), [2, 0]);
  assert.deepEqual(junctionMembers({ x: 667, y: 400 }, 1, boxes), [1]);
});

test("a flat divider ends at the crossing and the upright one runs through it", () => {
  const [bar, left, right] = cross(400, 400);
  const at = { x: 500, y: 400 };
  assert.equal(endAtCrossing(bar, at), null);
  assert.equal(endAtCrossing(left, at), "end");
  assert.equal(endAtCrossing(right, at), "start");
});
