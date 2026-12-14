// U2 data flow step 4 (ruling 2026-12-14 workbench): a problem clicked in the app shows its line in
// the file frame, once, whether the frame's editor is up already or comes up after the ask.
import assert from "node:assert/strict";
import test from "node:test";

import { onReveal, requestReveal, takeReveal } from "../../src/editor-client/fileReveal.ts";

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
