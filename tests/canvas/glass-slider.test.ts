// The Liquid Glass slider (packages/osionos-ui/src/glass/GlassSliderPaint.tsx, primitives/
// RangeInput.tsx; ruling "glass kit 3", G3-14 to G3-22): the native input keeps the behaviour and
// the paint only listens, the fill stands off the track, the files frame and the editor keep the
// CSS slider, and the library's behaviour dependency is not taken.
//
// Caveat: the source checks are text patterns, so they prove what the files say, not what a
// browser does; tests/e2e/functional/glassSlider.spec.mjs drives the real input. The contrast is
// this file's arithmetic on the sheet's numbers, not the drawn track.

import assert from "node:assert/strict";
import test from "node:test";

import { leastContrast, withoutComments } from "./glass-model.ts";
import { tokenSets } from "./glass-token-sets.ts";
import { readAppFile } from "./tokens-css.ts";

const paint = readAppFile("packages/osionos-ui/src/glass/GlassSliderPaint.tsx");
const range = readAppFile("packages/osionos-ui/src/primitives/RangeInput.tsx");
const code = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");

test("G3-14: the paint is hidden from assistive tech, takes no pointer, and never writes the input", () => {
  assert.match(paint, /aria-hidden="true"/);
  assert.match(paint, /className="pointer-events-none absolute -z-1"/);
  assert.doesNotMatch(code(paint), /\.value\s*=|dispatchEvent|setPointerCapture|preventDefault/, "it only listens");
  assert.match(code(paint), /input\.addEventListener\("pointerdown", down\)/, "the press is heard from the input");
  assert.match(range, /type="range"/);
  assert.match(range, /onChange=\{\(event\) => onValueChange\(Number\(event\.target\.value\)\)\}/, "the value is the input's own");
  assert.match(range, /import\("\.\.\/glass\/GlassSliderPaint"\)\.catch\(\(\) => \(\{ default: \(\) => null \}\)\)/, "a chunk that fails to load leaves the CSS slider");
});

test("G3-19: the lens is held small under reduced motion, the app's or the OS's, and in the files edition", () => {
  const material = readAppFile("packages/osionos-ui/src/glass/glassMaterial.ts");
  assert.match(material, /dataset\.motion === "reduce" \|\| dataset\.osioFilesFrames !== undefined \|\| \(dataset\.motion !== "full" && window\.matchMedia\(REDUCED_MOTION\)\.matches\)/);
  assert.match(material, /attributeFilter: \[[^\]]*"data-motion", "data-osio-files-frames"/, "the shared observer hears both");
  assert.match(paint, /const scale = smallLens \? SMALL_LENS : 1;/);
  assert.match(paint, /export const SMALL_LENS = REST\.h \/ LENS\.h;/, "no taller than the thumb at rest");
});

test("G3-21, G3-22: the editor's slider stays CSS, and nothing takes the library's behaviour dependency", () => {
  assert.doesNotMatch(readAppFile("src/features/block-editor/ui/media/MediaSettingsBar.tsx"), /RangeInput/);
  assert.doesNotMatch(paint + range, /@ui-sdk|GlassCounter/);
});

// The fill is the switch's on track (liquid-glass-controls.css): the accent with every linear
// channel scaled until its luminance is at most `cap`, unless the accent is as light as white.
function fillOf(accent: string, cap: number): string {
  const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
  const linear = [1, 3, 5].map((at) => toLinear(Number.parseInt(accent.slice(at, at + 2), 16) / 255));
  const luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  const dim = Math.min(...linear) >= 0.8 ? 1 : Math.min(1, cap / luminance);
  return `#${linear.map((c) => Math.round(Math.min(1, toGamma(c * dim)) * 255).toString(16).padStart(2, "0")).join("")}`;
}

test("G3-18: the filled part stands 3:1 off the rest of the track wherever the theme's accent stands 3:1 off its own ground", () => {
  const sheet = withoutComments(readAppFile("src/app/styles/liquid-glass-controls.css"));
  const cap = Number(/--lg-switch-dim: max\(min\(1, ([\d.]+) \//.exec(sheet)?.[1]);
  assert.ok(cap > 0, "the switch's dimming rule is read");
  assert.match(paint, /track: "var\(--osio-bg-subtle\)",\n\s*accent: srgb\("var\(--lg-switch-on\)"\)/);
  const weakAccent: string[] = [];
  let least = { ratio: Infinity, where: "" };
  for (const { name, tokens } of tokenSets) {
    const accent = tokens["--osio-accent"];
    if (leastContrast(accent, [tokens["--osio-bg-surface"]]).ratio < 3) {
      weakAccent.push(name);
      continue;
    }
    const { ratio } = leastContrast(fillOf(accent, cap), [tokens["--osio-bg-subtle"]]);
    if (ratio < least.ratio) least = { ratio, where: name };
  }
  assert.ok(least.ratio >= 3, `${least.ratio.toFixed(2)}:1, ${least.where}`);
  // A theme whose accent is under 3:1 on its own ground fails every accent mark it draws, not only
  // this one; it is a defect of that theme (https://github.com/Univers42/osionos/issues/353) and is
  // listed here so a new one cannot slip in.
  assert.deepEqual(weakAccent, ["ASAP dark"]);
  console.log(`slider fill off its track: least ${least.ratio.toFixed(2)}:1 (${least.where}); accents under 3:1 on their own ground: ${weakAccent.join(", ")}`);
});
