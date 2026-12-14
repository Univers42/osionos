// Text on Liquid Glass keeps 4.5:1 on every palette, light and dark, and on every shipped
// theme that does not refuse the material (groot ADR 0103 LG16): on glass chrome under the
// strongest canvas light, on a floating layer over a black and over a white backdrop, and on
// a control while the press light is on it. glass-model.ts reads the numbers from the CSS.

import assert from "node:assert/strict";
import test from "node:test";

import { chrome, chromeGrounds, filledBloomReach, floating, floatingGrounds, glassText, leastContrast, type Mode, panelGrounds, panelText, pressedGrounds, type Tokens } from "./glass-model.ts";
import "./page-stub.ts";

const { resolvedTokens } = await import("../../scripts/tokens/aliases.mjs");
const { MODES, PALETTES } = await import("../../scripts/tokens/palettes.mjs");
const { DEFAULT_PALETTE } = await import("../../src/shared/config/theme.ts");
const { compileTheme, parseThemeDoc } = await import("../../src/shared/config/themeDoc.ts");
const { SHIPPED_THEMES } = await import("../../src/shared/config/themes/index.ts");

const AA = 4.5;

/** Fails with the pair that falls short. */
function assertReadable(text: string, grounds: string[], what: string): void {
  const { ratio, ground } = leastContrast(text, grounds);
  assert.ok(ratio >= AA, `${what}: ${text} on ${ground} is ${ratio.toFixed(2)}:1`);
}

/** The neutral grounds a pressable sits on: a button, a hovered row or ghost button, a tab's track, a menu. */
const PRESSABLE_GROUNDS = ["--osio-bg-surface", "--osio-bg-hover", "--osio-bg-subtle", "--osio-bg-muted", "--osio-bg-elevated"];

function assertGlassReadable(tokens: Tokens, mode: Mode): void {
  const glass = chromeGrounds(tokens, mode);
  for (const [tone, colour] of Object.entries(glassText(tokens, mode))) {
    assertReadable(colour, glass, `${tone} text on glass chrome`);
    assertReadable(colour, floatingGrounds(tokens, mode), `${tone} text on a floating layer`);
  }
  for (const [tone, colour] of Object.entries(panelText(tokens))) assertReadable(colour, panelGrounds(tokens, mode), `${tone} text on the bottom panel's header`);
  // While a control is held its secondary text takes the primary colour (liquid-glass-controls.css).
  const primary = tokens["--osio-fg-default"];
  for (const name of PRESSABLE_GROUNDS) assertReadable(primary, pressedGrounds(tokens, mode, tokens[name]), `a held control on ${name}`);
  assertReadable(primary, glass.flatMap((ground) => pressedGrounds(tokens, mode, ground)), "the held search field");
}

test("the knobs the tints are sized by are found, and a floating layer keeps most of its own colour", () => {
  assert.ok(floating.light.tint >= 0.6 && floating.dark.tint >= 0.7, JSON.stringify({ light: floating.light.tint, dark: floating.dark.tint }));
  // Thinner than this and the strongest light, not the tint, decides what text can be: at 0% the worst secondary text is 3.9:1.
  assert.ok(chrome.light.tint >= 0.3 && chrome.dark.tint >= 0.3, "glass chrome keeps at least 30% of its own colour");
  // The squeeze is what lets the tint go under what a plain blur needs: it maps the backdrop into a band.
  assert.ok(floating.light.squeeze(0) > 0.4 && floating.light.squeeze(1) === 1, "light: a black backdrop is lifted, a white one stays white");
  assert.ok(floating.dark.squeeze(1) < 0.5 && floating.dark.squeeze(0) === 0, "dark: a white backdrop is dimmed, a black one stays black");
});

// A filled button's label may be light or dark, so its press light is not modelled as a ground:
// it is held to the edge instead. The kit's buttons keep their label 8px in.
test("a filled button's press light stays within 5px of its edge", () => {
  assert.ok(filledBloomReach <= 5, `${filledBloomReach}px`);
});

for (const palette of PALETTES) {
  for (const mode of MODES as readonly Mode[]) {
    test(`palette "${palette.id}" ${mode}: text on glass reaches 4.5:1`, () => {
      assertGlassReadable(resolvedTokens(palette, mode), mode);
    });
  }
}

// A theme paints its own colours over a palette's. One that sets none (Liquid Glass itself)
// is the palettes above; one that refuses the material never shows it.
const HEX = /^#[0-9a-f]{6}$/i;
for (const theme of SHIPPED_THEMES) {
  const { doc } = parseThemeDoc(theme);
  if (!doc?.colors || doc.layout?.material === "none") continue;
  const compiled = compileTheme(doc);
  const palette = PALETTES.find((entry: { id: string }) => entry.id === (compiled.palette ?? DEFAULT_PALETTE));
  for (const mode of (compiled.base ? [compiled.base] : MODES) as readonly Mode[]) {
    test(`theme "${theme.name}" ${mode}: text on glass reaches 4.5:1 under the Liquid Glass surface`, () => {
      const own = Object.fromEntries(Object.entries(compiled.vars).filter(([, value]) => HEX.test(value)));
      assertGlassReadable({ ...resolvedTokens(palette, mode), ...own }, mode);
    });
  }
}

test("every shipped theme with colours is checked or refuses the material", () => {
  const coloured = SHIPPED_THEMES.filter((theme) => parseThemeDoc(theme).doc?.colors);
  assert.ok(coloured.length >= 20, `${coloured.length} themes with colours`);
  const refusing = coloured.filter((theme) => parseThemeDoc(theme).doc?.layout?.material === "none").map((theme) => theme.name);
  assert.ok(refusing.includes("High Contrast"));
});
