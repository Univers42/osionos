/**
 * HC20: text on a background stays WCAG AA (4.5:1), in every palette and theme the token
 * file declares, read from the stylesheets the browser loads:
 * - the reading card / image veil (backgrounds.css --osio-bgx-veil) over the worst possible
 *   photo, pure black or pure white;
 * - a pattern on a chrome surface: any tint ink at the maximum pattern opacity over any tint
 *   fill or the bare surface;
 * and the accessibility media queries turn the pattern off and the veil opaque.
 *
 * Caveat: compositing is sRGB channel interpolation, which is what color-mix(in srgb) and
 * opacity compositing do; the accent tint (accents.generated.css) is not swept, only the nine
 * palette tints. A palette block that stops declaring a tint fails loudly, it is not skipped.
 */

import assert from "node:assert/strict";
import test from "node:test";

import { contrastRatio, parseHexColor } from "@/shared/config/themeContrast";
import { PATTERN_OPACITY, PALETTE_TOKENS } from "../../scripts/bridge-background-rules.mjs";
import { blocksOf, readAppFile } from "./tokens-css";

type Rgb = [number, number, number];
const AA = 4.5;
const TOKENS = readAppFile("src/app/styles/tokens.generated.css");
const SHEET = readAppFile("src/app/styles/backgrounds.css");
const ALIASES = blocksOf(TOKENS, /^:root, \[data-theme\]$/).get(":root, [data-theme]") ?? {};
const THEMES = [...blocksOf(TOKENS, /\[data-theme="(light|dark)"\]$/)];
const TINTS = PALETTE_TOKENS.filter((token) => token !== "accent");

function colour(name: string, theme: Record<string, string>, depth = 0): Rgb {
  const value = theme[name] ?? ALIASES[name];
  assert.ok(value !== undefined && depth < 8, `${name} resolves`);
  const ref = /^var\((--[\w-]+)\)$/.exec(value);
  if (ref) return colour(ref[1], theme, depth + 1);
  const rgb = parseHexColor(value);
  assert.ok(rgb, `${name} is a hex colour, got ${value}`);
  return rgb;
}

const over = (top: Rgb, alpha: number, under: Rgb): Rgb =>
  top.map((channel, index) => channel * alpha + under[index] * (1 - alpha)) as Rgb;

const veilShare = () => {
  const match = /--osio-bgx-veil:\s*color-mix\(in srgb, var\(--osio-bg-page\) (\d+)%, transparent\);/.exec(SHEET);
  assert.ok(match, "backgrounds.css declares the veil as a share of --osio-bg-page");
  return Number(match[1]) / 100;
};

test("the token file still has the palettes this test sweeps", () => {
  assert.ok(THEMES.length >= 10, `${THEMES.length} theme blocks`);
});

test("text on the reading card and image veil clears AA over a black or a white photo", () => {
  const share = veilShare();
  for (const [selector, theme] of THEMES) {
    for (const photo of [[0, 0, 0], [255, 255, 255]] as Rgb[]) {
      const card = over(colour("--osio-bg-page", theme), share, photo);
      for (const text of ["--osio-fg-default", "--osio-fg-muted"]) {
        const ratio = contrastRatio(colour(text, theme), card);
        assert.ok(ratio >= AA, `${selector} ${text} on the card over rgb(${photo}): ${ratio.toFixed(2)}`);
      }
    }
  }
});

test("text over a pattern on the page or a chrome surface clears AA at the maximum pattern opacity", () => {
  for (const [selector, theme] of THEMES) {
    const fills = [colour("--osio-bg-page", theme), colour("--osio-bg-surface", theme), ...TINTS.map((tint) => colour(`--osio-block-tint-${tint}-bg`, theme))];
    for (const fill of fills) {
      for (const ink of TINTS) {
        const ground = over(colour(`--osio-block-tint-${ink}-fg`, theme), PATTERN_OPACITY.max, fill);
        const ratio = contrastRatio(colour("--osio-fg-default", theme), ground);
        assert.ok(ratio >= AA, `${selector} ${ink} ink over rgb(${fill}): ${ratio.toFixed(2)}`);
      }
    }
  }
});

test("reduced transparency makes the veil opaque; more contrast or forced colours drop the pattern", () => {
  assert.match(SHEET, /@media \(prefers-reduced-transparency: reduce\) \{\s*:root \{ --osio-bgx-veil: var\(--osio-bg-page\); \}/);
  const block = /@media \(prefers-contrast: more\), \(forced-colors: active\) \{([\s\S]*?)\n\}/.exec(SHEET)?.[1] ?? "";
  assert.match(block, /\[data-osio-bg-page\]::before,[\s\S]*\[data-osio-sidebar-card\]::before \{\s*display: none;/);
  assert.match(block, /--osio-bgx-veil: var\(--osio-bg-page\);/);
});

test("the page background is hosted on the page surface, never on the canvas around it", () => {
  assert.doesNotMatch(SHEET, /#osio-main/);
  assert.match(SHEET, /\n\[data-osio-bg-page\] \{\s*background-color: var\(--osio-bg-page\);/);
});
