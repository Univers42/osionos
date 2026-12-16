/**
 * HC20: text on a background stays WCAG AA (4.5:1), in every palette and theme the token
 * file declares, read from the stylesheets the browser loads:
 * - page content sits on the reading sheet (backgrounds.css --osio-bgx-sheet): for every
 *   gallery pattern in every ink, text clears AA on the sheet composited over the pattern's
 *   worst-case pixel, and the pattern left showing through the sheet stays under a bound;
 * - the sheet over the worst possible photo, pure black or pure white;
 * - a pattern on a chrome surface: any tint ink at the maximum pattern opacity over any tint
 *   fill or the bare surface;
 * and the accessibility media queries turn the pattern off and the sheet opaque.
 *
 * Caveat: compositing is sRGB channel interpolation, which is what color-mix(in srgb) and
 * opacity compositing do; the photo's blur under the sheet is not modelled (it only averages
 * the photo, so the unblurred pixel is the worse case). The accent tint
 * (accents.generated.css) is not swept, only the nine palette tints. A palette block that
 * stops declaring a tint fails loudly, it is not skipped.
 */

import assert from "node:assert/strict";
import test from "node:test";

import { contrastRatio, parseHexColor } from "@/shared/config/themeContrast";
import { patternChoices } from "@/features/backgrounds/model/backgroundChoices";
import { DEFAULT_PATTERN_OPACITY } from "@/shared/lib/background/background";
import { PATTERN_OPACITY, PALETTE_TOKENS } from "../../scripts/bridge-background-rules.mjs";
import { blocksOf, readAppFile } from "./tokens-css";

type Rgb = [number, number, number];
const AA = 4.5;
const TOKENS = readAppFile("src/app/styles/tokens.generated.css");
const SHEET = readAppFile("src/app/styles/backgrounds.css");
const ALIASES = blocksOf(TOKENS, /^:root, \[data-theme\]$/).get(":root, [data-theme]") ?? {};
// The Code colours blocks (data-code-colours) end in the same data-theme selector but hold syntax
// tokens only, so they are not themes a background can sit on.
const THEMES = [...blocksOf(TOKENS, /\[data-theme="(light|dark)"\]$/)].filter(([selector]) => !selector.includes("data-code-colours"));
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

const sheetShare = () => {
  const match = /--osio-bgx-sheet:\s*color-mix\(in srgb, var\(--osio-bg-page\) (\d+)%, transparent\);/.exec(SHEET);
  assert.ok(match, "backgrounds.css declares the reading sheet as a share of --osio-bg-page");
  return Number(match[1]) / 100;
};
// How far the pattern may still show through the sheet: the contrast between the sheet over an
// ink pixel and over the bare fill. Measured 2026-12-06 at 1440 px (screenshots in the commit):
// at this bound the busiest pattern (Circuit Board) reads as texture, not as marks behind words.
const RESIDUAL_PATTERN = 1.06;

test("the token file still has the palettes this test sweeps", () => {
  assert.ok(THEMES.length >= 10, `${THEMES.length} theme blocks`);
});

test("text on the reading sheet clears AA for every gallery pattern and ink, light and dark, at its worst-case pixel", () => {
  const share = sheetShare();
  let checked = 0;
  for (const [selector, theme] of THEMES) {
    const sheetFill = colour("--osio-bg-page", theme);
    for (const ink of TINTS) {
      for (const { label, background } of patternChoices(ink)) {
        assert.equal(background.kind, "pattern");
        if (background.kind !== "pattern") continue;
        const fill = background.bg ? colour(`--osio-block-tint-${background.bg}-bg`, theme) : sheetFill;
        const inkRgb = colour(`--osio-block-tint-${ink}-fg`, theme);
        for (const alpha of new Set([background.opacity ?? DEFAULT_PATTERN_OPACITY, PATTERN_OPACITY.max])) {
          const onInk = over(sheetFill, share, over(inkRgb, alpha, fill));
          const onFill = over(sheetFill, share, fill);
          for (const text of ["--osio-fg-default", "--osio-fg-muted"]) {
            const ratio = Math.min(contrastRatio(colour(text, theme), onInk), contrastRatio(colour(text, theme), onFill));
            assert.ok(ratio >= AA, `${selector} ${label} (${ink}, ${alpha}) ${text}: ${ratio.toFixed(2)}`);
          }
          const residual = contrastRatio(onInk, onFill);
          assert.ok(residual <= RESIDUAL_PATTERN, `${selector} ${label} (${ink}, ${alpha}) shows through the sheet at ${residual.toFixed(3)}:1`);
          checked += 1;
        }
      }
    }
  }
  assert.ok(checked >= THEMES.length * TINTS.length * 32, `${checked} pattern × ink × theme cases`);
});

test("text on the reading sheet clears AA over a black or a white photo", () => {
  const share = sheetShare();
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

const OPAQUE = /:root \{ --osio-bgx-sheet: var\(--osio-bg-page\); --osio-bgx-sheet-filter: none; \}/;

test("no backdrop-filter or reduced transparency makes the sheet opaque; more contrast or forced colours also drop the pattern", () => {
  const unsupported = /@supports not \(\(backdrop-filter: blur\(1px\)\) or \(-webkit-backdrop-filter: blur\(1px\)\)\) \{([\s\S]*?)\n\}/.exec(SHEET)?.[1] ?? "";
  assert.match(unsupported, OPAQUE);
  const reduced = /@media \(prefers-reduced-transparency: reduce\) \{([\s\S]*?)\n\}/.exec(SHEET)?.[1] ?? "";
  assert.match(reduced, OPAQUE);
  const block = /@media \(prefers-contrast: more\), \(forced-colors: active\) \{([\s\S]*?)\n\}/.exec(SHEET)?.[1] ?? "";
  assert.match(block, /\[data-osio-bg-page\]::before,[\s\S]*\[data-osio-sidebar-card\]::before \{\s*display: none;/);
  assert.match(block, OPAQUE);
});

test("one reading sheet: a rounded column, a photo blurred by a static filter, no backdrop-filter, no per-piece veil", () => {
  const rule = /\n\[data-osio-bg-page\]::after \{([^}]*)\}/.exec(SHEET)?.[1] ?? "";
  assert.match(rule, /background-color: var\(--osio-bgx-sheet\);/);
  const clipped = /\n\[data-osio-bg-page\]::after,\n\[data-osio-bg-page="image"\]::before \{([^}]*)\}/.exec(SHEET)?.[1] ?? "";
  assert.match(clipped, /clip-path: var\(--bgx-sheet-clip\);/);
  assert.match(SHEET, /--bgx-sheet-clip: inset\(0 max\(var\(--osio-bgx-sheet-gap\), \(100% - 900px\) \/ 2\) round var\(--osio-radius-panel\)\);/);
  const photo = /\n\n\[data-osio-bg-page="image"\]::before \{([^}]*)\}/.exec(SHEET)?.[1] ?? "";
  assert.match(photo, /filter: var\(--osio-bgx-sheet-filter\);/);
  assert.match(SHEET, /--osio-bgx-sheet-filter: blur\(\d+px\) saturate\([\d.]+\);/);
  assert.doesNotMatch(SHEET, /^\s*(-webkit-)?backdrop-filter:/m, "a backdrop-filter under the scroller re-blurs every scroll frame");
  assert.doesNotMatch(SHEET, /--osio-bgx-veil|\.osionos-page-body/);
});

test("the page background is hosted on the page surface, never on the canvas around it", () => {
  assert.doesNotMatch(SHEET, /#osio-main/);
  assert.match(SHEET, /\n\[data-osio-bg-page\] \{\s*background-color: var\(--osio-bg-page\);/);
});
