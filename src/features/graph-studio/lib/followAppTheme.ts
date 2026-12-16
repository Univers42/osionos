import { watchAppearance } from "@/features/ide/ui/watchAppearance";
import { resolveCssRgba } from "@/shared/lib/color/resolveCssColor";

import { STUDIO_CHROME, type StudioTheme, studioThemeOf } from "../model/studioTheme";

/** What this file sets on the element. A pack older than graph_render's host theme has no `theme`. */
export type ThemedStudio = HTMLElement & { theme?: StudioTheme | null };

function paint(element: ThemedStudio): void {
  const style = getComputedStyle(element);
  const scheme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  element.theme = studioThemeOf(scheme, (name) => style.getPropertyValue(name).trim(), resolveCssRgba);
}

/**
 * Puts the app's theme on a connected `<graph-studio>` and keeps it there; returns the unsubscribe.
 *
 * The panels read custom properties, so they are given references to the app's tokens once and
 * follow a change by themselves. The painter draws on a canvas and reads no stylesheet, so its
 * colours are resolved and handed over again whenever what the tokens resolve from changes.
 * An element without `theme` keeps its own colours: the app must work on the pack before it.
 */
export function followAppTheme(element: ThemedStudio): () => void {
  for (const [name, value] of Object.entries(STUDIO_CHROME)) element.style.setProperty(name, value);
  if (!("theme" in element)) return () => undefined;
  paint(element);
  return watchAppearance(element, () => paint(element));
}
