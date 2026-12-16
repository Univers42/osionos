// asap #284: when the app hands focus back to a files frame, the frame focuses what it shows. A file's
// editor takes it through the reveal slot; with no editor focused, a folder tree's current row does.
import assert from "node:assert/strict";
import test from "node:test";

import { focusOnArrival, focusShownView } from "../../src/editor-client/frameFocus.ts";
import { mayTakeFocus, onReveal, takeReveal } from "../../src/editor-client/fileReveal.ts";

type Row = { focused: FocusOptions[]; focus(options: FocusOptions): void };

function row(): Row {
  return { focused: [], focus(options) { this.focused.push(options); } };
}

function scope(active: unknown, body: unknown, treeRow: Row | null, asked: string[]) {
  return {
    activeElement: active,
    body,
    querySelector: (selector: string) => {
      asked.push(selector);
      return treeRow;
    },
  } as unknown as Pick<Document, "activeElement" | "body" | "querySelector">;
}

test("with nothing focused, the folder tree's current row takes focus without scrolling", () => {
  const body = {};
  const treeRow = row();
  const asked: string[] = [];
  focusShownView(scope(body, body, treeRow, asked));
  assert.deepEqual(asked, ['[role="tree"] [tabindex="0"]']);
  assert.deepEqual(treeRow.focused, [{ preventScroll: true }]);
});

test("an editor that took focus through the reveal slot keeps it: the tree is not asked", () => {
  const body = {};
  const editorSurface = {};
  const treeRow = row();
  const asked: string[] = [];
  let woke = 0;
  const stop = onReveal(() => { woke += 1; });
  focusShownView(scope(editorSurface, body, treeRow, asked));
  stop();
  assert.equal(woke, 1);
  assert.deepEqual(asked, []);
  assert.deepEqual(treeRow.focused, []);
});

test("a frame showing neither an editor nor a tree does nothing", () => {
  const asked: string[] = [];
  focusShownView(scope(null, {}, null, asked));
  assert.equal(asked.length, 1);
});

function frameWindow() {
  const listeners = new Map<string, () => void>();
  return {
    listeners,
    addEventListener: (type: string, listener: () => void) => { listeners.set(type, listener); },
    removeEventListener: (type: string, listener: () => void) => { if (listeners.get(type) === listener) listeners.delete(type); },
  } as unknown as Pick<Window, "addEventListener" | "removeEventListener"> & { listeners: Map<string, () => void> };
}

// 0.6.86 T8: the app's EDITOR_FOCUS comes a frame after focus arrives, and a key typed before it was lost.
test("focus arriving with nothing focused inside goes to the shown view in the same task", () => {
  const body = {};
  const treeRow = row();
  const win = frameWindow();
  const stop = focusOnArrival(win, scope(body, body, treeRow, []));
  win.listeners.get("focus")?.();
  assert.deepEqual(treeRow.focused, [{ preventScroll: true }]);
  stop();
  assert.equal(win.listeners.size, 0);
});

test("focus arriving while something inside holds it moves nothing", () => {
  const treeRow = row();
  const asked: string[] = [];
  let woke = 0;
  const win = frameWindow();
  const stopReveal = onReveal(() => { woke += 1; });
  const stop = focusOnArrival(win, scope({}, {}, treeRow, asked));
  win.listeners.get("focus")?.();
  stop();
  stopReveal();
  assert.equal(woke, 0);
  assert.deepEqual(asked, []);
  assert.deepEqual(treeRow.focused, []);
});

// asap #292: a file pane focused before its file loads keeps the ask for the editor only while focused.
test("a blur drops the focus ask that arrived before the editor", () => {
  const body = {};
  const win = frameWindow();
  const stop = focusOnArrival(win, scope(body, body, null, []));
  const blurred = { hasFocus: () => false, activeElement: body, body } as unknown as Parameters<typeof mayTakeFocus>[1];
  win.listeners.get("focus")?.();
  assert.equal(mayTakeFocus(true, blurred), false);
  win.listeners.get("blur")?.();
  assert.equal(mayTakeFocus(true, blurred), true);
  stop();
  assert.equal(win.listeners.size, 0);
  takeReveal();
});
