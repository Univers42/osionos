// T-THEME-8 (devil 2026-12-14): the desktop view's theme lands while VS Code is starting; before
// the holder it was stored, never painted, and the owner's Mac terminal stayed black.
import assert from "node:assert/strict";
import test from "node:test";

import type { CodeTheme } from "../../src/features/ide/model/codeTheme.ts";
import { themeHolder } from "../../src/terminal-client/themeHolder.ts";

const light = { kind: "light" } as unknown as CodeTheme;
const dark = { kind: "dark" } as unknown as CodeTheme;

test("a theme taken while VS Code starts is painted the moment it runs", () => {
  const painted: CodeTheme[] = [];
  const holder = themeHolder((theme) => painted.push(theme));
  holder.take(light);
  assert.deepEqual(painted, []);
  holder.started();
  assert.deepEqual(painted, [light]);
});

test("a running workbench repaints on each theme, and nothing paints before any theme", () => {
  const painted: CodeTheme[] = [];
  const holder = themeHolder((theme) => painted.push(theme));
  holder.started();
  assert.deepEqual(painted, []);
  holder.take(dark);
  holder.take(light);
  assert.deepEqual(painted, [dark, light]);
  assert.equal(holder.current(), light);
});
