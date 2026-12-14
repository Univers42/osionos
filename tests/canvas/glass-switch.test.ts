// The Liquid Glass switch (packages/osionos-ui/src/glass, ruling S-1–S-22, 2026-12-14): the
// canvas may hide the CSS switch only while it shows the current state, it takes the CSS
// switch's own colours, and the vendored renderer keeps the patch that makes that knowable.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { leastContrast, type Mode, type Tokens, withoutComments } from "./glass-model.ts";
import { readAppFile } from "./tokens-css.ts";
import "./page-stub.ts";

const { computedToHex } = await import("../../packages/osionos-ui/src/glass/resolveColour.ts");
const { HANDED_ON, LIGHT, stepSpring } = await import("../../packages/osionos-ui/src/glass/vendor/engine.ts");
const { resolvedTokens } = await import("../../scripts/tokens/aliases.mjs");
const { MODES, PALETTES } = await import("../../scripts/tokens/palettes.mjs");
const { DEFAULT_PALETTE } = await import("../../src/shared/config/theme.ts");
const { compileTheme, parseThemeDoc } = await import("../../src/shared/config/themeDoc.ts");
const { SHIPPED_THEMES } = await import("../../src/shared/config/themes/index.ts");

const GLASS = "packages/osionos-ui/src/glass";

test("a computed colour becomes #rrggbb only when it is opaque sRGB", () => {
  assert.equal(computedToHex("rgb(37, 99, 235)"), "#2563eb");
  assert.equal(computedToHex("rgba(37, 99, 235, 1)"), "#2563eb");
  assert.equal(computedToHex("color(srgb 1 0.5 0)"), "#ff8000");
  assert.equal(computedToHex("color(srgb 1 0.5 0 / 100%)"), "#ff8000");
  assert.equal(computedToHex("rgba(37, 99, 235, 0.5)"), null, "a see-through colour is refused");
  assert.equal(computedToHex("color(srgb 1 0.5 0 / 0.4)"), null);
  assert.equal(computedToHex("color(display-p3 1 0 0)"), null, "another space is refused");
  assert.equal(computedToHex("var(--osio-accent)"), null);
  assert.equal(computedToHex(""), null);
});

test("the engine symbols lifted from the library: a spring settles on its target, the light and the handed-on set exist", () => {
  const spring = { x: 0, v: 0 };
  let steps = 0;
  while (stepSpring(spring, 1, { omega: 15, zeta: 0.7 }, 1 / 60) && steps < 600) steps += 1;
  assert.ok(steps > 5 && steps < 600, `settled after ${steps} frames`);
  assert.deepEqual(spring, { x: 1, v: 0 });
  assert.equal(stepSpring(spring, 1, { omega: 15, zeta: 0.7 }, 1 / 60), false, "a settled spring asks for no frame");
  assert.ok(LIGHT.strength > 0 && LIGHT.fade > 0);
  assert.ok(HANDED_ON instanceof WeakSet);
});

test("the vendored renderer keeps the painted patch: false on a lost context, a resize and an early present, true after a copy", () => {
  const runtime = readAppFile(`${GLASS}/vendor/runtime.ts`);
  assert.equal(runtime.match(/onPainted\?\.\(false\)/g)?.length, 3);
  assert.match(runtime, /webglcontextlost[\s\S]{0,400}v\.ctx\.clearRect\(0, 0, v\.devW, v\.devH\)\s*\n\s*v\.spec\(\)\.onPainted\?\.\(false\)/, "a lost context clears every canvas");
  assert.match(runtime, /v\.ctx\.drawImage\(glCanvas[^\n]*\n\s*v\.spec\(\)\.onPainted\?\.\(true\)/, "painted only once the frame is copied");
  assert.match(readFileSync(new URL(`../../${GLASS}/vendor/LICENSE`, import.meta.url), "utf8"), /^MIT License/);
});

test("the CSS switch gives way only under the material and only while the canvas shows the current state", () => {
  const controls = withoutComments(readAppFile("src/app/styles/liquid-glass-controls.css"));
  const hiding = [...controls.matchAll(/([^{}]+)\{[^}]*(?:visibility:\s*hidden|background-color:\s*transparent)[^}]*\}/g)].map(([, selector]) => selector.trim().replace(/\s+/g, " "));
  const on = ':root[data-material="liquid-glass"] button[role="switch"][aria-checked="true"][data-glass-painted="on"]';
  const off = ':root[data-material="liquid-glass"] button[role="switch"][aria-checked="false"][data-glass-painted="off"]';
  assert.deepEqual(hiding, [
    'button[role="switch"]:not([aria-checked="true"][data-glass-painted="on"], [aria-checked="false"][data-glass-painted="off"]) > canvas[data-glass-switch]',
    `${on}, ${off}`,
    `${on} > [data-toggle-knob], ${off} > [data-toggle-knob]`,
  ], "nothing else hides a switch or its canvas");
  const toggle = readAppFile("packages/osionos-ui/src/primitives/Toggle.tsx");
  assert.doesNotMatch(toggle, /data-glass-painted=/, "React never writes the mark, so it never overwrites the painter's");
  const painter = readAppFile("packages/osionos-ui/src/glass/GlassSwitchPaint.tsx");
  assert.match(painter, /onPainted\(painted\) \{\n\s*const next = painted && colours\.current !== null \? paintedFor\(drawnFor\.current\) : null;[\s\S]{0,120}markPainted\(canvasRef\.current\?\.parentElement, next\)/, "marked from the renderer's callback with the state it drew");
  assert.match(painter, /useLayoutEffect\(\(\) => \{\n\s*if \(shown\.current === null \|\| shown\.current === paintedFor\(checked\)\) return;\n\s*shown\.current = null;\n\s*markPainted\(canvasRef\.current\?\.parentElement, null\);/, "unmarked in the commit that changes the state");
  assert.match(painter, /const button = canvas\?\.parentElement;[\s\S]*unsubscribe\(\);\n\s*markPainted\(button, null\);/, "unmarked when the painter goes, on the button kept before React detaches the canvas");
  assert.match(toggle, /import\("\.\.\/glass\/GlassSwitchPaint"\)\.catch\(\(\) => \(\{ default: \(\) => null \}\)\)/, "a chunk that fails to load leaves the CSS switch");
});

// The glass switch's colours (liquid-glass-controls.css): the library's white knob on every
// accent, over an on track that is the accent dimmed until white reads 3:1 on it. Modelled
// below from the sheet's own numbers, in linear light as the sheet computes them.
//
// What this gives up (devil K-6): on a dark theme the CSS switch's dark knob read 6.65:1 to
// 7.31:1 on the light accent; the white knob reads 3.09:1 on the dimmed one. A user who asks for
// more contrast gets the CSS switch back (glassMaterial.ts PLAIN). The off track against its
// ground is the themes' --osio-toggle-off-bg, untouched here.
//
// Caveat: the rule is read out of the sheet with patterns, so one rewritten in another shape
// fails to match (a red test, never a silent pass), and the model is this file's arithmetic, not
// a browser's: tests/e2e/functional/glassSwitch.spec.mjs samples the drawn track.
const HEX = /^#[0-9a-f]{6}$/i;
const tokenSets: { name: string; tokens: Tokens }[] = PALETTES.flatMap((palette: { id: string }) => (MODES as readonly Mode[]).map((mode) => ({ name: `${palette.id} ${mode}`, tokens: resolvedTokens(palette, mode) })));
for (const theme of SHIPPED_THEMES) {
  const { doc } = parseThemeDoc(theme);
  if (!doc?.colors || doc.layout?.material === "none") continue;
  const compiled = compileTheme(doc);
  const palette = PALETTES.find((entry: { id: string }) => entry.id === (compiled.palette ?? DEFAULT_PALETTE));
  for (const mode of (compiled.base ? [compiled.base] : MODES) as readonly Mode[]) {
    const own = Object.fromEntries(Object.entries(compiled.vars).filter(([, value]) => HEX.test(value as string)));
    tokenSets.push({ name: `${theme.name} ${mode}`, tokens: { ...resolvedTokens(palette, mode), ...own } });
  }
}

interface SwitchRule {
  /** An accent whose every linear channel reaches this counts as pale. */
  paleFrom: number;
  slope: number;
  /** The most luminance the on track keeps under the white knob. */
  cap: number;
  weights: number[];
  /** How far below white the knob goes on a pale accent. */
  knobDrop: number;
}

const toLinear = (channel: number) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
const linearOf = (hex: string) => [1, 3, 5].map((at) => toLinear(Number.parseInt(hex.slice(at, at + 2), 16) / 255));

function readSwitchRule(sheet: string): SwitchRule {
  const number = String.raw`([\d.]+)`;
  const pale = new RegExp(String.raw`--lg-switch-pale: clamp\(0, \(min\(r, g, b\) - ${number}\) \* ${number}, 1\);`).exec(sheet);
  const dim = new RegExp(String.raw`--lg-switch-dim: max\(min\(1, ${number} / \(${number} \* r \+ ${number} \* g \+ ${number} \* b\)\), var\(--lg-switch-pale\)\);`).exec(sheet);
  const channel = (name: string) => String.raw`calc\(${name} \* var\(--lg-switch-dim\)\)`;
  const drop = String.raw`calc\(1 - ${number} \* var\(--lg-switch-pale\)\)`;
  const knob = new RegExp(String.raw`--lg-switch-knob: color\(from var\(--osio-accent\) srgb-linear ${drop} ${drop} ${drop}\);`).exec(sheet);
  assert.ok(pale && dim && knob, "the rule keeps the shape this test reads");
  assert.match(sheet, new RegExp(String.raw`--lg-switch-on: color\(from var\(--osio-accent\) srgb-linear ${channel("r")} ${channel("g")} ${channel("b")}\);`), "the on track is the accent, dimmed");
  assert.deepEqual(new Set(knob.slice(1)).size, 1, "the knob is a grey");
  return { paleFrom: Number(pale[1]), slope: Number(pale[2]), cap: Number(dim[1]), weights: dim.slice(2, 5).map(Number), knobDrop: Number(knob[1]) };
}

/** What the sheet's rule makes of one accent (linear channels): the knob-on-track contrast. */
function switchContrast(rule: SwitchRule, accent: number[]): { pale: number; contrast: number } {
  const luminance = (rgb: number[]) => rgb.reduce((sum, channel, at) => sum + channel * rule.weights[at], 0);
  const pale = Math.min(1, Math.max(0, (Math.min(...accent) - rule.paleFrom) * rule.slope));
  const dim = Math.max(Math.min(1, rule.cap / luminance(accent)), pale);
  const track = luminance(accent.map((channel) => channel * dim));
  const knob = 1 - rule.knobDrop * pale;
  return { pale, contrast: (Math.max(track, knob) + 0.05) / (Math.min(track, knob) + 0.05) };
}

test("the glass switch's knob reads 3:1 on its track for every accent: white on the dimmed accent, dark on one as light as white (K-6)", () => {
  const paint = readAppFile(`${GLASS}/GlassSwitchPaint.tsx`);
  for (const token of ["--osio-toggle-off-bg", "--lg-switch-on", "--lg-switch-knob", "--lg-switch-knob-edge"]) assert.ok(paint.includes(`var(${token}`), token);
  assert.ok(readAppFile("packages/osionos-ui/src/primitives/Toggle.tsx").includes("var(--lg-switch-on, var(--osio-accent))"), "the CSS switch in the library's shape takes the same track");
  const sheet = withoutComments(readAppFile("src/app/styles/liquid-glass-controls.css"));
  const rule = readSwitchRule(sheet);
  assert.deepEqual(rule.weights, [0.2126, 0.7152, 0.0722], "relative luminance, as WCAG weighs it");

  const accents = tokenSets.map(({ name, tokens }) => ({ name, accent: tokens["--osio-accent"], fg: tokens["--osio-accent-fg"] }));
  const generated = [...readAppFile("src/app/styles/accents.generated.css").matchAll(/data-accent="(\w+)"\]\[data-theme="(\w+)"\][^{]*\{\s*--osio-a-solid: (#[0-9A-F]{6});[^}]*--osio-a-fg: (#[0-9A-F]{6});/gi)];
  for (const [, accent, theme, solid, fg] of generated) accents.push({ name: `accent ${accent} ${theme}`, accent: solid, fg });
  assert.ok(tokenSets.length >= 40 && generated.length >= 14, `${tokenSets.length} token sets, ${generated.length} accent sets`);

  const dark: string[] = [];
  for (const { name, accent, fg } of accents) {
    const { pale, contrast } = switchContrast(rule, linearOf(accent));
    assert.ok(contrast >= 3, `${name}: knob on the track of ${accent} ${contrast.toFixed(2)}:1`);
    if (pale === 1) dark.push(name);
    // The first rule, for a browser that reads no relative colour: the pair the CSS switch ships.
    const { ratio } = leastContrast(fg, [accent]);
    assert.ok(ratio >= 4.5, `${name}: ${fg} on ${accent} ${ratio.toFixed(2)}:1 without relative colours`);
  }
  assert.deepEqual(dark, ["mono dark"], "the one accent as light as white");
  assert.match(sheet, /--lg-switch-on: var\(--osio-accent\);\s*--lg-switch-knob: var\(--osio-accent-fg\);/, "the shipped pair where relative colours are not read");

  // Any colour a user can pick: no 8-bit channel lands on the step between the two knobs, and
  // the grid holds 3:1 throughout.
  const levels = Array.from({ length: 256 }, (_, level) => toLinear(level / 255));
  for (const level of levels) assert.ok([0, 1].includes(switchContrast(rule, [level, level, level]).pale), `channel ${level} sits on the step`);
  let least = Infinity;
  for (let r = 0; r < 256; r += 5) for (let g = 0; g < 256; g += 5) for (let b = 0; b < 256; b += 5) least = Math.min(least, switchContrast(rule, [levels[r], levels[g], levels[b]]).contrast);
  assert.ok(least >= 3, `the least over the grid is ${least.toFixed(3)}:1`);
});
