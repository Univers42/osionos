// The app's half of the default look: the rule in scripts/tokens/defaultLook.mjs
// read against this browser's storage, and the default theme compiled.

import { DEFAULT_THEME_NAME, LOOK_CHOICE_KEYS } from "../../../scripts/tokens/defaultLook.mjs";

import { compileTheme, parseThemeDoc, type CompiledTheme } from "./themeDoc";
import { SHIPPED_THEMES } from "./themes";

export { DEFAULT_THEME_NAME };

/** True when a mode, palette or theme-library entry is stored; blocked storage reads as no choice. */
export function hasExplicitLookChoice(): boolean {
  try {
    return LOOK_CHOICE_KEYS.some((key) => globalThis.localStorage?.getItem(key) != null);
  } catch {
    return false;
  }
}

/** The theme library's active theme before it reads its own storage: the default unless a look was chosen. */
export function initialActiveTheme(): string | null {
  return hasExplicitLookChoice() ? null : DEFAULT_THEME_NAME;
}

/** The default theme as the app applies it; null only if it stopped shipping. */
export function compileDefaultTheme(): CompiledTheme | null {
  const shipped = SHIPPED_THEMES.find((theme) => theme.name === DEFAULT_THEME_NAME);
  const doc = shipped ? parseThemeDoc(shipped).doc : null;
  return doc ? compileTheme(doc) : null;
}
