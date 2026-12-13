// The app's half of the default look: the rule in scripts/tokens/defaultLook.mjs
// read against this browser's storage, and the default theme compiled.

import { browserDefaultTheme, shownDefaultTheme } from "../../../scripts/tokens/defaultLook.mjs";

import { compileTheme, parseThemeDoc, type CompiledTheme } from "./themeDoc";
import { SHIPPED_THEMES } from "./themes";

/** Blocked storage reads as nothing stored. */
function read(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

const ships = (name: string): boolean => SHIPPED_THEMES.some((theme) => theme.name === name);

/** This browser's default theme by name, shown or not: what the appearance reset returns to. */
export function defaultThemeName(): string {
  return browserDefaultTheme(read, ships);
}

/** The default theme's name while it still shows here, null once a choice of the person's replaced it. */
export function shownDefaultThemeName(): string | null {
  return shownDefaultTheme(read, ships);
}

/** The default theme as the app applies it; null when a choice replaced it, or if it stopped shipping. */
export function compileDefaultTheme(): CompiledTheme | null {
  const name = shownDefaultThemeName();
  const shipped = SHIPPED_THEMES.find((theme) => theme.name === name);
  const doc = shipped ? parseThemeDoc(shipped).doc : null;
  return doc ? compileTheme(doc) : null;
}
