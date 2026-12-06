/**
 * Pattern id → mask tile (H3). Browser-only (Vite glob + data: URLs) and imported lazily by the
 * backgrounds host and the picker, so the 27 SVG URLs never reach the entry chunk.
 * A geo tile is seeded by a fixed string: the same id draws the same tile for every member.
 */

import type { PatternTile } from "./background";
import { geoPattern, type GeoStyle } from "./geo/geoPattern";
import { HERO_PATTERNS } from "./heroPatterns";
import { GEO_STYLES } from "../../../../scripts/bridge-background-rules.mjs";

const heroUrls = import.meta.glob<string>("./hero-patterns/*.svg", { query: "?url", import: "default", eager: true });
const tiles = new Map<string, PatternTile>();

for (const { slug, width, height } of HERO_PATTERNS) {
  const url = heroUrls[`./hero-patterns/${slug}.svg`];
  if (url) tiles.set(`hero-${slug}`, { url, width, height });
}

export function patternTile(id: string): PatternTile | null {
  const known = tiles.get(id);
  const style = id.slice(4) as GeoStyle;
  if (known || !id.startsWith("geo-") || !GEO_STYLES.includes(style)) return known ?? null;
  const { svg, width, height } = geoPattern(style, "osionos");
  const tile = { url: `data:image/svg+xml,${encodeURIComponent(svg)}`, width, height };
  tiles.set(id, tile);
  return tile;
}
