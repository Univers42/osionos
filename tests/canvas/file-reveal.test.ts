// U2 data flow step 4 (ruling 2026-12-14 workbench): a problem clicked in the app shows its line in
// the file frame, once, whether the frame's editor is up already or comes up after the ask.
import assert from "node:assert/strict";
import test from "node:test";

import { dropFocusAsk, mayTakeFocus, onReveal, requestFocus, requestReveal, takeReveal } from "../../src/editor-client/fileReveal.ts";

test("an ask made before the editor is up waits for it, and is taken once", () => {
  requestReveal({ line: 12, col: 3 });
  assert.deepEqual(takeReveal(), { line: 12, col: 3 });
  assert.equal(takeReveal(), null);
});

test("a later ask replaces an untaken one and wakes the listener", () => {
  let heard = 0;
  const stop = onReveal(() => { heard += 1; });
  requestReveal({ line: 1, col: 1 });
  requestReveal({ line: 40, col: 9 });
  assert.equal(heard, 2);
  assert.deepEqual(takeReveal(), { line: 40, col: 9 });
  stop();
  requestReveal({ line: 2, col: 2 });
  assert.equal(heard, 2);
  takeReveal();
});

test("a request for focus wakes the listener without supplying a line", () => {
  let heard = 0;
  const stop = onReveal(() => { heard += 1; });
  requestFocus();
  stop();
  assert.equal(heard, 1);
  assert.equal(takeReveal(), null);
});

test("a later line reveal replaces a request for focus", () => {
  requestFocus();
  requestReveal({ line: 7, col: 2 });
  assert.deepEqual(takeReveal(), { line: 7, col: 2 });
});

test("returning focus preserves an untaken line reveal", () => {
  requestReveal({ line: 8, col: 4 });
  requestFocus();
  assert.deepEqual(takeReveal(), { line: 8, col: 4 });
});

type Scope = Parameters<typeof mayTakeFocus>[1];
const body = {} as Element;
const scopeOf = (focused: boolean, active: Element | null): Scope => ({ hasFocus: () => focused, activeElement: active, body } as unknown as Scope);

// asap #292: the app hands focus to a file pane before its file has loaded.
test("a focus ask no editor took waits while the frame holds the focus, for an editor that mounts later", () => {
  requestFocus();
  assert.equal(mayTakeFocus(true, scopeOf(false, body)), false);
  assert.equal(mayTakeFocus(true, scopeOf(true, body)), true);
  assert.equal(takeReveal(), null);
  assert.equal(mayTakeFocus(true, scopeOf(false, body)), true);
});

test("a blur drops a waiting focus ask, so a late editor pulls nothing", () => {
  requestFocus();
  dropFocusAsk();
  assert.equal(mayTakeFocus(true, scopeOf(false, body)), true);
});

test("a late editor leaves the focus on what took it inside the frame; the app's own ask still moves it", () => {
  const button = {} as Element;
  requestFocus();
  assert.equal(mayTakeFocus(true, scopeOf(true, button)), false);
  assert.equal(mayTakeFocus(false, scopeOf(true, button)), true);
  dropFocusAsk();
});

test("a blur keeps a line reveal for the editor", () => {
  requestReveal({ line: 3, col: 1 });
  dropFocusAsk();
  assert.deepEqual(takeReveal(), { line: 3, col: 1 });
});
