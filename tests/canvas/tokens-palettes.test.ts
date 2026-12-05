// The app's colours are generated from a few seeds per palette. These tests
// hold the generator to what makes that safe: every palette is complete in both
// modes, every text/background pair is readable, and the committed stylesheet
// is exactly what the seeds produce.

import assert from "node:assert/strict";
import test from "node:test";

import { ALIASES, resolvedTokens, resolveTokens } from "../../scripts/tokens/aliases.mjs";
import { CONTRAST_PAIRS, contrastFailures } from "../../scripts/tokens/contrast.mjs";
import { MODES, PALETTES } from "../../scripts/tokens/palettes.mjs";
import { contrastRatio } from "../../scripts/tokens/oklch.mjs";
import { modeTokens } from "../../scripts/tokens/ramps.mjs";
import { GENERATED_STYLESHEET, renderStylesheet } from "../../scripts/tokens/stylesheet.mjs";
import { compileThemeDoc } from "../../scripts/tokens/themeCompile.mjs";
import { malformedTokens } from "../../scripts/tokens/validity.mjs";
import { AMBER_HUE, GREEN_HUE, hueOfHex, withinHue } from "./hue-ranges.ts";
import { readAppFile } from "./tokens-css.ts";

const LITERAL_COLOUR = /^(#[0-9A-F]{6}|rgba\(\d+, \d+, \d+, (0|1|0\.\d+)\))$/;
// The one generated token that is channels, not a colour: shadows are written rgb(var(--osio-shadow-rgb) / alpha).
const CHANNELS = /^\d{1,3} \d{1,3} \d{1,3}$/;

const defaultPalette = PALETTES[0];
const resolved = (mode: string) => resolvedTokens(defaultPalette, mode);
const levelOf = (palette: { contrast?: string }) => palette.contrast ?? "AA";

for (const palette of PALETTES) {
  test(`palette "${palette.id}" defines the same tokens in light and dark`, () => {
    const [light, dark] = MODES.map((mode: string) => Object.keys(modeTokens(palette, mode)));
    assert.deepEqual(light, dark);
    assert.ok(light.length > 0);
  });

  for (const mode of MODES) {
    test(`palette "${palette.id}" ${mode}: every token resolves to a literal colour`, () => {
      const tokens = resolvedTokens(palette, mode);
      for (const name of [...Object.keys(modeTokens(palette, mode)), ...Object.keys(ALIASES)]) {
        const expected = name === "--osio-shadow-rgb" ? CHANNELS : LITERAL_COLOUR;
        assert.match(tokens[name] ?? "", expected, `${name} resolved to "${tokens[name]}"`);
      }
      assert.deepEqual(malformedTokens(tokens), []);
    });

    test(`palette "${palette.id}" ${mode}: every text and background pair passes WCAG ${levelOf(palette)}`, () => {
      assert.deepEqual(contrastFailures(resolvedTokens(palette, mode), { level: levelOf(palette) }), []);
    });

    test(`palette "${palette.id}" ${mode}: the graph's selection ring is the accent`, () => {
      const tokens = resolvedTokens(palette, mode);
      assert.equal(tokens["--osio-graph-select"], tokens["--osio-accent"]);
    });
  }
}

test("the contrast gate reports a pair that falls below its ratio", () => {
  const tokens = resolved("light");
  const unreadable = { ...tokens, "--osio-fg-muted": tokens["--osio-bg-surface"] };
  const failures: { text: string; background: string; ratio: number; required: number }[] = contrastFailures(unreadable);
  assert.ok(failures.every((failure) => failure.text === "--osio-fg-muted"));
  assert.deepEqual(
    failures.find((failure) => failure.background === "--osio-bg-surface"),
    { text: "--osio-fg-muted", background: "--osio-bg-surface", ratio: 1, required: 4.5 },
  );
});

test("the contrast gate refuses a pair that names a token nothing defines", () => {
  const tokens = resolved("light");
  const { "--osio-fg-default": _removed, ...withoutInk } = tokens;
  assert.throws(() => contrastFailures(withoutInk), /--osio-fg-default/);
});

test("every contrast pair asks for at least the AA ratio for text", () => {
  assert.ok(CONTRAST_PAIRS.length > 0);
  for (const pair of CONTRAST_PAIRS) assert.ok(pair.ratio >= 4.5, `${pair.text} on ${pair.background}`);
});

test("the default accent is the approved cobalt", () => {
  assert.equal(resolved("light")["--osio-accent"], "#1F5BC4");
});

// A pinned Update colour would keep the top-bar button on the palette's own hue
// whichever accent is chosen: the pins must not name it.
for (const palette of PALETTES) {
  for (const mode of MODES) {
    test(`palette "${palette.id}" ${mode}: Update and links follow the accent`, () => {
      const tokens = resolvedTokens(palette, mode);
      assert.equal(tokens["--osio-update"], tokens["--osio-accent"]);
      assert.equal(tokens["--osio-update-hover"], tokens["--osio-accent-hover"]);
      assert.equal(tokens["--osio-update-fg"], tokens["--osio-accent-fg"]);
      assert.equal(tokens["--osio-link"], tokens["--osio-accent-text"]);
      assert.equal(tokens["--osio-graph-select"], tokens["--osio-accent"]);
    });
  }
}

// A menu paints its panel with the raised colour and its highlighted row with
// the muted one: if the two meet, the highlight disappears.
test("a menu's highlighted row is a different colour from the menu", () => {
  for (const mode of MODES) {
    const tokens = resolved(mode);
    assert.notEqual(tokens["--osio-bg-elevated"], tokens["--osio-bg-muted"], mode);
  }
});

test("the committed stylesheet is what the seeds generate", () => {
  assert.equal(readAppFile(GENERATED_STYLESHEET), renderStylesheet());
});

// Two definitions of one token are settled by source order, silently: the
// hand-written value could win over the generated one, or lose, with no error.
test("global.css does not define a token the generator owns", () => {
  const generated = new Set([...Object.keys(modeTokens(defaultPalette, "light")), ...Object.keys(ALIASES)]);
  const css = readAppFile("src/app/styles/global.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const duplicated = new Set<string>();
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const [, name] of body.matchAll(/(--osio-[a-z0-9-]+)\s*:/g)) {
      if (generated.has(name)) duplicated.add(name);
    }
  }
  assert.deepEqual([...duplicated], []);
  assert.doesNotMatch(css, /data-palette/, "no palette is hand-written any more");
});

test("the colours kept outside the stylesheet match the generated palette", () => {
  // Both metas and the manifest carry ASAP's canvas, not the warm palette's: ASAP is the look of
  // everybody without a choice, and it is dark even on a light-mode system (default-look.test.ts).
  const asap = compileThemeDoc(JSON.parse(readAppFile("src/shared/config/themes/asap.json"))).vars["--osio-bg-canvas"];
  assert.match(asap, /^#[0-9a-f]{6}$/i);
  const html = readAppFile("index.html");
  for (const scheme of ["light", "dark"]) {
    assert.ok(html.includes(`content="${asap}" media="(prefers-color-scheme: ${scheme})"`), `${scheme} theme-color`);
  }
  const manifest = JSON.parse(readAppFile("public/manifest.webmanifest"));
  assert.equal(manifest.background_color.toLowerCase(), asap.toLowerCase());
  assert.equal(manifest.theme_color.toLowerCase(), asap.toLowerCase());
  // The mark is no longer a palette colour: it carries the brand's own gradient (public/favicon.svg,
  // pinned by brand.test.ts), and the sign-in screen draws that same file through BrandMark.
  assert.ok(readAppFile("src/features/auth/ui/Portal.tsx").includes("<BrandMark"), "sign-in brand mark");
});

// Muted and subtle text are two tiers: when they are the same colour, a caption and a
// placeholder look alike and the hierarchy is gone. 1.14 is just under Calm's dark step
// (1.147, muted over subtle); the tiers had collapsed to 1.001-1.003 in Solarized, Rosé
// Pine and Nord dark, and to 1.03-1.09 in Calm, Ember and Maximal light.
const MIN_TEXT_TIER_STEP = 1.14;

for (const palette of PALETTES) {
  for (const mode of MODES) {
    test(`palette "${palette.id}" ${mode}: muted text is a visible step from subtle text, and the stronger of the two`, () => {
      const tokens = resolvedTokens(palette, mode);
      const surface = tokens["--osio-bg-surface"];
      const step = contrastRatio(tokens["--osio-fg-muted"], tokens["--osio-fg-subtle"]);
      assert.ok(step >= MIN_TEXT_TIER_STEP, `muted and subtle differ by only ${step.toFixed(3)}`);
      assert.ok(contrastRatio(tokens["--osio-fg-muted"], surface) > contrastRatio(tokens["--osio-fg-subtle"], surface));
    });
  }
}

for (const palette of PALETTES) {
  for (const mode of MODES) {
    test(`palette "${palette.id}" ${mode}: success reads green and warning reads amber`, () => {
      const tokens = resolvedTokens(palette, mode);
      assert.ok(withinHue(hueOfHex(tokens["--osio-success"]), GREEN_HUE), `success ${tokens["--osio-success"]}`);
      assert.ok(withinHue(hueOfHex(tokens["--osio-warning"]), AMBER_HUE), `warning ${tokens["--osio-warning"]}`);
    });
  }
}
