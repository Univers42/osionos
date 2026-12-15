// groot ADR 0097 TP12 (TO6 kept): ASAP Local's terminal is a view the desktop lays over the dock.
// The page may only say where the panel is and ask for focus. The rect comes from the dock's
// placeholder alone; focus is asked for from two clicks the owner made, the Terminal menu's
// "New Terminal" and the dock's Terminal tab. A third caller (a message, a URL, palette text, an
// .omd page, AI output) would let content move or focus a shell.
// Caveat: a caller that reaches the bridge under another name (an alias of requestTerminalFocus,
// or osionosDesktop["showTerminal"]) is not seen here; review has to catch that.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

import { slotOwnsHit, slotPlacement, watchNativeViewSlot } from "../../src/shared/lib/dom/nativeViewSlot.ts";
import { placeTerminalView, requestTerminalFocus, sendTerminalTheme } from "../../src/widgets/workbench/model/terminalView.ts";
import type { CodeTheme } from "../../src/features/ide/model/codeTheme.ts";

const SRC = join(import.meta.dirname, "../../src");
const sources = (readdirSync(SRC, { recursive: true }) as string[])
  .filter((file) => /\.tsx?$/.test(file) && !file.includes("notion-database-sys/node_modules"))
  .map((file) => file.replaceAll("\\", "/"));
const linesWith = (pattern: RegExp): string[] => sources.flatMap((file) =>
  readFileSync(join(SRC, file), "utf8").split(/\r?\n/).filter((line) => pattern.test(line)).map((line) => `${file}: ${line.trim()}`));

test("TP12: focus is asked for from exactly two clicks, the menu entry and the dock's Terminal tab", () => {
  const calls = linesWith(/requestTerminalFocus\(/).filter((line) => !line.includes("export function requestTerminalFocus"));
  assert.equal(calls.length, 2, calls.join("\n"));
  const menu = calls.find((line) => line.startsWith("widgets/top-bar/model/menus/terminalMenu.ts"));
  const dock = calls.find((line) => line.startsWith("widgets/workbench/ui/WorkbenchDock.tsx"));
  assert.match(menu ?? "", /id: "term\.new".*run: \(\) => \{ requestTerminalFocus\(\); openWorkbenchTerminal\("new"\); \}/);
  assert.match(dock ?? "", /onClick=\{\(\) => \{ setTab\(id\); if \(id === "terminal"\) requestTerminalFocus\(\); \}\}/);
});

test("TP12: only the dock's placeholder reports where the terminal goes", () => {
  const calls = linesWith(/placeTerminalView\(/).filter((line) => !line.includes("export function placeTerminalView"));
  assert.ok(calls.length > 0);
  for (const line of calls) assert.ok(line.startsWith("widgets/workbench/ui/TerminalViewSlot.tsx"), line);
});

test("TP12: only terminalView.ts touches the bridge's placeTerminal and showTerminal", () => {
  const touches = linesWith(/\.(placeTerminal|showTerminal)\b/);
  assert.ok(touches.length >= 2);
  for (const line of touches) assert.ok(line.startsWith("widgets/workbench/model/terminalView.ts"), line);
});

// The owner's Mac terminal stayed black on every theme (2026-12-14): nothing ever sent the view one.
test("only the dock's placeholder sends the view a theme, and only terminalView.ts touches themeTerminal", () => {
  const calls = linesWith(/sendTerminalTheme\(/).filter((line) => !line.includes("export function sendTerminalTheme"));
  assert.ok(calls.length > 0);
  for (const line of calls) assert.ok(line.startsWith("widgets/workbench/ui/TerminalViewSlot.tsx"), line);
  for (const line of linesWith(/\.themeTerminal\b/)) assert.ok(line.startsWith("widgets/workbench/model/terminalView.ts"), line);
});

test("a theme crosses to the view once per change", () => {
  const sent: unknown[] = [];
  Reflect.set(globalThis, "osionosDesktop", { themeTerminal: (theme: unknown) => { sent.push(theme); } });
  try {
    const light = { kind: "light", colors: { bg: "#ffffff" } } as unknown as CodeTheme;
    const dark = { kind: "dark", colors: { bg: "#111317" } } as unknown as CodeTheme;
    sendTerminalTheme(light);
    sendTerminalTheme({ ...light });
    sendTerminalTheme(dark);
    assert.deepEqual(sent, [light, dark]);
  } finally { Reflect.deleteProperty(globalThis, "osionosDesktop"); }
});

test("TP11: the separate window's opener is gone from the page", () => {
  assert.deepEqual(linesWith(/openTerminalWindow|TerminalWindowHint|\.openTerminal\b/), []);
});

function withBridge(run: (sent: unknown[]) => void) {
  const sent: unknown[] = [];
  Reflect.set(globalThis, "osionosDesktop", {
    placeTerminal: (rect: unknown) => { sent.push(["place", rect]); },
    showTerminal: () => { sent.push(["show"]); },
  });
  try { run(sent); } finally { placeTerminalView(null); Reflect.deleteProperty(globalThis, "osionosDesktop"); }
}

const RECT = { x: 10, y: 400, width: 800, height: 200 };

test("placeTerminalView sends a rect once while it does not change, then the hide", () => withBridge((sent) => {
  placeTerminalView(RECT);
  placeTerminalView({ ...RECT });
  placeTerminalView(null);
  placeTerminalView(null);
  assert.deepEqual(sent, [["place", RECT], ["place", null]]);
}));

test("a focus request is sent only after the view has a place, and only once", () => withBridge((sent) => {
  requestTerminalFocus();
  placeTerminalView(null);
  assert.deepEqual(sent.filter(([kind]) => kind === "show"), []);
  placeTerminalView(RECT);
  placeTerminalView({ ...RECT, height: 300 });
  // withBridge's cleanup leaves the view hidden, so the null above is already known and not re-sent.
  assert.deepEqual(sent, [["place", RECT], ["show"], ["place", { ...RECT, height: 300 }]]);
}));

test("without the desktop's bridge nothing is sent and nothing waits", () => {
  requestTerminalFocus();
  placeTerminalView(RECT);
  withBridge((sent) => {
    placeTerminalView(RECT);
    assert.deepEqual(sent, [["place", RECT]]);
  });
});

test("slotPlacement hides an empty slot and one with anything drawn over it", () => {
  assert.equal(slotPlacement({ ...RECT, width: 0 }, () => true), null);
  assert.equal(slotPlacement({ ...RECT, height: 0 }, () => true), null);
  assert.deepEqual(slotPlacement(RECT, () => true), RECT);
  // A toast in the bottom-right corner: only that sample is someone else's.
  assert.equal(slotPlacement(RECT, (x, y) => !(x > 700 && y > 550)), null);
  assert.equal(slotPlacement(RECT, () => false), null);
});

// A node stand-in: contains() answers along a parent chain, as the DOM does.
type FakeNode = { parent: FakeNode | null; contains: (other: FakeNode | null) => boolean };
const node = (parent: FakeNode | null): FakeNode => {
  const self: FakeNode = { parent, contains: (other) => { for (let n = other; n; n = n.parent) if (n === self) return true; return false; } };
  return self;
};

test("a point the slot is clipped at (the dock's rounded corner) is the slot's; another element's is not", () => {
  const frame = node(null);
  const slot = node(frame);
  const text = node(slot);
  const toast = node(frame);
  assert.equal(slotOwnsHit(slot, text), true);
  assert.equal(slotOwnsHit(slot, slot), true);
  // Seen live on Linux 2026-12-12: the dock's 20 px radius clips the slot's corner, and the hit there is the dock's own frame.
  assert.equal(slotOwnsHit(slot, frame), true);
  assert.equal(slotOwnsHit(slot, toast), false);
  assert.equal(slotOwnsHit(slot, null), false);
});

// The workspace grid keeps an inactive tab mounted and hides it with `inert` (PaneView.tsx TabSlot),
// so a tab switch made from code (an IPC chord, a palette run) changes only that attribute.
test("BD12: a kept tab the grid marks inert takes its native view away without a pointer or key release", () => {
  const sent: Array<unknown> = [];
  const frames: Array<() => void> = [];
  const observers: Array<{ filter: string[]; fire: () => void }> = [];
  const slot = { contains: (other: unknown) => other === slot, getBoundingClientRect: () => ({ x: 0, y: 0, width: 200, height: 100 }) };
  const other = { contains: () => false };
  let top: unknown = slot;
  const saved = ["document", "window", "requestAnimationFrame", "cancelAnimationFrame", "ResizeObserver", "MutationObserver"].map((name) => [name, Reflect.get(globalThis, name)] as const);
  Reflect.set(globalThis, "document", { body: {}, elementFromPoint: () => top, querySelectorAll: () => [] });
  Reflect.set(globalThis, "window", { addEventListener: () => undefined, removeEventListener: () => undefined });
  Reflect.set(globalThis, "requestAnimationFrame", (run: () => void) => frames.push(run));
  Reflect.set(globalThis, "cancelAnimationFrame", () => undefined);
  Reflect.set(globalThis, "ResizeObserver", class { observe() {} disconnect() {} });
  Reflect.set(globalThis, "MutationObserver", class {
    readonly run: () => void;
    constructor(run: () => void) { this.run = run; }
    observe(_target: unknown, options: { attributeFilter?: string[] }) { observers.push({ filter: options.attributeFilter ?? [], fire: this.run }); }
    disconnect() {}
  });
  const flush = () => { for (const run of frames.splice(0)) run(); };
  try {
    const stop = watchNativeViewSlot(slot as unknown as HTMLElement, (rect) => sent.push(rect));
    flush();
    assert.deepEqual(sent, [{ x: 0, y: 0, width: 200, height: 100 }]);
    top = other;
    for (const observer of observers) if (observer.filter.includes("inert")) observer.fire();
    flush();
    assert.deepEqual(sent.at(-1), null, "the switch was not seen");
    stop();
  } finally {
    for (const [name, value] of saved) Reflect.set(globalThis, name, value);
  }
});
