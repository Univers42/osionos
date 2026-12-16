// The names components read, each pointing at the token that holds its colour.
// These are the same in every palette and mode, so the stylesheet states them
// once; a palette only supplies the tokens they point at (ramps.mjs).
//
// An alias may point at another alias. That is deliberate where two names must
// never drift apart: the Update button and links are the accent.

import { hexToOklch } from "./oklch.mjs";
import { PALETTES } from "./palettes.mjs";
import { modeTokens, pinsOf } from "./ramps.mjs";
import { LOW_COLOUR_CHROMA, meanSyntaxChroma, quietSyntax, syntaxTokens } from "./syntax.mjs";

export const ALIASES = {
  "--osio-bg-canvas": "--osio-n-0",
  "--osio-bg-surface": "--osio-n-1",
  "--osio-bg-panel": "--osio-bg-surface",
  "--osio-bg-page": "--osio-n-1",
  "--osio-bg-subtle": "--osio-n-3",
  "--osio-bg-muted": "--osio-n-4",
  "--osio-bg-hover": "--osio-n-5",
  "--osio-bg-elevated": "--osio-n-6",
  "--osio-border-default": "--osio-n-7",
  "--osio-border": "--osio-border-default",
  "--osio-border-strong": "--osio-n-8",
  "--osio-fg-subtle": "--osio-n-9",
  "--osio-fg-muted": "--osio-n-10",
  "--osio-fg-default": "--osio-n-11",
  "--osio-fg-strong": "--osio-n-12",
  "--osio-fg-inverse": "--osio-bg-surface",

  "--osio-accent": "--osio-a-solid",
  "--osio-accent-hover": "--osio-a-hover",
  "--osio-accent-fg": "--osio-a-fg",
  "--osio-accent-text": "--osio-a-text",
  "--osio-accent-subtle": "--osio-a-subtle",
  "--osio-update": "--osio-accent",
  "--osio-update-hover": "--osio-accent-hover",
  "--osio-update-fg": "--osio-accent-fg",
  "--osio-link": "--osio-accent-text",
  "--osio-link-hover": "--osio-accent-hover",

  "--osio-danger-fg": "--osio-fg-inverse",
  "--osio-success-fg": "--osio-fg-inverse",
  "--osio-warning-fg": "--osio-fg-inverse",

  "--osio-syntax-keyword": "--osio-block-tint-pink-fg",
  "--osio-syntax-string": "--osio-block-tint-green-fg",
  "--osio-syntax-number": "--osio-block-tint-blue-fg",
  "--osio-syntax-comment": "--osio-fg-subtle",
  "--osio-syntax-function": "--osio-block-tint-purple-fg",
  "--osio-syntax-type": "--osio-block-tint-orange-fg",
  "--osio-syntax-property": "--osio-block-tint-blue-fg",
  "--osio-syntax-tag": "--osio-block-tint-green-fg",
  "--osio-syntax-attr": "--osio-block-tint-purple-fg",
  "--osio-syntax-literal": "--osio-block-tint-brown-fg",

  "--osio-graph-bg-0": "--osio-bg-page",
  "--osio-graph-ink-muted": "--osio-fg-muted",
  "--osio-graph-card-bg": "--osio-bg-surface",
  "--osio-graph-card-border": "--osio-border-default",
  "--osio-graph-select": "--osio-accent",
  "--osio-graph-note": "--osio-warning",
};

/**
 * `tokens` plus every alias, each resolved to the literal colour it ends at; throws on a dangling or circular alias.
 * `aliasPins` replace aliases outright, as a palette's own block outranks the shared alias block in the cascade;
 * an alias that points at a pinned alias follows the pin, as it does in the browser.
 */
export function resolveTokens(tokens, aliasPins = {}) {
  const shadowed = Object.keys(ALIASES).filter((name) => name in tokens);
  if (shadowed.length > 0) throw new Error(`defined both as a colour and as an alias: ${shadowed.join(", ")}`);
  const unknown = Object.keys(aliasPins).filter((name) => !(name in ALIASES));
  if (unknown.length > 0) throw new Error(`pinned ${unknown.join(", ")}, which is neither a generated token nor an alias`);
  const resolved = { ...tokens, ...aliasPins };
  const follow = (name, seen) => {
    if (name in resolved) return resolved[name];
    const target = ALIASES[name];
    if (target === undefined) throw new Error(`${seen[0]} points at ${name}, which nothing defines`);
    if (seen.includes(target)) throw new Error(`${seen[0]} is a circular alias`);
    return follow(target, [...seen, target]);
  };
  for (const name of Object.keys(ALIASES)) resolved[name] = follow(name, [name]);
  return resolved;
}

/** The pins of `palette` for `mode` that name an alias rather than a generated token.
 *  A palette whose own syntax set reads as grey (mean chroma under the floor) gets
 *  the quiet coloured set for Theme, so code keeps its colours in a monochrome UI;
 *  its grey syntax pins give way to it (they stay the Monochrome choice, syntax.mjs),
 *  while a pin that is itself coloured keeps its colour. */
export function aliasPinsOf(palette, mode) {
  const generated = modeTokens(palette, mode);
  const explicit = Object.fromEntries(Object.entries(pinsOf(palette, mode)).filter(([name]) => !(name in generated)));
  const resolved = resolveTokens(generated, explicit);
  if (meanSyntaxChroma(resolved) >= LOW_COLOUR_CHROMA) return explicit;
  const grounds = [resolved["--osio-bg-surface"], resolved["--osio-bg-subtle"]];
  const kept = Object.fromEntries(Object.entries(explicit).filter(([name, value]) =>
    !name.startsWith("--osio-syntax-") || hexToOklch(value).c >= LOW_COLOUR_CHROMA));
  return { ...syntaxTokens(quietSyntax(mode, grounds)), ...kept };
}

/** Every token and alias of `palette` in `mode`, resolved to its literal value. */
export const resolvedTokens = (palette, mode) => resolveTokens(modeTokens(palette, mode), aliasPinsOf(palette, mode));

/** Every palette's code grounds in `mode` — the surface the editor paints and the
 *  subtle fill the page code block paints — what a shared syntax set must read on. */
export function allCodeGrounds(mode) {
  return PALETTES.flatMap((palette) => {
    const tokens = resolvedTokens(palette, mode);
    return [tokens["--osio-bg-surface"], tokens["--osio-bg-subtle"]];
  });
}
