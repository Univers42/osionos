import { resolveCssRgba } from "@/shared/lib/color/resolveCssColor";

import { boardPaletteOf } from "../model/boardTheme";

/** Puts the app's palette on a board's host element, as the app's tokens resolve there now. */
export function paintBoardHost(host: HTMLElement): void {
  const style = getComputedStyle(host);
  const palette = boardPaletteOf((name) => style.getPropertyValue(name).trim(), resolveCssRgba);
  for (const [property, value] of Object.entries(palette)) {
    if (value === null) host.style.removeProperty(property);
    else host.style.setProperty(property, value);
  }
}
