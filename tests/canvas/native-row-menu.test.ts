// The desktop tree asks main to draw its row menu (ctxmenu fix 2026-12-15): the wire names ids and a
// held key only, and only a menu a pointer opened goes native, since main's menu opens at the cursor.
import assert from "node:assert/strict";
import test from "node:test";

import { HELD, desktopMenuItems } from "@/editor-client/desktopMenu";
import { menuWire, popNative, replayLoneRightRelease, watchPointerMenus } from "@/editor-client/nativeRowMenu";

test("the wire carries ids, disabled flags and the held key, never a label or a reason", () => {
  const items = desktopMenuItems({ row: true, file: true, held: HELD.readOnly, edits: false, root: { kind: "local", readOnly: false }, os: "linux" });
  const wire = menuWire(items, HELD.readOnly);
  assert.equal(wire.held, "readOnly");
  assert.deepEqual(Object.keys(wire.items[0] ?? {}).sort(), ["disabled", "id"]);
  assert.equal(wire.items.find((item) => item.id === "rename")?.disabled, true);
  assert.equal(menuWire(items, null).held, null);
  assert.equal(menuWire(items, "a sentence main does not know").held, null);
});

type Listener = (event: { isTrusted: boolean; button: number; ctrlKey: boolean; clientX: number; clientY: number }) => void;
const fakeTarget = () => {
  let listener: Listener | null = null;
  return { addEventListener: (_: string, fn: Listener) => { listener = fn; }, down: (event: Parameters<Listener>[0]) => listener?.(event) };
};

test("a menu at the last trusted right press goes native; a keyboard one, an old press or another spot does not", () => {
  let clock = 1000;
  const target = fakeTarget();
  const pointer = watchPointerMenus(target, () => clock);
  assert.equal(pointer.openedByPointer({ x: 10, y: 20 }), false);
  target.down({ isTrusted: true, button: 2, ctrlKey: false, clientX: 10, clientY: 20 });
  assert.equal(pointer.openedByPointer({ x: 12, y: 18 }), true);
  assert.equal(pointer.openedByPointer({ x: 40, y: 20 }), false);
  clock += 5000;
  assert.equal(pointer.openedByPointer({ x: 10, y: 20 }), false);
  target.down({ isTrusted: false, button: 2, ctrlKey: false, clientX: 50, clientY: 50 });
  assert.equal(pointer.openedByPointer({ x: 50, y: 50 }), false);
  target.down({ isTrusted: true, button: 0, ctrlKey: false, clientX: 60, clientY: 60 });
  assert.equal(pointer.openedByPointer({ x: 60, y: 60 }), false);
  target.down({ isTrusted: true, button: 0, ctrlKey: true, clientX: 70, clientY: 70 });
  assert.equal(pointer.openedByPointer({ x: 70, y: 70 }), true);
});

test("a press noted another way (a replayed release) counts as the pointer's", () => {
  const pointer = watchPointerMenus(fakeTarget(), () => 1000);
  pointer.pressedAt({ clientX: 30, clientY: 40 });
  assert.equal(pointer.openedByPointer({ x: 30, y: 40 }), true);
});

type Button = { isTrusted: boolean; button: number; clientX: number; clientY: number };
const mouseTarget = () => {
  const listeners = new Map<string, (event: Button) => void>();
  const fire = (type: string, button: number, x = 5, y = 6, isTrusted = true) => listeners.get(type)?.({ isTrusted, button, clientX: x, clientY: y });
  return { addEventListener: (type: string, fn: (event: Button) => void) => { listeners.set(type, fn); }, fire };
};

test("asap #241: a right release with no right press opens a menu there; a whole click, a left one or an untrusted one does not", () => {
  const opened: [number, number][] = [];
  const target = mouseTarget();
  replayLoneRightRelease(target, (at) => opened.push([at.clientX, at.clientY]));
  target.fire("mousedown", 2);
  target.fire("mouseup", 2);
  target.fire("mouseup", 0);
  target.fire("mouseup", 2, 7, 8, false);
  assert.deepEqual(opened, []);
  target.fire("mouseup", 2, 200, 272);
  assert.deepEqual(opened, [[200, 272]]);
  target.fire("mouseup", 2, 9, 9);
  assert.deepEqual(opened, [[200, 272], [9, 9]], "each lone release, as GTK sends one per closing press");
  target.fire("mousedown", 0);
  target.fire("mouseup", 2, 1, 1);
  assert.equal(opened.length, 3, "a left press says nothing about the right button");
});

const WIRE = { items: [{ id: "rename" as const, disabled: false }, { id: "delete" as const, disabled: true }], held: null };

test("main's menu: the chosen id runs, a closed menu runs nothing, and an id the wire did not offer runs nothing", async () => {
  const ran: string[] = [];
  const run = (id: string) => ran.push(id);
  assert.equal(await popNative(async () => ({ ok: true, chosen: "rename" }), WIRE, run), true);
  assert.equal(await popNative(async () => ({ ok: true, chosen: null }), WIRE, run), true);
  assert.equal(await popNative(async () => ({ ok: true, chosen: "delete" }), WIRE, run), true);
  assert.equal(await popNative(async () => ({ ok: true, chosen: "copyPath" }), WIRE, run), true);
  assert.deepEqual(ran, ["rename"]);
});

test("no main menu (an older main, an unfocused window, a refusal): the frame draws its own", async () => {
  const run = () => assert.fail("nothing runs");
  assert.equal(await popNative(async () => { throw new Error("Unsupported"); }, WIRE, run), false);
  assert.equal(await popNative(async () => ({ ok: true }), WIRE, run), false);
  assert.equal(await popNative(async () => null, WIRE, run), false);
});
