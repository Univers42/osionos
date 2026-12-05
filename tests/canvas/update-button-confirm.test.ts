// The stack rebuild asks through the kit ConfirmDialog, never the browser's
// blocking window.confirm (unstyled, unthemed, suppressible by the browser).

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync("src/widgets/top-bar/ui/UpdateButton.tsx", "utf8");

test("UpdateButton uses the kit ConfirmDialog and no native confirm", () => {
  assert.doesNotMatch(source, /\bconfirm\(/);
  assert.match(source, /from "@osionos\/ui\/molecules\/ConfirmDialog"/);
});
