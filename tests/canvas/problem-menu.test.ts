// A Problems row's right-click menu (asap #236): Go to Problem opens the file at the problem, Copy puts the
// whole problem on the clipboard as one line, Copy Message the message alone, and a refused copy says so.
import assert from "node:assert/strict";
import test from "node:test";

import { PROBLEM_ITEMS, problemLine, runProblemItem } from "../../src/features/ide/model/problemMenu.ts";
import { menuPointOf } from "../../src/shared/ui/molecules/contextMenuPlace.ts";

const PROBLEM = { uri: "disk:r/src/a.ts", line: 2, character: 4, severity: 1, message: "Cannot find name 'x'.", source: "ts" };

function targetLog() {
  const opened: unknown[] = [];
  return { opened, target: { label: "a.ts", detail: "src/a.ts", open: (at?: unknown) => { opened.push(at); } } };
}

function clipboardLog(refuse = false) {
  const written: string[] = [];
  return { written, clipboard: { writeText: async (text: string) => { if (refuse) throw new Error("denied"); written.push(text); } } };
}

test("a problem offers Go to Problem, then Copy and Copy Message", () => {
  assert.deepEqual(PROBLEM_ITEMS.map((item) => [item.id, item.label, item.group]), [
    ["goTo", "Go to Problem", 0], ["copy", "Copy", 1], ["copyMessage", "Copy Message", 1],
  ]);
});

test("Copy's line names the file, the 1-based place, the severity, the message and its source", () => {
  assert.equal(problemLine({ detail: "src/a.ts" }, PROBLEM), "src/a.ts:3:5 - Error: Cannot find name 'x'. (ts)");
  assert.equal(problemLine({ detail: "b.md" }, { ...PROBLEM, severity: 2, source: undefined }), "b.md:3:5 - Warning: Cannot find name 'x'.");
  assert.equal(problemLine({ detail: "b.md" }, { ...PROBLEM, severity: 9, source: "" }), "b.md:3:5 - Info: Cannot find name 'x'.");
});

test("Go to Problem opens the file at the problem's line and column and copies nothing", async () => {
  const { opened, target } = targetLog();
  const { written, clipboard } = clipboardLog();
  assert.equal(await runProblemItem("goTo", target, PROBLEM, clipboard), true);
  assert.deepEqual(opened, [{ line: 2, character: 4 }]);
  assert.deepEqual(written, []);
});

test("Copy and Copy Message write their text; a refused or missing clipboard answers false", async () => {
  const { opened, target } = targetLog();
  const { written, clipboard } = clipboardLog();
  assert.equal(await runProblemItem("copy", target, PROBLEM, clipboard), true);
  assert.equal(await runProblemItem("copyMessage", target, PROBLEM, clipboard), true);
  assert.deepEqual(written, ["src/a.ts:3:5 - Error: Cannot find name 'x'. (ts)", "Cannot find name 'x'."]);
  assert.equal(await runProblemItem("copy", target, PROBLEM, clipboardLog(true).clipboard), false);
  assert.equal(await runProblemItem("copyMessage", target, PROBLEM, undefined), false);
  assert.deepEqual(opened, []);
});

test("the menu opens at the pointer, or at the row's lower-left corner when the menu key opened it", () => {
  const row = { getBoundingClientRect: () => ({ left: 40, bottom: 120 }) } as unknown as Element;
  assert.deepEqual(menuPointOf({ clientX: 300, clientY: 90, currentTarget: row }), { x: 300, y: 90 });
  assert.deepEqual(menuPointOf({ clientX: 0, clientY: 0, currentTarget: row }), { x: 48, y: 120 });
});
