/**
 * The app's theme as the `<graph-studio>` element takes it (graph_render
 * docs/contract/host-api.md, "Theme and chrome"): the painter's colours from the app's graph
 * tokens, and the panels' properties as references to the app's surface tokens.
 * Pure: the caller reads the tokens and resolves the colours.
 */

/** The element's `theme` property. A colour left out keeps the engine's own for that field. */
export interface StudioTheme {
  scheme: "light" | "dark";
  background?: string;
  edge?: string;
  edgeLit?: string;
  ring?: string;
  rim?: string;
  label?: string;
  labelHalo?: string;
}

type PaintColour = Exclude<keyof StudioTheme, "scheme">;

/** The app token each painter colour is read from. */
export const PAINT_TOKENS: Readonly<Record<PaintColour, string>> = {
  background: "--osio-graph-bg-0",
  edge: "--osio-graph-edge",
  edgeLit: "--osio-graph-select",
  ring: "--osio-graph-select",
  rim: "--osio-graph-node-rim",
  label: "--osio-fg-default",
  labelHalo: "--osio-graph-halo",
};

/**
 * The panels' custom properties, each a reference to the app token that means the same thing.
 * References, not values: set once on the element, they follow a theme change with no script.
 */
export const STUDIO_CHROME: Readonly<Record<string, string>> = {
  "--graph-studio-panel": "var(--osio-graph-card-bg)",
  "--graph-studio-panel-2": "var(--osio-bg-subtle)",
  "--graph-studio-border": "var(--osio-graph-card-border)",
  "--graph-studio-text": "var(--osio-fg-default)",
  "--graph-studio-muted": "var(--osio-fg-muted)",
  "--graph-studio-accent": "var(--osio-accent)",
  "--graph-studio-on-accent": "var(--osio-accent-fg)",
  "--graph-studio-danger": "var(--osio-danger)",
  "--graph-studio-radius": "var(--osio-radius)",
  "--graph-studio-shadow": "var(--osio-shadow-menu)",
  "--graph-studio-font": "var(--osio-font-family-sans)",
};

/**
 * `token` gives a token's value as the page resolves it, which a theme may write as `oklch()` or
 * `color-mix()`; `resolve` turns that into the `rgba()` the engine's painter reads, or null. The
 * engine drops what it cannot read without a report, so a colour that does not resolve is left
 * out here and the engine keeps its own.
 */
export function studioThemeOf(
  scheme: StudioTheme["scheme"],
  token: (name: string) => string,
  resolve: (css: string) => string | null,
): StudioTheme {
  const theme: StudioTheme = { scheme };
  for (const field of Object.keys(PAINT_TOKENS) as PaintColour[]) {
    const value = token(PAINT_TOKENS[field]);
    const colour = value ? resolve(value) : null;
    if (colour) theme[field] = colour;
  }
  return theme;
}
