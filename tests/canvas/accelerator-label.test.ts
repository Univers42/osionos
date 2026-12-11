import assert from "node:assert/strict";
import test from "node:test";

import { acceleratorLabel } from "@/shared/lib/keyboard/acceleratorLabel";

test("a menu accelerator is written with Mac symbols on a Mac", () => {
  assert.equal(acceleratorLabel("Ctrl+Shift+Z", true), "⌘⇧Z");
  assert.equal(acceleratorLabel("Alt+Ctrl+1", true), "⌥⌘1");
  assert.equal(acceleratorLabel("⌘K", true), "⌘K");
  assert.equal(acceleratorLabel("Del", true), "Del");
});

test("a menu accelerator is written with modifier words elsewhere", () => {
  assert.equal(acceleratorLabel("⌘⇧P", false), "Ctrl+Shift+P");
  assert.equal(acceleratorLabel("⌘\\", false), "Ctrl+\\");
  assert.equal(acceleratorLabel("Ctrl+Shift+↑", false), "Ctrl+Shift+↑");
});
