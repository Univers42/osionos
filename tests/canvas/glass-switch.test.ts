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

// Same colours as the CSS switch, so the glass changes no contrast but the knob's; the knob is
// the accent's own foreground. Caveat: the off track against its ground and against the knob
// is under 3:1 on 20 palettes/themes already with the CSS switch; that is the themes'
// --osio-toggle-off-bg, untouched here.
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

test("the glass switch paints the CSS switch's colours, and its knob reads 4.5:1 on the accent everywhere", () => {
  const paint = readAppFile(`${GLASS}/GlassSwitchPaint.tsx`);
  for (const token of ["--osio-toggle-off-bg", "--osio-accent", "--osio-accent-fg"]) assert.ok(paint.includes(`var(${token})`), token);
  assert.ok(!/#[0-9a-f]{6}/i.test(paint), "no colour of its own");
  assert.ok(tokenSets.length >= 40, `${tokenSets.length} sets`);
  for (const { name, tokens } of tokenSets) {
    const { ratio } = leastContrast(tokens["--osio-accent-fg"], [tokens["--osio-accent"]]);
    assert.ok(ratio >= 4.5, `${name}: knob on the accent ${ratio.toFixed(2)}:1`);
  }
});
