// A right-click while a menu is open opens the menu of what is under the pointer, as VS Code does,
// instead of only closing the open one: the backdrop steps aside and the press goes to what it covers.
import assert from "node:assert/strict";
import test from "node:test";

import { reopenUnder } from "@/shared/ui/molecules/contextMenuPlace";

test("the press is sent again to what the backdrop covers, at the same spot", () => {
  const sent: { type: string; x: number; y: number }[] = [];
  const row = { dispatchEvent: (event: { type: string; clientX: number; clientY: number }) => { sent.push({ type: event.type, x: event.clientX, y: event.clientY }); return true; } };
  const backdrop = { style: { pointerEvents: "" } };
  const seen: string[] = [];
  const doc = { elementFromPoint: (x: number, y: number) => { seen.push(`${x},${y},${backdrop.style.pointerEvents}`); return row; } };
  const make = (type: string, init: { clientX: number; clientY: number }) => ({ type, ...init });
  assert.equal(reopenUnder({ doc, backdrop, at: { x: 30, y: 40 }, make }), true);
  assert.deepEqual(seen, ["30,40,none"]);
  assert.deepEqual(sent, [{ type: "contextmenu", x: 30, y: 40 }]);
});

test("nothing under the pointer: nothing is sent", () => {
  const doc = { elementFromPoint: () => null };
  assert.equal(reopenUnder({ doc, backdrop: { style: { pointerEvents: "" } }, at: { x: 1, y: 1 }, make: (type: string) => ({ type, clientX: 1, clientY: 1 }) }), false);
});
