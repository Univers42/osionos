// The look a person gets until they choose one, and what counts as choosing.
// Browser-safe (no imports): the app reads it (src/shared/config/defaultLook.ts)
// and scripts/tokens/prePaint.mjs writes it into index.html's first-paint block.

/** The shipped theme everybody sees by default (src/shared/config/themes/asap.json). */
export const DEFAULT_THEME_NAME = "ASAP";

/**
 * A person has chosen a look when any of these keys is stored: a light/dark mode,
 * a palette, or the theme library (which holds the active theme, null for the
 * built-in look). Only a person's own action writes them, so somebody who never
 * opened Settings has none and gets DEFAULT_THEME_NAME, and every earlier choice
 * keeps its look. The keys are the ones the app has always used; none is renamed.
 */
export const LOOK_CHOICE_KEYS = Object.freeze(["osionos:theme-mode", "osionos:palette", "osionos:theme-library"]);
