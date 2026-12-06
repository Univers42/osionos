/**
 * The one CSSOM renderer for backgrounds (H3 HC18): values reach the page only as custom
 * properties through style.setProperty, and the mode attribute gates every rule in
 * app/styles/backgrounds.css, so a cleared scope draws nothing.
 */

import type { Background, BackgroundLayer } from "./background";

/** `preview` is a picker tile: the attribute and vars sit on the tile itself. */
export type RenderScope = "page" | "messenger" | "sidebar" | "preview";
export interface BackgroundTarget {
  readonly style: Pick<CSSStyleDeclaration, "setProperty" | "removeProperty">;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
}

const FIELDS: ReadonlyArray<[keyof BackgroundLayer, string]> = [
  ["fill", "fill"], ["mask", "mask"], ["maskSize", "mask-size"], ["ink", "ink"], ["alpha", "alpha"],
];

function modeOf(background: Background, layer: BackgroundLayer): "fill" | "pattern" | "image" {
  if (layer.mask) return "pattern";
  return background.kind === "media" || background.kind === "unsplash" ? "image" : "fill";
}

export function applyBackground(
  target: BackgroundTarget,
  scope: RenderScope,
  background: Background | null,
  layer: BackgroundLayer | null,
): void {
  for (const [field, suffix] of FIELDS) {
    const name = `--osio-bgx-${scope}-${suffix}`;
    const value = layer?.[field];
    if (value) target.style.setProperty(name, value);
    else target.style.removeProperty(name);
  }
  if (background && layer) target.setAttribute(`data-osio-bg-${scope}`, modeOf(background, layer));
  else target.removeAttribute(`data-osio-bg-${scope}`);
}
