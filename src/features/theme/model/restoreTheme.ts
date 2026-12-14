// The theme half of an appearance import: appearanceTransfer.ts reads the file, this applies it.

import type { ThemeDoc } from "@/shared/config/themeDoc";
import { stableStringify } from "@/store/sync/mergePageContent.tree";

import { uniqueThemeName } from "./themeNaming";
import { useThemeLibrary } from "./useThemeLibrary";

const sameDoc = (first: ThemeDoc, second: ThemeDoc) => stableStringify(first) === stableStringify(second);

/**
 * Makes an imported theme the active one: an own theme with the same content is reused, else
 * the doc is saved under a free name. Returns a warning when the library refused it.
 */
function adoptTheme(theme: ThemeDoc): string {
  const { themes, saveTheme, setActiveTheme } = useThemeLibrary.getState();
  const existing = Object.values(themes).find((own) => sameDoc(own, theme));
  if (existing) {
    setActiveTheme(existing.name);
    return "";
  }
  const name = uniqueThemeName(theme.name, Object.values(themes).map((own) => own.name));
  const saved = saveTheme({ ...theme, name });
  if (saved.ok) setActiveTheme(name);
  return saved.ok ? "" : `The theme in this file was not saved: ${saved.message}`;
}

/**
 * Activates the theme an imported appearance carries and returns a warning, "" when there is
 * none. An export names its theme whenever one was active, so a file that names none
 * (`themeName: null`) is the built-in look and is restored as that, whatever theme (or default
 * theme) shows here now. A file whose theme could not be used carries neither, and the theme
 * that shows stays.
 */
export function restoreTheme(imported: { theme?: ThemeDoc; themeName?: string | null }): string {
  if (imported.theme) return adoptTheme(imported.theme);
  if (imported.themeName !== undefined) useThemeLibrary.getState().setActiveTheme(imported.themeName);
  return "";
}
