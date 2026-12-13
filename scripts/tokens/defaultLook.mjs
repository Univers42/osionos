// The look a person gets until they choose one, and what counts as choosing.
// Browser-safe (no imports): the app reads it (src/shared/config/defaultLook.ts)
// and scripts/tokens/prePaint.mjs writes it into index.html's first-paint blocks.

/** The default of a browser that ran the app before first visits were marked (src/shared/config/themes/asap.json). */
export const DEFAULT_THEME_NAME = "ASAP";

/**
 * The default of a browser whose first visit found its storage empty (liquid-glass.json).
 * index.html's head script marks such a browser, once and before anything else can write,
 * by storing FIRST_VISIT_VALUE under FIRST_VISIT_KEY; nothing else writes that key. A browser
 * that was here before holds no mark and keeps DEFAULT_THEME_NAME, so nobody's look moved
 * the day this default arrived.
 * Caveat: empty storage is the only sign of a first visit, and it is wrong both ways.
 * Taken for new: somebody who visited but stored nothing, who cleared the site's data, or
 * whose browser purged it (Safari drops a site's script-written storage after seven days
 * without a visit). Taken for returning, so kept on DEFAULT_THEME_NAME: a first visit whose
 * storage already holds anything (another app on the same origin, an extension, a test
 * harness's seed), and one whose mark is refused (blocked or full storage).
 */
export const FIRST_VISIT_THEME_NAME = "Liquid Glass";
export const FIRST_VISIT_KEY = "osionos:default-look";
export const FIRST_VISIT_VALUE = "liquid-glass";

/**
 * A person has chosen a look when any of these keys is stored: a light/dark mode,
 * a palette, or the theme library (which holds the active theme, null for the
 * built-in look). Only a person's own action writes them, so somebody who never
 * opened Settings has none and gets DEFAULT_THEME_NAME, and every earlier choice
 * keeps its look. The keys are the ones the app has always used; none is renamed.
 */
export const LOOK_CHOICE_KEYS = Object.freeze(["osionos:theme-mode", "osionos:palette", "osionos:theme-library"]);
const THEME_LIBRARY_KEY = LOOK_CHOICE_KEYS[2];

/**
 * This browser's default theme, whether or not a choice has since replaced it. `getItem` is
 * localStorage's; `ships` says whether a theme of that name still ships (a marked browser
 * falls back to DEFAULT_THEME_NAME if the first-visit theme is ever withdrawn).
 */
export function browserDefaultTheme(getItem, ships) {
  return getItem(FIRST_VISIT_KEY) === FIRST_VISIT_VALUE && ships(FIRST_VISIT_THEME_NAME) ? FIRST_VISIT_THEME_NAME : DEFAULT_THEME_NAME;
}

/**
 * The default theme while it still shows, null once a choice of the person's has replaced
 * it. DEFAULT_THEME_NAME pins a mode, so the first mode, palette or theme chosen replaces
 * it. FIRST_VISIT_THEME_NAME pins nothing: a mode or a palette shows through it, and only a
 * choice in the theme library (another theme, or the built-in look) replaces it.
 */
export function shownDefaultTheme(getItem, ships) {
  const name = browserDefaultTheme(getItem, ships);
  const replaced = name === FIRST_VISIT_THEME_NAME ? getItem(THEME_LIBRARY_KEY) !== null : LOOK_CHOICE_KEYS.some((key) => getItem(key) !== null);
  return replaced ? null : name;
}
