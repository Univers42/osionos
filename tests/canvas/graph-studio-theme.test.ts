// The app's theme handed to the <graph-studio> element: which token feeds which colour, that a
// modern colour function reaches the engine as the rgba() its painter reads, and that every token
// named here is one the app's stylesheets define.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { PAINT_TOKENS, STUDIO_CHROME, studioThemeOf } from "../../src/features/graph-studio/model/studioTheme.ts";
import { createCssRgbaResolver } from "../../src/shared/lib/color/resolveCssColor.ts";

// What a canvas paints for each colour a theme may write; any other value is not a colour to it.
const PIXELS: Record<string, [number, number, number, number]> = {
  "#000000": [0, 0, 0, 255],
  "#ffffff": [255, 255, 255, 255],
  "#FBF9F5": [251, 249, 245, 255],
  "color-mix(in srgb, #000000 50%, #ffffff)": [128, 128, 128, 255],
  "oklch(0.62 0.19 259)": [59, 130, 246, 255],
  "rgba(27, 26, 24, 0.22)": [27, 26, 24, 56],
};

function canvas() {
  let fill = "#000000";
  let pixel = PIXELS["#000000"];
  return {
    get fillStyle() {
      return fill;
    },
    set fillStyle(value: string) {
      if (value in PIXELS) {
        fill = value;
        pixel = PIXELS[value];
      }
    },
    clearRect() {},
    fillRect() {},
    getImageData: () => ({ data: Uint8ClampedArray.from(pixel) }),
  };
}

const TOKENS: Record<string, string> = {
  "--osio-graph-bg-0": "#FBF9F5",
  "--osio-graph-edge": "rgba(27, 26, 24, 0.22)",
  "--osio-graph-select": "oklch(0.62 0.19 259)",
  "--osio-graph-node-rim": "color-mix(in srgb, #000000 50%, #ffffff)",
  "--osio-fg-default": "var(--osio-never-defined)",
  "--osio-graph-halo": "",
};

test("a theme written with color-mix() and oklch() reaches the engine as rgba() (EB8)", () => {
  const context = canvas();
  const theme = studioThemeOf("light", (name) => TOKENS[name] ?? "", createCssRgbaResolver(() => context));
  assert.deepEqual(theme, {
    scheme: "light",
    background: "rgba(251, 249, 245, 1)",
    edge: "rgba(27, 26, 24, 0.22)",
    edgeLit: "rgba(59, 130, 246, 1)",
    ring: "rgba(59, 130, 246, 1)",
    rim: "rgba(128, 128, 128, 1)",
  });
});

test("a token that is missing or does not resolve is left out, so the engine keeps its own colour", () => {
  const context = canvas();
  const theme = studioThemeOf("dark", (name) => TOKENS[name] ?? "", createCssRgbaResolver(() => context));
  assert.equal("label" in theme, false, "an unresolved var() is no colour");
  assert.equal("labelHalo" in theme, false, "an empty token is no colour");
  assert.deepEqual(studioThemeOf("dark", () => "", () => null), { scheme: "dark" });
});

test("every engine colour the theme can carry is fed by a token, and each is at most 64 characters as resolved", () => {
  assert.deepEqual(Object.keys(PAINT_TOKENS).sort(), ["background", "edge", "edgeLit", "label", "labelHalo", "rim", "ring"]);
  const context = canvas();
  const theme = studioThemeOf("light", (name) => TOKENS[name] ?? "", createCssRgbaResolver(() => context));
  for (const value of Object.values(theme)) assert.ok(value.length <= 64, value);
});

test("every app token the graph's theme reads is defined by the app's stylesheets", () => {
  const css = ["tokens.generated.css", "global.css"].map((file) => readFileSync(new URL(`../../src/app/styles/${file}`, import.meta.url), "utf8")).join("\n");
  const referenced = Object.values(STUDIO_CHROME).map((value) => /^var\((--osio-[a-z0-9-]+)\)$/.exec(value)?.[1]);
  assert.ok(referenced.every(Boolean), "each panel property is one reference to one app token");
  for (const name of [...Object.values(PAINT_TOKENS), ...referenced]) {
    assert.ok(css.includes(`${name}:`), `${name} is not defined in the app's stylesheets`);
  }
});
