// The vendored liquid-glass engine (packages/osionos-ui/src/glass/vendor/kit) and its wrapper:
// each osionos patch is still there, nothing injects a stylesheet, and the wrapper keeps the
// ruling's limits ("glass kit 2", 2026-12-14, G2-3 to G2-10).
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

import { blend, chromeGrounds, floatingGrounds, leastContrast } from "./glass-model.ts";
import { tokenSets } from "./glass-token-sets.ts";
import { readAppFile } from "./tokens-css.ts";

const GLASS = "packages/osionos-ui/src/glass";
const KIT = `${GLASS}/vendor/kit`;
const kitFiles = readdirSync(new URL(`../../${KIT}/`, import.meta.url)).filter((name) => /\.tsx?$/.test(name));
const layer = readAppFile(`${KIT}/glass-layer.tsx`);
const engine = readAppFile(`${KIT}/engine.ts`);
const sheet = readAppFile("src/app/styles/liquid-glass-controls.css");
// Caveat: a text strip, so it also eats a `//` inside a string (a URL). Good enough to keep the
// patches' own notes out of a match; never use it to prove what the code does at run time.
const code = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");

test("every vendored file names its origin and licence, and the record lists the patches", () => {
  assert.deepEqual(kitFiles.sort(), ["dom-snapshot.ts", "engine.ts", "glass-layer.tsx", "glass-popup.tsx"]);
  for (const name of kitFiles) {
    assert.match(readAppFile(`${KIT}/${name}`).slice(0, 200), /Vendored from github\.com\/Univers42\/liquid-glass at 4fe6b2c \(MIT, see \.\.\/LICENSE\)/, name);
  }
  assert.match(readFileSync(new URL(`../../${GLASS}/vendor/LICENSE`, import.meta.url), "utf8"), /^MIT License/);
  const record = readAppFile(`${KIT}/VENDOR.md`);
  assert.match(record, /commit `4fe6b2c`/);
  for (const patch of ["P1", "P2", "P3", "P4", "P5", "P6", "P7", "P8", "P9", "P10"]) assert.match(record, new RegExp(`\\*\\*${patch},`), `${patch} is recorded`);
});

test("P1: the layer marks the host while it reads its fill, and the gloss steps aside for that read", () => {
  assert.match(layer, /if \(had\) delete host\.dataset\.glassReady\n[\s\S]{0,300}host\.dataset\.glassSampling = ''\n\s*const st = getComputedStyle\(host\)/, "marked before the read");
  assert.match(layer, /delete host\.dataset\.glassSampling\n\s*if \(had\) \{\n\s*host\.dataset\.glassReady = ''/, "unmarked after it, before the glass is put back");
  assert.match(sheet, /\[data-osio-button\]:is\([^\n]*\):not\(\[data-glass-ready\], \[data-glass-sampling\]\),\n/, "the Button's gloss gives way to the read and to the glass");
});

test("P2: no vendored file renders a stylesheet, and the material sheet carries the rules the glass relies on", () => {
  for (const name of kitFiles) {
    const rendered = code(readAppFile(`${KIT}/${name}`)).replace(/`[^`]*`/g, "");
    assert.doesNotMatch(rendered, /<style\b|GlassStyles|createElement\(\s*['"]style['"]|adoptedStyleSheets|insertRule/, `${name} injects no style`);
  }
  assert.match(sheet, /@layer components \{\n\s*:root\[data-material="liquid-glass"\] :where\(\[data-glass-host\]\) \{\n\s*position: relative;\n\s*isolation: isolate;/);
  assert.match(sheet, /\[data-glass-host\]\[data-glass-ready\] \{\n\s*background: transparent !important;\n\s*border-color: transparent !important;\n\s*box-shadow: none !important;\n\}/);
});

test("P3: the wrapper turns the pull, the swell, the cursor light and the drop shadow off", () => {
  const body = readAppFile(`${GLASS}/GlassBody.tsx`);
  assert.match(body, /<Layer material=\{material\} pull=\{false\} swell=\{false\} optics=\{OPTICS\} disabled=\{disabled\} \/>/);
  assert.match(body, /const OPTICS = \{ cursorLight: false, shadow: 0 \} as const;/);
});

test("P4: glass buttons never melt into each other", () => {
  assert.match(code(engine), /export const COHESION = \{\s*on: false,/);
});

test("P5: a lost context leaves the engine null, so no second engine adds the window listeners again", () => {
  const lost = /glCanvas\.addEventListener\('webglcontextlost', \(\) => \{([\s\S]*?)\n {2}\}\)/.exec(code(engine))?.[1] ?? "";
  assert.match(lost, /engine = null\s*$/);
  assert.doesNotMatch(code(engine), /engine = undefined/);
  assert.match(engine, /if \(engine === undefined\) engine = createEngine\(\)/, "the engine is built only while none was ever built");
});

test("P6: the light of a press falls only where the host's text is darker than its fill", () => {
  assert.match(code(layer), /textIsDarker = relativeLuminance\(engine\.resolveColor\(st\.color\)\) < relativeLuminance\(next\)/, "decided where the fill is sampled");
  assert.match(code(layer), /pointerLight: textIsDarker,/);
  assert.doesNotMatch(code(layer), /pointerLight: true/);
});

// Caveat: the model mixes a Button's flat fill towards white by the engine's LIGHT strength, the
// most a press brings under the pointer. It is not the drawn glass (its bevel, its rim), and it
// leaves out the hover fill.
test("P6: the library's own press light takes light labels under 4.5:1, and under the rule no label loses contrast to a press", () => {
  const strength = { light: Number(/\n {2}strength: ([\d.]+),/.exec(engine)?.[1]), dark: Number(/\n {2}strengthDark: ([\d.]+),/.exec(engine)?.[1]) };
  assert.ok(strength.light > 0 && strength.dark > 0, "the engine's LIGHT strengths are read");
  const tones = { default: ["--osio-bg-surface", "--osio-fg-default"], primary: ["--osio-accent", "--osio-accent-fg"], danger: ["--osio-danger", "--osio-danger-fg"] };
  const luminanceRank = (colour: string) => leastContrast(colour, ["#000000"]).ratio;
  const fell: { where: string; mode: string; tone: string; lit: number }[] = [];
  for (const { name, mode, tokens } of tokenSets) {
    for (const [tone, [fillToken, textToken]] of Object.entries(tones)) {
      const [fill, text] = [tokens[fillToken], tokens[textToken]];
      const rest = leastContrast(text, [fill]).ratio;
      const lit = leastContrast(text, [blend("#ffffff", strength[mode], fill)]).ratio;
      const textIsDarker = luminanceRank(text) < luminanceRank(fill);
      if (rest >= 4.5 && lit < 4.5) fell.push({ where: `${name} ${tone}, ${rest.toFixed(2)}:1 at rest`, mode, tone, lit });
      const held = textIsDarker ? lit : rest;
      assert.ok(held >= rest, `${name} ${tone}: ${rest.toFixed(2)}:1 at rest, ${held.toFixed(2)}:1 held`);
    }
  }
  assert.ok(fell.length > 0, "the model sees what the rule prevents");
  const count = (tone: string, mode: string) => `${fell.filter((row) => row.tone === tone && row.mode === mode).length} of ${tokenSets.filter((set) => set.mode === mode).length}`;
  const worst = fell.toSorted((a, b) => a.lit - b.lit)[0];
  console.log(`upstream's light, labels falling under 4.5:1: primary light ${count("primary", "light")}, danger light ${count("danger", "light")}, default dark ${count("default", "dark")}; worst ${worst.lit.toFixed(2)}:1 (${worst.where})`);
});

test("the wrapper mounts a layer near the viewport only, caps the layers, and survives a chunk that fails to load", () => {
  const body = readAppFile(`${GLASS}/GlassBody.tsx`);
  assert.match(body, /export const MAX_LAYERS = 24;/);
  assert.match(body, /near && layers >= MAX_LAYERS/, "the 25th host is refused");
  assert.match(body, /observer \?\?= new IntersectionObserver\([\s\S]{0,200}\{ rootMargin: NEAR \}/, "one observer for every host, with a margin around the viewport");
  assert.match(body, /import\("\.\/vendor\/kit\/glass-layer"\)\.then\(\s*\(kit\) => \(\{ default: kit\.GlassLayer \}\),\s*\(\) => \(\{ default: NoLayer \}\),?\s*\)/, "a chunk that fails to load paints nothing");
});

test("only the wrapper imports the kit, and Button reaches the glass through a slot outside glass/", () => {
  const button = readAppFile("packages/osionos-ui/src/atoms/Button.tsx");
  assert.doesNotMatch(button, /\/glass\//, "the files frame bundles Button (vite.editor.config.ts)");
  assert.match(button, /React\.useContext\(GlassBodySlot\)/);
  assert.match(readAppFile(`${GLASS}/GlassBodyProvider.tsx`), /value=\{refract \? renderGlassBody : null\}/);
});

// Caveat: the model's grounds (glass-model.ts), not a browser's pixels; glassButton.spec.mjs reads
// the drawn outline on one theme. The Button's own fill is not a ground: the outline stands 1 px
// off the Button, on whatever the Button sits on.
test("G2-17: a glass Button's focus outline stands 3:1 off every ground a Button sits on, in every theme", () => {
  const share = Number(/\[data-glass-host\]\[data-glass-ready\]:focus-visible \{\s*outline-color: color-mix\(in srgb, var\(--osio-fg-default\) (\d+)%, transparent\);/.exec(sheet)?.[1]) / 100;
  assert.ok(share > 0 && share <= 1, "the outline rule is there");
  assert.ok(tokenSets.length >= 40, `${tokenSets.length} token sets`);
  let worst = { ratio: Infinity, where: "" };
  for (const { name, mode, tokens } of tokenSets) {
    const solid = ["--osio-bg-page", "--osio-bg-surface", "--osio-bg-panel", "--osio-bg-subtle"].map((token) => tokens[token]).filter(Boolean);
    for (const ground of [...solid, ...chromeGrounds(tokens, mode), ...floatingGrounds(tokens, mode)]) {
      const { ratio } = leastContrast(blend(tokens["--osio-fg-default"], share, ground), [ground]);
      if (ratio < worst.ratio) worst = { ratio, where: `${name} on ${ground}` };
    }
  }
  assert.ok(worst.ratio >= 3, `${worst.ratio.toFixed(2)}:1, ${worst.where}`);
  console.log(`outline at ${share * 100}%: least ${worst.ratio.toFixed(2)}:1 (${worst.where})`);
});
