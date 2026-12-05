// Quiet scrollbars: the one global rule hides the thumb at rest, shows it under the pointer or
// focus, and steps aside for forced colours, higher contrast, touch and the "always" choice.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { DEFAULT_APPEARANCE, parseAppearance } from "../../src/shared/config/theme.ts";
import { APPEARANCE_CHOICES } from "../../src/shared/config/appearanceChoices.ts";

const css = readFileSync("src/app/styles/global.css", "utf8");
const QUIET = "@media (hover: hover) and (not (forced-colors: active)) and (not (prefers-contrast: more))";

/** The text of the block that opens at `header`, braces balanced. */
function block(header: string): string {
  const start = css.indexOf(header);
  assert.ok(start >= 0, `${header} missing from global.css`);
  let depth = 0;
  for (let i = css.indexOf("{", start); i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}" && --depth === 0) return css.slice(start, i + 1);
  }
  throw new Error(`${header} never closes`);
}

test("the thumb is transparent at rest, only inside the quiet media query", () => {
  const quiet = block(QUIET);
  assert.match(quiet, /::-webkit-scrollbar-thumb\s*\{[^}]*background:\s*transparent/);
  assert.ok(!/display:\s*none/.test(quiet), "a hidden bar would shift layout");
  assert.ok(!/(^|\n)::-webkit-scrollbar-thumb\s*\{[^}]*transparent/.test(css.replace(quiet, "")), "the unconditional thumb must stay visible");
});

test("the thumb shows on :hover and :focus-within, fading with the motion tokens", () => {
  const quiet = block(QUIET);
  assert.match(quiet, /:hover::-webkit-scrollbar-thumb/);
  assert.match(quiet, /:focus-within::-webkit-scrollbar-thumb/);
  assert.match(quiet, /transition:[^;]*var\(--osio-dur-fast\)[^;]*var\(--osio-ease-standard\)/);
  assert.match(quiet, /:active/);
});

test("data-scrollbars=always keeps the thumb drawn in both engines", () => {
  const quiet = block(QUIET);
  assert.match(quiet, /\[data-scrollbars="always"\][^{]*::-webkit-scrollbar-thumb/);
  assert.match(block("@supports (-moz-appearance: none)"), /\[data-scrollbars="always"\][^{]*\{[^}]*scrollbar-color:\s*var\(--osio-scrollbar-thumb\)/);
});

test("Firefox gets scrollbar-width thin and a transparent thumb, scoped away from Chromium", () => {
  const firefox = block("@supports (-moz-appearance: none)");
  assert.ok(firefox.includes(QUIET.replace("@media ", "@media ")), "Firefox rules need the same guard");
  assert.match(firefox, /scrollbar-width:\s*thin/);
  assert.match(firefox, /scrollbar-color:\s*transparent transparent/);
  assert.ok(!/scrollbar-width|scrollbar-color/.test(css.replace(firefox, "").replace(block(QUIET), "")
    .replace(/\.osio-scrollbar-hidden \{[^}]*\}/, "")), "standard properties outside Firefox would disable ::-webkit-scrollbar");
});

test("scrollbars is a boolean-like axis defaulting to auto and round-tripping", () => {
  assert.equal(DEFAULT_APPEARANCE.scrollbars, "auto");
  assert.deepEqual(APPEARANCE_CHOICES.scrollbars.options.map((o) => o.value), ["auto", "always"]);
  assert.equal(parseAppearance(JSON.stringify({ scrollbars: "always" })).scrollbars, "always");
  assert.equal(parseAppearance(JSON.stringify({ scrollbars: "loud" })).scrollbars, "auto");
});
