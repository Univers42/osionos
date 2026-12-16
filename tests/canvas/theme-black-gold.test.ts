/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   theme-black-gold.test.ts                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Graphite Compact is the pure-black-and-gold premium theme: every text tone it
// defines reads at AA on every surface it sits on, its syntax reads on the code
// ground, its block tints read on their own wash and on the page, and the gold
// backdrop it lights stays soft enough that text straight on the canvas keeps AA.
// Also holds the generic backdrop field (canvas-backdrop, kind image) any theme
// may set: gradients and none pass, a resource or a var() does not. The backdrop
// wins in liquid glass too: the compiler mirrors it into --osio-glass-lights,
// whose fallback is pinned here as exactly the material's own four corner lights,
// and glass chrome and the panel header keep AA over the backdrop's own grounds.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { mixHex } from "../../scripts/tokens/oklch.mjs";
import { CODE_CONTRAST_PAIRS, CONTRAST_PAIRS, contrastRatio, parseHexColor } from "../../src/shared/config/themeContrast.ts";
import { checkTokenValue, compileTheme, parseThemeDoc } from "../../src/shared/config/themeDoc.ts";
import { SHIPPED_THEMES } from "../../src/shared/config/themes/index.ts";
import { blend, chromeOver, glassText, grain, leastContrast, panelText } from "./glass-model.ts";

const AA = 4.5;
const raw = JSON.parse(readFileSync(new URL("../../src/shared/config/themes/graphite-compact.json", import.meta.url), "utf8")) as Record<string, unknown>;
const { doc, issues } = parseThemeDoc(raw);
const colors = doc?.colors ?? {};
const surfaces = ["bg-canvas", "bg-page", "bg-panel", "bg-surface", "bg-elevated", "bg-subtle", "bg-hover", "bg-muted"];
const textTones = ["fg-strong", "fg-default", "fg-muted", "fg-subtle", "accent-text", "link"];

function ratio(fg: string, bg: string): number {
  const front = parseHexColor(fg);
  const back = parseHexColor(bg);
  assert.ok(front && back, `${fg} on ${bg} are hex`);
  return contrastRatio(front, back);
}

/** The first #rrggbbaa in a backdrop value, as channels and alpha; null when there is none. */
function firstHex8(value: string): { rgb: [number, number, number]; alpha: number } | null {
  const match = /#([0-9a-f]{8})\b/i.exec(value);
  if (!match) return null;
  const digits = match[1];
  const rgb = [0, 2, 4].map((at) => Number.parseInt(digits.slice(at, at + 2), 16)) as [number, number, number];
  return { rgb, alpha: Number.parseInt(digits.slice(6, 8), 16) / 255 };
}

test("Graphite Compact parses clean, ships, and keeps its compact layout", () => {
  assert.deepEqual(issues.filter((issue) => issue.severity === "error"), []);
  assert.ok(SHIPPED_THEMES.some((theme) => theme.name === "Graphite Compact"));
  assert.equal(doc?.name, "Graphite Compact");
  assert.equal(doc?.base, "dark");
  assert.ok(doc?.layout?.["control-h-md"] && doc?.layout?.radius, "keeps the compact control height and radius");
});

test("every text tone reads at AA on every surface the theme paints", () => {
  for (const fg of textTones) {
    for (const bg of surfaces) {
      assert.ok(ratio(colors[fg], colors[bg]) >= AA, `${fg} on ${bg} is ${ratio(colors[fg], colors[bg]).toFixed(2)}`);
    }
  }
});

test("the watched text pairs and the code pairs are AA on the theme's own values", () => {
  for (const [fg, bg] of [...CONTRAST_PAIRS, ...CODE_CONTRAST_PAIRS]) {
    if (colors[fg] === undefined || colors[bg] === undefined) continue;
    assert.ok(ratio(colors[fg], colors[bg]) >= AA, `${fg} on ${bg} is ${ratio(colors[fg], colors[bg]).toFixed(2)}`);
  }
});

test("every syntax token reads at AA on the code ground", () => {
  for (const [key, value] of Object.entries(colors)) {
    if (!key.startsWith("syntax-")) continue;
    assert.ok(ratio(value, colors["code-bg"]) >= AA, `${key} on code-bg is ${ratio(value, colors["code-bg"]).toFixed(2)}`);
  }
});

test("block tints read on their background, their chip washes and the page", () => {
  for (const tint of ["gray", "brown", "orange", "yellow", "green", "blue", "purple", "pink", "red"]) {
    const fg = colors[`block-tint-${tint}-fg`];
    const bg = colors[`block-tint-${tint}-bg`];
    for (const ground of [bg, mixHex(bg, fg, 10), mixHex(bg, fg, 18), colors["bg-page"], colors["bg-surface"]]) {
      assert.ok(ratio(fg, ground) >= AA, `${tint} fg on ${ground} is ${ratio(fg, ground).toFixed(2)}`);
    }
  }
});

test("selection and tooltip text read on their fills", () => {
  assert.ok(ratio(colors["selection-fg"], colors["selection-bg"]) >= AA);
  assert.ok(ratio(colors["tooltip-fg"], colors["tooltip-bg"]) >= AA);
});

test("the gold backdrop stays soft enough that canvas text keeps AA", () => {
  const backdrop = doc?.layout?.["canvas-backdrop"] ?? "";
  assert.match(backdrop, /gradient/, "the theme lights a gradient backdrop");
  assert.doesNotMatch(backdrop, /url\(/, "a static gradient, no resource");
  const glow = firstHex8(backdrop);
  assert.ok(glow, "the backdrop peaks at a hex colour with alpha");
  const canvas = parseHexColor(colors["bg-canvas"]);
  assert.ok(canvas);
  const lit = canvas.map((channel, i) => glow.rgb[i] * glow.alpha + channel * (1 - glow.alpha)) as [number, number, number];
  for (const fg of ["fg-default", "fg-muted", "fg-subtle"]) {
    const front = parseHexColor(colors[fg]);
    assert.ok(front);
    assert.ok(contrastRatio(front, lit) >= AA, `${fg} on the lit canvas is ${contrastRatio(front, lit).toFixed(2)}`);
  }
});

test("the backdrop field is generic: any theme may set a gradient or none", () => {
  const gradient = "radial-gradient(60% 50% at 50% 0%, #d8a94224, transparent 70%)";
  for (const value of ["none", gradient, "linear-gradient(135deg, #000, #111)", `${gradient}, ${gradient}`]) {
    assert.equal(checkTokenValue("image", value), null, `image should accept ${value}`);
  }
  for (const value of ["url(x)", "var(--osio-accent)", "red", "12px", "radial-gradient(red;)"]) {
    assert.equal(typeof checkTokenValue("image", value), "string", `image should refuse ${value}`);
  }
  const probe = parseThemeDoc({ name: "Backdrop probe", base: "dark", layout: { "canvas-backdrop": gradient } });
  assert.deepEqual(probe.issues.filter((issue) => issue.severity === "error"), []);
  assert.equal(probe.doc?.layout?.["canvas-backdrop"], gradient);
  assert.equal(compileTheme(probe.doc as NonNullable<typeof probe.doc>).vars["--osio-canvas-backdrop"], gradient);
});

const glassSheet = readFileSync(new URL("../../src/app/styles/liquid-glass-surfaces.css", import.meta.url), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "").replaceAll(/\s+/g, " ");

test("the liquid-glass canvas keeps exactly today's four lights as the fallback", () => {
  const lights = [
    "radial-gradient(48% 56% at 12% 8%, color-mix(in srgb, var(--lg-light) 64%, transparent), transparent 72%)",
    "radial-gradient(46% 52% at 88% 6%, color-mix(in srgb, oklch(from var(--lg-light) l c calc(h + 70)) 54%, transparent), transparent 72%)",
    "radial-gradient(50% 50% at 86% 98%, color-mix(in srgb, oklch(from var(--lg-light) l c calc(h - 55)) 48%, transparent), transparent 72%)",
    "radial-gradient(44% 48% at 12% 96%, color-mix(in srgb, oklch(from var(--lg-light) l c calc(h + 160)) 29%, transparent), transparent 72%)",
  ].join(", ");
  const grainUrl = /url\("data:image\/svg\+xml,[^"]+"\)/.exec(glassSheet)?.[0];
  assert.ok(grainUrl, "the grain layer");
  const background = /:root\[data-material="liquid-glass"\] \[data-osio-shell\] \{ background: ([^;]+);/.exec(glassSheet)?.[1];
  assert.equal(background, `${grainUrl}, var(--osio-glass-lights, ${lights}), var(--osio-window-base, var(--osio-bg-canvas))`);
});

test("a backdrop replaces the glass lights; no backdrop leaves the fallback in place", () => {
  const gradient = "radial-gradient(60% 50% at 50% 0%, #d8a94224, transparent 70%)";
  const lit = parseThemeDoc({ name: "Lights probe", base: "dark", layout: { "canvas-backdrop": gradient } });
  assert.equal(compileTheme(lit.doc as NonNullable<typeof lit.doc>).vars["--osio-glass-lights"], gradient);
  const plain = parseThemeDoc({ name: "Lights probe", base: "dark", colors: { "bg-page": "#101010" } });
  assert.equal("--osio-glass-lights" in compileTheme(plain.doc as NonNullable<typeof plain.doc>).vars, false);
  const refused = parseThemeDoc({ name: "Lights probe", base: "dark", layout: { "canvas-backdrop": "none" } });
  assert.equal(compileTheme(refused.doc as NonNullable<typeof refused.doc>).vars["--osio-glass-lights"], "none");
  assert.equal(compileTheme(doc as NonNullable<typeof doc>).vars["--osio-glass-lights"], doc?.layout?.["canvas-backdrop"]);
});

test("glass chrome and the panel header read at AA over the gold backdrop itself", () => {
  const backdrop = doc?.layout?.["canvas-backdrop"] ?? "";
  const plain = colors["bg-canvas"];
  const stops = [...backdrop.matchAll(/#([0-9a-f]{6})([0-9a-f]{2})\b/gi)]
    .map(([, rgb, alpha]) => ({ hex: `#${rgb}`, alpha: Number.parseInt(alpha, 16) / 255 }));
  assert.ok(stops.length > 0, "the backdrop peaks at hex colours with alpha");
  const lit = stops.flatMap((stop) => [0.25, 0.5, 0.75, 1].map((step) => blend(stop.hex, stop.alpha * step, plain)));
  const canvases = [plain, ...lit].flatMap((colour) => [colour, blend("#808080", grain, colour)]);
  const tokens = Object.fromEntries(Object.entries(colors).map(([key, value]) => [`--osio-${key}`, value]));
  const chrome = chromeOver(canvases, colors["bg-surface"], "dark");
  const panel = chromeOver(canvases, colors["code-header-bg"], "dark");
  for (const [tone, colour] of Object.entries(glassText(tokens, "dark"))) {
    for (const [where, grounds] of [["glass chrome", chrome], ["the panel header", panel]] as const) {
      const least = leastContrast(colour, grounds);
      assert.ok(least.ratio >= AA, `${tone} text on ${where} over the backdrop is ${least.ratio.toFixed(2)}:1`);
    }
  }
  for (const [tone, colour] of Object.entries(panelText(tokens))) {
    const least = leastContrast(colour, panel);
    assert.ok(least.ratio >= AA, `${tone} panel text over the backdrop is ${least.ratio.toFixed(2)}:1`);
  }
});