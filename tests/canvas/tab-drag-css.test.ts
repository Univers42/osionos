// tab-drag.css holds to the ruling's paint limits (research/liquid-tabs ruling LL-6/8/9/13):
// nothing blurs what is behind it, nothing casts an outer shadow, every duration is a motion
// token so the speed settings and reduced motion reach it, and the two snap frames stop the
// mark as well as the tabs.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync("src/app/styles/tab-drag.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
/** A comma list's items, keeping the commas inside parentheses. */
function layers(value: string): string[] {
  const items = [""];
  let depth = 0;
  for (const char of value) {
    depth += char === "(" ? 1 : char === ")" ? -1 : 0;
    if (char === "," && depth === 0) items.push("");
    else items[items.length - 1] += char;
  }
  return items.map((item) => item.trim());
}

const declarations = (property: string) => [...css.matchAll(new RegExp(`(?:^|[;{\\s])${property}\\s*:\\s*([^;]+);`, "g"))].map((match) => match[1].trim());

test("no backdrop-filter and no filter anywhere in the tab drag styles", () => {
  assert.doesNotMatch(css, /(?:^|[^-])filter\s*:/m);
});

test("every box-shadow is the glass rim or inset", () => {
  const shadows = declarations("box-shadow");
  assert.ok(shadows.length >= 3);
  for (const shadow of shadows) for (const layer of layers(shadow)) assert.match(layer, /^(?:var\(--lg-rim\)|inset\b.*)$/, shadow);
});

test("every duration in a transition or an animation is a motion token", () => {
  const timed = [...declarations("transition"), ...declarations("animation")];
  assert.ok(timed.length >= 8);
  for (const value of timed) assert.doesNotMatch(value, /\b\d+(?:\.\d+)?m?s\b/, value);
});

test("the snap frames stop the tabs and the landing mark", () => {
  assert.match(css, /\[data-drop-snap\] > \.osio-tab,\s*\[data-drop-snap\] > \.osio-tab-slot\s*\{\s*transition: none;/);
});

test("only the folding source tab is clipped", () => {
  const clipped = [...css.matchAll(/([^{}]+)\{[^}]*overflow:\s*hidden/g)].map((match) => match[1].trim());
  assert.deepEqual(clipped, [':root:not([data-drag-motion="line"]) .osio-tab[data-drag-source]']);
});
