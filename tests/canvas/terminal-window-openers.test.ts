// groot ADR 0096 TO6: two places in the app may ask the desktop for its terminal window, each a
// click the owner made: the Terminal menu's "New Terminal" and the dock's "Open terminal" button.
// A third caller (a message, a URL, palette text, a page's content) would let content raise a shell.
// Caveat: a caller that reaches the bridge under another name (an alias of openTerminalWindow, or
// osionosDesktop["openTerminal"]) is not seen here; review has to catch that.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

import { openTerminalWindow } from "../../src/widgets/workbench/model/terminalWindow.ts";

const SRC = join(import.meta.dirname, "../../src");
const sources = (readdirSync(SRC, { recursive: true }) as string[])
  .filter((file) => /\.tsx?$/.test(file) && !file.includes("notion-database-sys/node_modules"))
  .map((file) => file.replaceAll("\\", "/"));
const linesWith = (pattern: RegExp): string[] => sources.flatMap((file) =>
  readFileSync(join(SRC, file), "utf8").split("\n").filter((line) => pattern.test(line)).map((line) => `${file}: ${line.trim()}`));

test("TO6: the terminal window has exactly two callers, the menu entry and the dock button", () => {
  const calls = linesWith(/openTerminalWindow\(/).filter((line) => !line.includes("export function openTerminalWindow"));
  assert.equal(calls.length, 2, calls.join("\n"));
  const menu = calls.find((line) => line.startsWith("widgets/top-bar/model/menus/terminalMenu.ts"));
  const dock = calls.find((line) => line.startsWith("widgets/workbench/ui/TerminalWindowHint.tsx"));
  assert.match(menu ?? "", /id: "term\.new".*run: \(\) => \{ if \(!openTerminalWindow\(\)\) openWorkbenchTerminal\("new"\); \}/);
  assert.match(dock ?? "", /onClick=\{\(\) => \{ openTerminalWindow\(\); \}\}/);
});

test("TO6: only terminalWindow.ts touches the bridge's openTerminal", () => {
  const touches = linesWith(/\.openTerminal\b/);
  assert.ok(touches.length > 0);
  for (const line of touches) assert.ok(line.startsWith("widgets/workbench/model/terminalWindow.ts"), line);
});

test("openTerminalWindow asks the desktop once, and says so; without the bridge it says no", () => {
  assert.equal(openTerminalWindow(), false);
  let asked = 0;
  Reflect.set(globalThis, "osionosDesktop", { openTerminal: () => { asked += 1; } });
  try {
    assert.equal(openTerminalWindow(), true);
    assert.equal(asked, 1);
    Reflect.set(globalThis, "osionosDesktop", { pty: {} });
    assert.equal(openTerminalWindow(), false);
  } finally {
    Reflect.deleteProperty(globalThis, "osionosDesktop");
  }
});
