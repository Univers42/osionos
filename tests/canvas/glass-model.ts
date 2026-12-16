// The Liquid Glass numbers, read out of the stylesheets, and the colour maths that turns them
// into the grounds text is read on. The contrast tests ask this module; they hold no number.
// Caveat: every number is found by a pattern on the CSS text. A rule rewritten in another
// shape is "not found" and fails loudly; it is never silently skipped. The grounds are the
// extremes of a model (one light at full strength, a black and a white backdrop), not pixels
// read from a browser.

import assert from "node:assert/strict";

import { readAppFile } from "./tokens-css.ts";

const { contrastRatio, hexToOklch, hexToRgb, oklchToHex, oklchToHexClipped, rgbToHex } = await import("../../scripts/tokens/oklch.mjs");

export type Mode = "light" | "dark";
export type Tokens = Record<string, string>;

export const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
export const knobs = withoutComments(readAppFile("src/app/styles/liquid-glass.css"));
export const controls = withoutComments(readAppFile("src/app/styles/liquid-glass-controls.css"));
export const surfaces = withoutComments(readAppFile("src/app/styles/liquid-glass-surfaces.css"));

/** `front` at `share` over `back`, as sRGB compositing does it. */
export function blend(front: string, share: number, back: string): string {
  const [fg, bg] = [hexToRgb(front), hexToRgb(back)];
  const channel = (key: "r" | "g" | "b") => Math.round(fg[key] * share + bg[key] * (1 - share));
  return rgbToHex({ r: channel("r"), g: channel("g"), b: channel("b") });
}

/** The capture groups of `pattern` in `css`, as numbers. */
function numbers(css: string, pattern: RegExp, what: string): number[] {
  const found = pattern.exec(css);
  assert.ok(found, `${what} not found`);
  return found.slice(1).map(Number);
}

/** A sheet cut at its first dark rule: what applies in light, and what dark adds. */
function byMode(css: string, selector: string): Record<Mode, string> {
  const at = css.indexOf(`${selector}[data-theme="dark"]`);
  assert.ok(at > 0, `no dark rule for ${selector}`);
  return { light: css.slice(0, at), dark: css.slice(at) };
}

const ROOT = ':root[data-material="liquid-glass"]';
const knobsBy = byMode(knobs, ROOT);
const surfacesBy = byMode(surfaces, ROOT);
const LIFT = (tone: string) => new RegExp(String.raw`--lg-fg-${tone}: color-mix\(in srgb, var\(--osio-fg-default\) (\d+)%, var\(--osio-fg-${tone}\)\);`);

/** The share of the primary colour mixed into secondary text on a see-through ground. */
export const lift: Record<Mode, { muted: number; subtle: number }> = {
  light: { muted: numbers(knobsBy.light, LIFT("muted"), "light muted lift")[0] / 100, subtle: numbers(knobsBy.light, LIFT("subtle"), "light subtle lift")[0] / 100 },
  dark: { muted: numbers(knobsBy.dark, LIFT("muted"), "dark muted lift")[0] / 100, subtle: numbers(knobsBy.dark, LIFT("subtle"), "dark subtle lift")[0] / 100 },
};

/** The same share for the bottom panel's header, which takes the code colours; one value for both modes. */
export const codeLift = numbers(knobs, /--lg-code-fg-muted: color-mix\(in srgb, var\(--osio-code-fg\) (\d+)%, var\(--osio-code-fg-muted\)\);/, "code muted lift")[0] / 100;

const perMode = (pattern: RegExp, what: string): Record<Mode, number[]> => ({ light: numbers(knobsBy.light, pattern, `light ${what}`), dark: numbers(knobsBy.dark, pattern, `dark ${what}`) });
const chromeTint = perMode(/--lg-chrome-tint: (\d+)%;/, "chrome tint");
const sheen = perMode(/--lg-sheen: rgb\(255 255 255 \/ ([\d.]+)\);/, "sheen");
const floatLit = perMode(/--lg-float-lit: ([\d.]+);/, "lit band");
const bloomA = perMode(/--lg-bloom-a: oklch\(from var\(--osio-accent\) ([\d.]+) min\(c, ([\d.]+)\) h \/ calc\(([\d.]+) \* var\(--lg-bloom-on\)\)\);/, "bloom a");
const bloomB = perMode(/--lg-bloom-b: oklch\(from var\(--osio-accent\) ([\d.]+) min\(c, ([\d.]+)\) calc\(h \+ (\d+)\) \/ calc\(([\d.]+) \* var\(--lg-bloom-on\)\)\);/, "bloom b");
const FILLED = /\[class\*="bg-\[var\(--osio-accent\)\]"\]:active:not\([^{]*\{\s*box-shadow: var\(--lg-rim\), 0 0 transparent, inset (-?\d+)px (-?\d+)px (\d+)px 0 var\(--lg-bloom-a\), inset (-?\d+)px (-?\d+)px (\d+)px 0 var\(--lg-bloom-b\);/;
const filled = numbers(controls, FILLED, "the filled button's press light");
/** How far in from its edge a filled button's press light reaches, in px: the offset plus the blur. */
export const filledBloomReach = Math.max(Math.abs(filled[0]), Math.abs(filled[1]), Math.abs(filled[3]), Math.abs(filled[4])) + Math.max(filled[2], filled[5]);

const band: Record<Mode, number[]> = {
  light: numbers(surfacesBy.light, /--lg-light: oklch\(from var\(--osio-accent\) clamp\(([\d.]+), l, ([\d.]+)\) c h\);/, "light band"),
  dark: numbers(surfacesBy.dark, /--lg-light: oklch\(from var\(--osio-accent\) clamp\(([\d.]+), l, ([\d.]+)\) calc\(c \* ([\d.]+)\) h\);/, "dark band"),
};
const LIGHT = /radial-gradient\((\d+)% (\d+)% at (\d+)% (\d+)%, color-mix\(in srgb, (?:var\(--lg-light\)|oklch\(from var\(--lg-light\) l c calc\(h ([+-]) (\d+)\)\)) (\d+)%, transparent\), transparent (\d+)%\)/g;

export interface CanvasLight {
  /** Degrees the accent's hue is turned. */
  turn: number;
  /** Strength at the centre, 0 to 1. */
  alpha: number;
  /** The box the light stays inside, in percent of the shell: [left, top, right, bottom]. */
  box: [number, number, number, number];
}

export const canvasLights: CanvasLight[] = [...surfaces.matchAll(LIGHT)].map(([, rx, ry, cx, cy, sign, turn, alpha, reach]) => {
  const [halfW, halfH] = [(Number(rx) * Number(reach)) / 100, (Number(ry) * Number(reach)) / 100];
  return {
    turn: turn === undefined ? 0 : Number(`${sign}${turn}`),
    alpha: Number(alpha) / 100,
    box: [Number(cx) - halfW, Number(cy) - halfH, Number(cx) + halfW, Number(cy) + halfH],
  };
});
export const grain = numbers(surfaces, /0 0 0 (\.\d+) 0'\/%3E/, "grain strength")[0];

const TINT = String.raw`:where\(\.osio-surface-overlay, \[class\*="bg-\[var\(--osio-overlay-bg\)\]"\]\) \{\s*background-color: color-mix\(in srgb, var\(--osio-overlay-bg\) (\d+)%, transparent\);`;
const floatRule = {
  light: new RegExp(String.raw`\[data-material="liquid-glass"\] ${TINT}[^}]*?backdrop-filter: blur\(\d+px\) saturate\([\d.]+\) contrast\(([\d.]+)\) brightness\(([\d.]+)\);`),
  dark: new RegExp(String.raw`\[data-material="liquid-glass"\]\[data-theme="dark"\] ${TINT}[^}]*?backdrop-filter: blur\(\d+px\) saturate\([\d.]+\) brightness\(([\d.]+)\);`),
};
const [lightTint, lightContrast, lightBrightness] = numbers(surfaces, floatRule.light, "the light floating rule");
const [darkTint, darkBrightness] = numbers(surfaces, floatRule.dark, "the dark floating rule");

/** A floating layer's own share of its ground, and what its filter does to one channel of the backdrop. */
export const floating: Record<Mode, { tint: number; squeeze: (channel: number) => number }> = {
  light: { tint: lightTint / 100, squeeze: (channel) => Math.min(1, Math.max(0, (channel - 0.5) * lightContrast + 0.5) * lightBrightness) },
  dark: { tint: darkTint / 100, squeeze: (channel) => Math.min(1, channel * darkBrightness) },
};
export const chrome: Record<Mode, { tint: number }> = { light: { tint: chromeTint.light[0] / 100 }, dark: { tint: chromeTint.dark[0] / 100 } };

const grey = (channel: number) => rgbToHex({ r: Math.round(channel * 255), g: Math.round(channel * 255), b: Math.round(channel * 255) });
const turned = (hue: number, by: number) => (((hue + by) % 360) + 360) % 360;
/** An oklch colour as the browser may show it: chroma-reduced into sRGB, or clipped per channel. */
const shown = (colour: { l: number; c: number; h: number }): string[] => [oklchToHex(colour), oklchToHexClipped(colour)];

/** Secondary text as it is on a see-through ground: lifted towards the primary. */
export function glassText(tokens: Tokens, mode: Mode): Record<"default" | "muted" | "subtle", string> {
  return {
    default: tokens["--osio-fg-default"],
    muted: blend(tokens["--osio-fg-default"], lift[mode].muted, tokens["--osio-fg-muted"]),
    subtle: blend(tokens["--osio-fg-default"], lift[mode].subtle, tokens["--osio-fg-subtle"]),
  };
}

/** Every colour the canvas can take: plain, and under each light on the way to its full strength, with and without grain. */
export function canvasColours(tokens: Tokens, mode: Mode): string[] {
  const accent = hexToOklch(tokens["--osio-accent"]);
  const [lo, hi, chroma = 1] = band[mode];
  const lit = { l: Math.min(hi, Math.max(lo, accent.l)), c: accent.c * chroma, h: accent.h };
  const plain = tokens["--osio-bg-canvas"];
  const under = canvasLights.flatMap((light) =>
    shown({ ...lit, h: turned(lit.h, light.turn) }).flatMap((colour) => [0.25, 0.5, 0.75, 1].map((step) => blend(colour, light.alpha * step, plain))),
  );
  return [plain, ...under].flatMap((colour) => [colour, blend("#808080", grain, colour)]);
}

/** The chrome's tint over each canvas colour it can sit on, with and without the sheen. */
export function chromeOver(canvases: string[], own: string, mode: Mode, tint = chrome[mode].tint): string[] {
  return canvases.flatMap((canvas) => {
    const ground = blend(own, tint, canvas);
    return [ground, blend("#ffffff", sheen[mode][0], ground)];
  });
}

/** The grounds of glass chrome (the sidebar card, a tab strip, the search field): its tint over the canvas, with and without the sheen. */
export function chromeGrounds(tokens: Tokens, mode: Mode, own = tokens["--osio-bg-surface"], tint = chrome[mode].tint): string[] {
  return chromeOver(canvasColours(tokens, mode), own, mode, tint);
}

/** The bottom panel's header and its text: the theme's code colours, or the app's when it sets none (global.css :root). */
export function panelGrounds(tokens: Tokens, mode: Mode, tint = chrome[mode].tint): string[] {
  return chromeGrounds(tokens, mode, tokens["--osio-code-header-bg"] ?? tokens["--osio-bg-surface"], tint);
}
export function panelText(tokens: Tokens): Record<"default" | "muted", string> {
  const primary = tokens["--osio-code-fg"] ?? tokens["--osio-fg-default"];
  return { default: primary, muted: blend(primary, codeLift, tokens["--osio-code-fg-muted"] ?? tokens["--osio-fg-muted"]) };
}

/** The grounds of a floating layer over a black and over a white backdrop, with and without its lit band. */
export function floatingGrounds(tokens: Tokens, mode: Mode): string[] {
  const own = tokens["--osio-overlay-bg"] ?? tokens["--osio-bg-elevated"];
  return [0, 1].flatMap((backdrop) => {
    const ground = blend(own, floating[mode].tint, grey(floating[mode].squeeze(backdrop)));
    return [ground, blend("#ffffff", floatLit[mode][0], ground)];
  });
}

/** `ground` while the press light is on it: under either colour at full strength, and under both. */
function pressed(ground: string, first: [string, number][], second: [string, number][]): string[] {
  return first.flatMap(([a, alphaA]) => second.flatMap(([b, alphaB]) => [blend(a, alphaA, ground), blend(b, alphaB, ground), blend(b, alphaB, blend(a, alphaA, ground))]));
}

/** A neutral control's ground while held. */
export function pressedGrounds(tokens: Tokens, mode: Mode, ground: string): string[] {
  const accent = hexToOklch(tokens["--osio-accent"]);
  const [lightnessA, chromaA, alphaA] = bloomA[mode];
  const [lightnessB, chromaB, turn, alphaB] = bloomB[mode];
  const first = shown({ l: lightnessA, c: Math.min(accent.c, chromaA), h: accent.h }).map((colour): [string, number] => [colour, alphaA]);
  const second = shown({ l: lightnessB, c: Math.min(accent.c, chromaB), h: turned(accent.h, turn) }).map((colour): [string, number] => [colour, alphaB]);
  return pressed(ground, first, second);
}

export const windowSheet = withoutComments(readAppFile("src/app/styles/window-glass.css"));
const WINDOW_TINT: Record<Mode, RegExp> = {
  light: /html\[data-window-glass="thin"\]\[data-material="liquid-glass"\] \{\s*--lg-chrome-tint: (\d+)%;/,
  dark: /html\[data-window-glass="thin"\]\[data-material="liquid-glass"\]\[data-theme="dark"\] \{\s*--lg-chrome-tint: (\d+)%;/,
};
/** The desktop app's see-through window: the share of its own colour the canvas keeps, and the chrome's tint while it is on. */
export const windowGlass = {
  alpha: numbers(windowSheet, /--osio-window-base: color-mix\(in srgb, var\(--osio-bg-canvas\) (\d+)%, transparent\);/, "the see-through window's canvas share")[0] / 100,
  tint: {
    light: numbers(windowSheet, WINDOW_TINT.light, "the see-through window's chrome tint, light")[0] / 100,
    dark: numbers(windowSheet, WINDOW_TINT.dark, "the see-through window's chrome tint, dark")[0] / 100,
  },
};

/** The tokens as the see-through window shows them: the canvas over a black, and over a white, desktop. */
export function throughWindow(tokens: Tokens): Tokens[] {
  return ["#000000", "#ffffff"].map((desktop) => ({ ...tokens, "--osio-bg-canvas": blend(tokens["--osio-bg-canvas"], windowGlass.alpha, desktop) }));
}

/** The lowest contrast of `text` over any of `grounds`. */
export function leastContrast(text: string, grounds: string[]): { ratio: number; ground: string } {
  return grounds.map((ground) => ({ ratio: contrastRatio(text, ground) as number, ground })).reduce((least, next) => (next.ratio < least.ratio ? next : least));
}
