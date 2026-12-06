/* ************************************************************************** */
/*  side-menu-position.test.ts — a menu opening beside its trigger            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import test from "node:test";

import { clampTriggerSideMenuPosition } from "../../packages/osionos-ui/src/hooks/viewportPosition.ts";

const VIEWPORT = { innerWidth: 1200, innerHeight: 800 };
Object.assign(globalThis, VIEWPORT);

const trigger = (top: number) => ({ top, bottom: top + 40, left: 4, right: 44 });
const menu = { width: 220, height: 300 };

test("the menu opens to the trigger's right, top edges aligned, growing from the top-left", () => {
  assert.deepEqual(clampTriggerSideMenuPosition(trigger(100), menu), { top: 100, left: 50, origin: "left top", maxHeight: 688 });
});

test("near the bottom it aligns bottom edges and grows from the bottom-left", () => {
  assert.deepEqual(clampTriggerSideMenuPosition(trigger(700), menu), { top: 440, left: 50, origin: "left bottom", maxHeight: 728 });
});

test("a menu taller than the room above the trigger's bottom stays inside the margin", () => {
  const tall = { width: 220, height: 790 };
  assert.equal(clampTriggerSideMenuPosition(trigger(700), tall).top, 12);
});

test("a menu wider than the room on the right is clamped inside the viewport", () => {
  const wide = { width: 1190, height: 100 };
  assert.equal(clampTriggerSideMenuPosition(trigger(100), wide).left, 12);
});
