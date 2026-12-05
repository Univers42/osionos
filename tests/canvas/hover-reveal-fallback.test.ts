// A control revealed only by hover is invisible to keyboard and touch users.
// Every `group-hover…:opacity-100` site in the app (submodules excluded) must
// also reveal on focus and carry `osio-reveal`, which the shell stylesheet
// forces visible on `@media (hover: none)`.

import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const SKIP = new Set(["node_modules", "vendor", "notion-database-sys"]);
const HOVER_REVEAL = /group-hover[^\s"'`]*:opacity-100/;
const FOCUS_REVEAL = /(group-focus-within|focus-within|focus-visible|focus)[^\s"'`]*:opacity-100/;

function* sources(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* sources(path);
    else if (/\.tsx$/.test(name)) yield path;
  }
}

test("every hover-revealed control has a focus fallback and the touch hook", () => {
  const bad: string[] = [];
  for (const file of sources("src")) {
    readFileSync(file, "utf8").split("\n").forEach((line, i) => {
      if (!HOVER_REVEAL.test(line)) return;
      if (!FOCUS_REVEAL.test(line)) bad.push(`${file}:${i + 1} no focus fallback`);
      if (!line.includes("osio-reveal")) bad.push(`${file}:${i + 1} no osio-reveal`);
    });
  }
  assert.deepEqual(bad, []);
});

test("the shell stylesheet shows .osio-reveal where hover does not exist", () => {
  const css = readFileSync("src/app/styles/shell.css", "utf8");
  assert.match(css, /@media \(hover: none\)\s*\{[^}]*\.osio-reveal\s*\{[^}]*opacity:\s*1\s*!important/);
});
