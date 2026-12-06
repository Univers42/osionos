/**
 * What the background picker offers (H3): every pattern in one ink, every palette solid and a
 * short set of token gradients, each already a valid member of the closed union (HC18).
 */

import { GEO_STYLES, PALETTE_TOKENS } from "../../../../scripts/bridge-background-rules.mjs";
import type { Background, BackgroundScope, PaletteToken } from "@/shared/lib/background/background";
import { HERO_PATTERNS } from "@/shared/lib/background/heroPatterns";

export interface BackgroundChoice {
  readonly label: string;
  readonly background: Background;
}

export const INK_TOKENS = PALETTE_TOKENS as readonly PaletteToken[];

const GRADIENTS: ReadonlyArray<[PaletteToken, PaletteToken]> = [
  ["blue", "purple"], ["pink", "orange"], ["green", "blue"], ["yellow", "pink"], ["gray", "blue"], ["accent", "purple"],
];

const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

function patternName(id: string): string {
  if (id.startsWith("geo-")) return `Geometric ${id.slice(4)}`;
  return HERO_PATTERNS.find((pattern) => `hero-${pattern.slug}` === id)?.name ?? id;
}

export function patternChoices(ink: PaletteToken): BackgroundChoice[] {
  const ids = [
    ...HERO_PATTERNS.map((pattern) => `hero-${pattern.slug}`),
    ...GEO_STYLES.map((style) => `geo-${style}`),
  ];
  return ids.map((id) => {
    const background: Background = { kind: "pattern", id, fg: ink };
    return { label: backgroundLabel(background), background };
  });
}

export function colourChoices(): BackgroundChoice[] {
  const solids: Background[] = INK_TOKENS.map((token) => ({ kind: "solid", token }));
  const gradients: Background[] = GRADIENTS.map(([from, to]) => ({ kind: "gradient", from, to }));
  return [...solids, ...gradients].map((background) => ({ label: backgroundLabel(background), background }));
}

export function backgroundLabel(background: Background | null): string {
  switch (background?.kind) {
    case undefined:
    case "none": return "None";
    case "pattern": return `${patternName(background.id)} pattern`;
    case "solid": return capitalised(background.token);
    case "gradient": return `${capitalised(background.from)} to ${background.to}`;
    case "media": return "Uploaded image";
    case "unsplash": return `Photo by ${background.credit.name}`;
  }
}

/** Caveat: compares serialised values, so the same background with its keys in another order
 * reads as different; every value here and in the stores is built in the union's key order. */
export const isSameBackground = (a: Background | null, b: Background | null) => JSON.stringify(a) === JSON.stringify(b);

export interface ClearChoice {
  readonly label: string;
  readonly background: Background | null;
  readonly pressed: boolean;
}

/**
 * The ways to show no background of the scope's own. Only a page inherits (the workspace
 * default), so only a page needs both: None is an explicit none that beats the default, and
 * Use workspace default is null. Elsewhere null already shows nothing, so None is null.
 */
export function clearChoices(scope: BackgroundScope, value: Background | null): ClearChoice[] {
  const isNone = value?.kind === "none";
  if (scope !== "page") return [{ label: "None", background: null, pressed: value === null || isNone }];
  return [
    { label: "None", background: { kind: "none" }, pressed: isNone },
    { label: "Use workspace default", background: null, pressed: value === null },
  ];
}

/** What the picker says is shown: a page that inherits names the default it inherits. */
export function currentLabel(scope: BackgroundScope, value: Background | null, inherited: Background | null): string {
  return scope === "page" && value === null ? `Workspace default (${backgroundLabel(inherited)})` : backgroundLabel(value);
}
