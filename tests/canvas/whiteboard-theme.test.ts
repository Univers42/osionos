// The app's theme handed to the in-app whiteboard: which token feeds which board property, that
// a modern colour function reaches the board as the rgba() its canvas engine reads, that every
// property named here is one the vendored board reads, and every token one the app defines.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { BOARD_COLOURS, BOARD_REFERENCES, boardPaletteOf } from "../../src/features/whiteboard/model/boardTheme.ts";
import { createCssRgbaResolver } from "../../src/shared/lib/color/resolveCssColor.ts";

// What a canvas paints for each colour a theme may write; any other value is not a colour to it.
const PIXELS: Record<string, [number, number, number, number]> = {
  "#000000": [0, 0, 0, 255],
  "#ffffff": [255, 255, 255, 255],
  "#FAF9F5": [250, 249, 245, 255],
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
  "--osio-bg-surface": "#FAF9F5",
  "--osio-border-default": "rgba(27, 26, 24, 0.22)",
  "--osio-accent": "oklch(0.62 0.19 259)",
  "--osio-fg-default": "color-mix(in srgb, #000000 50%, #ffffff)",
  "--osio-fg-muted": "var(--osio-never-defined)",
  "--osio-danger": "",
};

test("a theme written with color-mix() and oklch() reaches the board as rgba()", () => {
  const context = canvas();
  const palette = boardPaletteOf((name) => TOKENS[name] ?? "", createCssRgbaResolver(() => context));
  assert.equal(palette["--hydrawn-surface"], "rgba(250, 249, 245, 1)");
  assert.equal(palette["--hydrawn-line"], "rgba(27, 26, 24, 0.22)");
  assert.equal(palette["--hydrawn-accent"], "rgba(59, 130, 246, 1)");
  assert.equal(palette["--hydrawn-ink"], "rgba(128, 128, 128, 1)");
});

test("a token that is missing or does not resolve is null, so a stale colour is taken off the host", () => {
  const context = canvas();
  const palette = boardPaletteOf((name) => TOKENS[name] ?? "", createCssRgbaResolver(() => context));
  assert.equal(palette["--hydrawn-muted"], null, "an unresolved var() is no colour");
  assert.equal(palette["--hydrawn-danger"], null, "an empty token is no colour");
  assert.equal(palette["--hydrawn-bg"], null, "a token the theme does not set is no colour");
  assert.deepEqual(Object.keys(palette).sort(), [...Object.keys(BOARD_COLOURS), ...Object.keys(BOARD_REFERENCES)].sort());
});

test("the radius and the typeface are references, which follow the app with no script", () => {
  const palette = boardPaletteOf(() => "", () => null);
  assert.equal(palette["--hydrawn-radius"], "var(--osio-radius)");
  assert.equal(palette["--hydrawn-font"], "var(--osio-font-family-sans)");
});

test("every property set on the host is one the vendored board reads", () => {
  const library = readFileSync(new URL("../../vendor/hydrawn-board/index.js", import.meta.url), "utf8");
  const read = new Set([...library.matchAll(/var\(\s*(--hydrawn-[a-z-]+)/g)].map((match) => match[1]));
  for (const property of [...Object.keys(BOARD_COLOURS), ...Object.keys(BOARD_REFERENCES)]) {
    assert.ok(read.has(property), `the vendored board does not read ${property}`);
  }
  // A board token with no app token behind it keeps hydrawn's own colour inside the app's.
  assert.deepEqual([...read].filter((property) => !(property in BOARD_COLOURS) && !(property in BOARD_REFERENCES)), []);
});

test("every app token the board's theme reads is defined by the app's stylesheets", () => {
  const css = ["tokens.generated.css", "global.css"].map((file) => readFileSync(new URL(`../../src/app/styles/${file}`, import.meta.url), "utf8")).join("\n");
  const referenced = Object.values(BOARD_REFERENCES).map((value) => /^var\((--osio-[a-z0-9-]+)\)$/.exec(value)?.[1]);
  assert.ok(referenced.every(Boolean), "each reference is one app token");
  for (const name of [...Object.values(BOARD_COLOURS), ...referenced]) {
    assert.ok(css.includes(`${name}:`), `${name} is not defined in the app's stylesheets`);
  }
});
