// The three syntax sets the "Code colours" appearance axis selects between:
// the palette's own (Theme), one shared vivid set (Colourful) and greys
// (Monochrome). A palette whose own set reads as grey — Monochrome today —
// gets a quiet coloured set for Theme instead, so code keeps its colours in a
// monochrome UI (owner, 2026-12-15). Every set is generated from OKLCH tones
// and repaired by lightness alone until each role reads at 4.5:1 on the code
// grounds it is given (the surface the editor paints and the subtle fill the
// page code block paints), the same repair tints.mjs uses.
//
// The greys of the Monochrome choice are the palette's own grey syntax pins
// where it has them (mono's hand-written inks, kept verbatim for the people
// who chose them); on every other palette they are a lightness ladder in the
// palette's neutral hue, because one palette's literal greys do not read on
// every palette's ground.

import { contrastRatio, hexToOklch, oklchToHex } from "./oklch.mjs";
import { pinsOf } from "./ramps.mjs";

export const SYNTAX_ROLES = ["keyword", "string", "number", "comment", "function", "type", "property", "tag", "attr", "literal"];

// Caveat: a mean OKLCH chroma below this floor is what "reads as grey code"
// means here. It is a judgement, not a perception model: a set of ten muted
// but hue-distinct colours (Nord dark, mean 0.061) stays above it and keeps its
// own colours; a set with one vivid role and nine greys would not be caught.
export const LOW_COLOUR_CHROMA = 0.05;

const AA_TEXT = 4.5;
const REPAIR_STEP = 0.005;
const REPAIR_LIMIT = 80;

// [lightness, chroma, hue] per role. Hues are distinct per role (keyword rose,
// string green, number blue, function purple, type amber, property cyan, tag
// teal, attr magenta, literal terracotta, comment a whisper of green) so the
// roles stay tellable apart without shouting in a monochrome UI.
const QUIET_TONES = {
  light: {
    keyword: [0.45, 0.09, 350], string: [0.46, 0.08, 145], number: [0.46, 0.09, 250],
    comment: [0.52, 0.035, 150], function: [0.45, 0.09, 295], type: [0.47, 0.09, 65],
    property: [0.46, 0.08, 215], tag: [0.46, 0.08, 175], attr: [0.46, 0.08, 320], literal: [0.46, 0.09, 30],
  },
  dark: {
    keyword: [0.76, 0.08, 350], string: [0.76, 0.07, 145], number: [0.77, 0.08, 250],
    comment: [0.7, 0.03, 150], function: [0.76, 0.08, 295], type: [0.78, 0.08, 65],
    property: [0.76, 0.07, 215], tag: [0.76, 0.07, 175], attr: [0.76, 0.07, 320], literal: [0.76, 0.08, 30],
  },
};

// The shared Colourful set: the same hues at full voice. One set per mode for
// every palette, so it is repaired against every palette's grounds at once.
const VIVID_TONES = {
  light: {
    keyword: [0.45, 0.19, 350], string: [0.46, 0.16, 145], number: [0.46, 0.18, 250],
    comment: [0.5, 0.06, 150], function: [0.45, 0.19, 295], type: [0.47, 0.17, 65],
    property: [0.46, 0.16, 215], tag: [0.46, 0.15, 175], attr: [0.46, 0.17, 320], literal: [0.46, 0.17, 30],
  },
  dark: {
    keyword: [0.8, 0.14, 350], string: [0.8, 0.13, 145], number: [0.82, 0.13, 250],
    comment: [0.74, 0.05, 150], function: [0.8, 0.14, 295], type: [0.83, 0.13, 65],
    property: [0.8, 0.12, 215], tag: [0.8, 0.12, 175], attr: [0.8, 0.13, 320], literal: [0.8, 0.14, 30],
  },
};

// The grey ladder's role order, darkest ink first in light (the order the mono
// greys sit in): keyword leads, comment trails.
const GREY_ORDER = ["keyword", "function", "tag", "string", "type", "attr", "number", "property", "literal", "comment"];

// Caveat: the ladder's lightness range is hand-tuned for near-white and
// near-black grounds; a palette with a much lighter dark surface (Nord) leans
// on the repair step to lift its trailing roles, which can bring two roles
// closer together than the ladder planned.
const GREY_LADDER = { light: { start: 0.25, step: 0.032 }, dark: { start: 0.955, step: -0.026 } };

/** The tone moved by lightness alone until it reads at 4.5:1 on every ground. */
function repaired([l, c, h], grounds, mode) {
  const direction = mode === "light" ? -1 : 1;
  for (let step = 0; step < REPAIR_LIMIT; step += 1) {
    const hex = oklchToHex({ l, c, h });
    if (grounds.every((ground) => contrastRatio(hex, ground) >= AA_TEXT)) return hex;
    l += direction * REPAIR_STEP;
  }
  return oklchToHex({ l, c, h });
}

const fromTones = (tones, grounds, mode) =>
  Object.fromEntries(SYNTAX_ROLES.map((role) => [role, repaired(tones[role], grounds, mode)]));

/** The quiet coloured set a low-colour palette gets for Theme, on its own grounds. */
export const quietSyntax = (mode, grounds) => fromTones(QUIET_TONES[mode], grounds, mode);

/** The one shared vivid set, on every ground it must read on (all palettes'). */
export const vividSyntax = (mode, grounds) => fromTones(VIVID_TONES[mode], grounds, mode);

/** The Monochrome choice: the palette's own grey syntax pins verbatim when it has
 *  a full grey set (mono), a neutral-hue lightness ladder repaired to read elsewhere. */
export function monochromeSyntax(palette, mode, grounds) {
  const pins = pinsOf(palette, mode);
  const own = Object.fromEntries(SYNTAX_ROLES.map((role) => [role, pins[`--osio-syntax-${role}`]]));
  const ownMean = SYNTAX_ROLES.reduce((sum, role) => sum + hexToOklch(own[role] ?? "#000000").c, 0) / SYNTAX_ROLES.length;
  if (SYNTAX_ROLES.every((role) => own[role]) && ownMean < LOW_COLOUR_CHROMA) return own;
  const { start, step } = GREY_LADDER[mode];
  return Object.fromEntries(GREY_ORDER.map((role, index) => [
    role,
    repaired([start + index * step, palette.neutral.chroma * 0.3, palette.neutral.hue], grounds, mode),
  ]));
}

/** A role → hex set as the `--osio-syntax-*` declarations a stylesheet block carries. */
export const syntaxTokens = (set) => Object.fromEntries(SYNTAX_ROLES.map((role) => [`--osio-syntax-${role}`, set[role]]));

/** The mean OKLCH chroma of the ten syntax tokens in a resolved token map. */
export const meanSyntaxChroma = (tokens) =>
  SYNTAX_ROLES.reduce((sum, role) => sum + hexToOklch(tokens[`--osio-syntax-${role}`]).c, 0) / SYNTAX_ROLES.length;