// The desktop app's see-through window, from the page's side (ruling "glass kit 2" of 2026-12-14,
// Part C): which grounds give way (G2-26), that text on Liquid Glass chrome keeps 4.5:1 over a
// black and over a white desktop (G2-27), that the plain-ground preferences keep the window
// opaque (G2-28), that the sheet cannot hide a files frame (G2-29), and that only the preload's
// mark turns it on (G2-25).
// Caveat: a model of flat black and flat white desktops, not pixels from a Mac (glass-model.ts).
// Icons are drawn in the text tones, so the 4.5:1 held here is above the 3:1 an icon needs.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { chrome, chromeGrounds, glassText, leastContrast, panelGrounds, panelText, pressedGrounds, surfaces, throughWindow, windowGlass, windowSheet, withoutComments } from "./glass-model.ts";
import { tokenSets } from "./glass-token-sets.ts";
import { APP_ROOT, readAppFile } from "./tokens-css.ts";

const AA = 4.5;
const PLAIN_PREFERENCES_OFF = "@media (prefers-reduced-transparency: no-preference) and (prefers-contrast: no-preference) and (forced-colors: none) {";

/** The least contrast any text tone has on chrome, the bottom panel's header and the held search field, over either desktop. */
function leastThroughWindow(tint: Record<"light" | "dark", number>): { ratio: number; what: string } {
  let least = { ratio: Infinity, what: "" };
  const judge = (text: string, grounds: string[], what: string) => {
    const { ratio, ground } = leastContrast(text, grounds);
    if (ratio < least.ratio) least = { ratio, what: `${what}: ${text} on ${ground}` };
  };
  for (const { name, mode, tokens } of tokenSets) {
    for (const seen of throughWindow(tokens)) {
      const glass = chromeGrounds(seen, mode, tokens["--osio-bg-surface"], tint[mode]);
      for (const [tone, colour] of Object.entries(glassText(tokens, mode))) judge(colour, glass, `${name}, ${tone} text on glass chrome`);
      for (const [tone, colour] of Object.entries(panelText(tokens))) judge(colour, panelGrounds(seen, mode, tint[mode]), `${name}, ${tone} text on the bottom panel's header`);
      judge(tokens["--osio-fg-default"], glass.flatMap((ground) => pressedGrounds(tokens, mode, ground)), `${name}, the held search field`);
    }
  }
  return least;
}

test("G2-28: every rule of the sheet sits in one query that reduced transparency, more contrast and forced colours do not match", () => {
  const sheet = windowSheet.trim();
  assert.ok(sheet.startsWith(PLAIN_PREFERENCES_OFF), sheet.slice(0, 120));
  assert.equal(sheet.split("@media").length - 1, 1, "one query");
  const depths = [...sheet].reduce((seen: number[], char) => (char === "{" ? [...seen, (seen.at(-1) ?? 0) + 1] : char === "}" ? [...seen, (seen.at(-1) ?? 0) - 1] : seen), []);
  assert.equal(depths.indexOf(0), depths.length - 1, "the query closes only at the end of the sheet");
});

test("G2-26: the page, the flat shell and the Liquid Glass shell each give way, and nothing else is declared", () => {
  assert.match(windowSheet, /html\[data-window-glass="thin"\]:has\(\[data-osio-shell\]\),\s*html\[data-window-glass="thin"\]:has\(\[data-osio-shell\]\) body \{\s*background: transparent;\s*\}/);
  assert.match(windowSheet, /html\[data-window-glass="thin"\] \[data-osio-shell\] \{\s*background-color: var\(--osio-window-base\);\s*\}/);
  assert.match(windowSheet, /html\[data-window-glass="thin"\] \[data-osio-bar\] \{\s*background-color: var\(--osio-bg-canvas\);\s*\}/, "a bar keeps the opaque canvas under its text");
  assert.match(windowSheet, /html\[data-window-glass="thin"\]\[data-material="liquid-glass"\] \[data-osio-bar\] \{\s*background-color: color-mix\(in srgb, var\(--osio-bg-surface\) var\(--lg-chrome-tint\), transparent\);\s*\}/, "under the material a bar is chrome, whose grounds the contrast test checks");
  for (const bar of ["src/widgets/top-bar/ui/TopBar.tsx", "src/widgets/workbench/ui/WorkbenchStatusBar.tsx"]) assert.match(readAppFile(bar), /data-osio-bar=""/, bar);
  assert.match(surfaces, /radial-gradient\([^;]*\),\s*var\(--osio-window-base, var\(--osio-bg-canvas\)\);/, "the lit canvas ends on the window's base");
  const sheets = readAppFile("src/app/styles/global.css");
  assert.ok(sheets.indexOf('@import "./window-glass.css";') > sheets.indexOf('@import "./liquid-glass-surfaces.css";'), "imported after the material, whose tint it raises");
  // G2-29: opacity, a filter or a transform on an ancestor would make a files frame refuse edits.
  const declared = new Set([...windowSheet.matchAll(/(?:^|[;{])\s*([a-z-]+):/gm)].map(([, property]) => property));
  assert.deepEqual([...declared].sort(), ["--lg-chrome-tint", "--osio-window-base", "background", "background-color"]);
});

test("G2-25: nothing in the app writes the mark; it is the preload's, on main's answer", () => {
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(path.join(dir, entry.name)) : [path.join(dir, entry.name)]));
  const writers = [...files(fileURLToPath(new URL("src", APP_ROOT))), fileURLToPath(new URL("index.html", APP_ROOT))]
    .filter((file) => /\.(tsx?|html)$/.test(file))
    .filter((file) => /dataset\.windowGlass\s*=|setAttribute\(\s*["']data-window-glass|data-window-glass=/.test(readFileSync(file, "utf8")));
  assert.deepEqual(writers, []);
});

test("the window stays thin, and the chrome under it still lets the canvas through", () => {
  assert.ok(windowGlass.alpha >= 0.85 && windowGlass.alpha < 1, `the canvas keeps ${windowGlass.alpha * 100}% of its colour`);
  for (const mode of ["light", "dark"] as const) assert.ok(windowGlass.tint[mode] > chrome[mode].tint && windowGlass.tint[mode] <= 0.6, `${mode}: ${windowGlass.tint[mode]}`);
});

test("G2-27: over a black and over a white desktop, every text tone keeps 4.5:1 on the chrome", () => {
  const { ratio, what } = leastThroughWindow(windowGlass.tint);
  console.log(`least through the window: ${ratio.toFixed(2)}:1 (${what})`);
  assert.ok(ratio >= AA, `${what} is ${ratio.toFixed(2)}:1`);
});

test("and the raised tint is what holds it: at the material's own tint the same text falls short", () => {
  const { ratio, what } = leastThroughWindow({ light: chrome.light.tint, dark: chrome.dark.tint });
  assert.ok(ratio < AA, `${what} is ${ratio.toFixed(2)}:1 with no raise: the raise would be dead weight`);
});
