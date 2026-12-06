/**
 * The background model (groot track H, H3): the closed union the bridge validates, which
 * background a surface shows, and the CSS a renderer may set for it. Nothing here touches the
 * DOM; every colour is a palette token var() and every URL goes through cssUrl (HC18).
 */

import { validateBackground } from "../../../../scripts/bridge-background-rules.mjs";

export type PaletteToken =
  | "gray" | "brown" | "orange" | "yellow" | "green" | "blue" | "purple" | "pink" | "red" | "accent";
export type BackgroundScope = "page" | "workspace" | "messenger" | "sidebar";
export type WorkspaceBackgroundScope = Exclude<BackgroundScope, "page">;
export interface UnsplashCredit { readonly name: string; readonly username: string }

export type Background =
  | { readonly kind: "none" }
  | { readonly kind: "pattern"; readonly id: string; readonly fg?: PaletteToken; readonly bg?: PaletteToken; readonly opacity?: number }
  | { readonly kind: "solid"; readonly token: PaletteToken }
  | { readonly kind: "gradient"; readonly from: PaletteToken; readonly to: PaletteToken; readonly angle?: number }
  | { readonly kind: "media"; readonly mediaId: string }
  | { readonly kind: "unsplash"; readonly id: string; readonly url: string; readonly credit: UnsplashCredit };

export type WorkspaceBackgrounds = Partial<Record<WorkspaceBackgroundScope, Background | null>>;

export interface BackgroundSources {
  readonly page?: unknown;
  readonly workspace?: WorkspaceBackgrounds | null;
}

export const DEFAULT_PATTERN_OPACITY = 0.12;

const valid = (value: unknown, scope: BackgroundScope): Background | null =>
  value !== undefined && value !== null && validateBackground(value, scope).ok ? (value as Background) : null;

/** What `scope` shows: a page falls back to the workspace default; an explicit none shows nothing. */
export function resolveBackground(scope: BackgroundScope, sources: BackgroundSources): Background | null {
  const own = scope === "page" ? valid(sources.page, "page") : valid(sources.workspace?.[scope], scope);
  const chosen = own ?? (scope === "page" ? valid(sources.workspace?.workspace, "workspace") : null);
  return chosen?.kind === "none" ? null : chosen;
}

export const tokenFill = (token: PaletteToken) =>
  token === "accent" ? "var(--osio-accent-subtle)" : `var(--osio-block-tint-${token}-bg)`;
export const tokenInk = (token: PaletteToken) =>
  token === "accent" ? "var(--osio-accent-text)" : `var(--osio-block-tint-${token}-fg)`;

/** A CSS string literal in url(): `"`, `\`, `)` and controls become hex escapes. */
export function cssUrl(url: string): string {
  let escaped = "";
  for (const char of url) {
    const code = char.charCodeAt(0);
    escaped += char === '"' || char === "\\" || code < 32 || code === 127 ? `\\${code.toString(16)} ` : char;
  }
  return `url("${escaped}")`;
}

export interface PatternTile { readonly url: string; readonly width: number; readonly height: number }
export interface LayerInputs {
  readonly patternTile: (id: string) => PatternTile | null;
  /** The signed upload or the Unsplash URL, once known; null draws nothing yet. */
  readonly imageUrl: string | null;
}
/** Every value is a CSS image (or a token var() for `ink`), set as a custom property. */
export interface BackgroundLayer {
  readonly fill: string | null;
  readonly mask: string | null;
  readonly maskSize: string | null;
  readonly ink: string | null;
  readonly alpha: string | null;
}

const flat = (fill: string): BackgroundLayer => ({ fill, mask: null, maskSize: null, ink: null, alpha: null });
/** A colour as an image layer, so a surface preset's own background-color cannot outrank it. */
const colourLayer = (colour: string) => `linear-gradient(${colour}, ${colour})`;

/** The declarations a renderer sets for `background`, or null when there is nothing to draw yet. */
export function backgroundLayer(background: Background, inputs: LayerInputs): BackgroundLayer | null {
  switch (background.kind) {
    case "none": return null;
    case "solid": return flat(colourLayer(tokenFill(background.token)));
    case "gradient":
      return flat(`linear-gradient(${background.angle ?? 135}deg, ${tokenFill(background.from)}, ${tokenFill(background.to)})`);
    case "media":
    case "unsplash":
      return inputs.imageUrl ? flat(cssUrl(inputs.imageUrl)) : null;
    case "pattern": {
      const tile = inputs.patternTile(background.id);
      if (!tile) return null;
      return {
        fill: background.bg ? colourLayer(tokenFill(background.bg)) : null,
        mask: cssUrl(tile.url),
        maskSize: `${tile.width}px ${tile.height}px`,
        ink: tokenInk(background.fg ?? "gray"),
        alpha: String(background.opacity ?? DEFAULT_PATTERN_OPACITY),
      };
    }
  }
}
