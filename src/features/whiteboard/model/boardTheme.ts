/**
 * The app's theme as the board takes it (hydrawn docs/reference/theme.md): one `--hydrawn-*`
 * property per board token, set on the element the board is mounted in.
 * Pure: the caller reads the tokens and resolves the colours.
 */

/** The app token each board colour is resolved from. */
export const BOARD_COLOURS: Readonly<Record<string, string>> = {
  "--hydrawn-surface": "--osio-bg-surface",
  "--hydrawn-canvas": "--osio-bg-page",
  "--hydrawn-bg": "--osio-bg-subtle",
  "--hydrawn-bg-hover": "--osio-bg-hover",
  "--hydrawn-line": "--osio-border-default",
  "--hydrawn-ink": "--osio-fg-default",
  "--hydrawn-fg-strong": "--osio-fg-strong",
  "--hydrawn-muted": "--osio-fg-muted",
  "--hydrawn-accent": "--osio-accent",
  "--hydrawn-accent-subtle": "--osio-accent-subtle",
  "--hydrawn-danger": "--osio-danger",
};

/** Not colours: given as references, they follow the app with no script. */
export const BOARD_REFERENCES: Readonly<Record<string, string>> = {
  "--hydrawn-radius": "var(--osio-radius)",
  "--hydrawn-font": "var(--osio-font-family-sans)",
};

/**
 * The properties to put on the board's host; null means "remove it", and the board keeps its
 * own value for that token.
 *
 * Colours are values, not references: the board hands four of them (paper, grid, accent, ink)
 * to its canvas engine as text, and the engine reads a hex or `rgb()`, never the `oklch()` or
 * `color-mix()` a theme may be written in. `resolve` turns a token's value into such a colour.
 */
export function boardPaletteOf(token: (name: string) => string, resolve: (css: string) => string | null): Record<string, string | null> {
  const palette: Record<string, string | null> = { ...BOARD_REFERENCES };
  for (const [property, name] of Object.entries(BOARD_COLOURS)) {
    const value = token(name);
    palette[property] = value ? resolve(value) : null;
  }
  return palette;
}
