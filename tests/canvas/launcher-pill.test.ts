// Glass kit 4, K4-1a (devil 2026-12-14): the header search is the library's GlassSelect pill.
// G4-9: it stays the same button for the launcher, its tests and its shortcut. G4-10: its text
// keeps 4.5:1 on every theme (the glass body's press light only falls under darker text, P6).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { leastContrast } from "./glass-model.ts";
import { tokenSets } from "./glass-token-sets.ts";

const source = readFileSync("src/widgets/top-bar/ui/LauncherTrigger.tsx", "utf8");

test("G4-9: the pill keeps the trigger's role, test id, shortcut and ⌘K hint", () => {
  for (const kept of ['data-testid="launcher-trigger"', 'aria-haspopup="dialog"', 'aria-keyshortcuts="Control+K Meta+K"', '"⌘K" : "Ctrl K"', "Search pages or run a command"]) {
    assert.ok(source.includes(kept), kept);
  }
});

test("G4-10: the pill's label and its shortcut hint stand 4.5:1 on every token set", () => {
  assert.match(source, /bg-\[var\(--osio-bg-surface\)\][^"]*text-\[var\(--osio-fg-muted\)\]/);
  assert.match(source, /<kbd className="[^"]*bg-\[var\(--osio-bg-subtle\)\][^"]*text-\[var\(--osio-fg-muted\)\]/);
  const low = tokenSets.flatMap(({ name, mode, tokens }) => [
    ["label", tokens["--osio-fg-muted"], tokens["--osio-bg-surface"]],
    ["hint", tokens["--osio-fg-muted"], tokens["--osio-bg-subtle"]],
  ].map(([what, fg, bg]) => ({ where: `${name} ${mode} ${what}`, ratio: leastContrast(fg, [bg]).ratio })).filter((row) => row.ratio < 4.5));
  assert.deepEqual(low.map((row) => `${row.where} ${row.ratio.toFixed(2)}`), []);
});
