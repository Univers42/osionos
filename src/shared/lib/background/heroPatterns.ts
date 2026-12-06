/**
 * The Hero Patterns registry as data (groot track H, H3): one row per vendored SVG in
 * ./hero-patterns, by Steve Schoger, CC BY 4.0, modified: recoloured (see LICENSE.md there).
 * The SVGs are masks — every shape is drawn in #000 — so the theme's tokens colour them.
 * Only the picker and the pattern-URL map import this; the resolver works on ids alone.
 */

export interface HeroPattern {
  readonly slug: string;
  readonly name: string;
  /** The tile's intrinsic size in CSS pixels, used as the mask size. */
  readonly width: number;
  readonly height: number;
}

export const HERO_PATTERNS: readonly HeroPattern[] = [
  { slug: "4-point-stars", name: "4 Point Stars", width: 24, height: 24 },
  { slug: "aztec", name: "Aztec", width: 32, height: 64 },
  { slug: "bamboo", name: "Bamboo", width: 16, height: 32 },
  { slug: "brick-wall", name: "Brick Wall", width: 42, height: 44 },
  { slug: "bubbles", name: "Bubbles", width: 100, height: 100 },
  { slug: "charlie-brown", name: "Charlie Brown", width: 20, height: 12 },
  { slug: "circuit-board", name: "Circuit Board", width: 304, height: 304 },
  { slug: "diagonal-stripes", name: "Diagonal Stripes", width: 40, height: 40 },
  { slug: "endless-clouds", name: "Endless Clouds", width: 56, height: 28 },
  { slug: "glamorous", name: "Glamorous", width: 180, height: 180 },
  { slug: "graph-paper", name: "Graph Paper", width: 100, height: 100 },
  { slug: "happy-intersection", name: "Happy Intersection", width: 88, height: 88 },
  { slug: "hexagons", name: "Hexagons", width: 28, height: 49 },
  { slug: "hideout", name: "Hideout", width: 40, height: 40 },
  { slug: "houndstooth", name: "Houndstooth", width: 24, height: 24 },
  { slug: "jigsaw", name: "Jigsaw", width: 192, height: 192 },
  { slug: "leaf", name: "Leaf", width: 80, height: 40 },
  { slug: "morphing-diamonds", name: "Morphing Diamonds", width: 60, height: 60 },
  { slug: "overlapping-circles", name: "Overlapping Circles", width: 80, height: 80 },
  { slug: "plus", name: "Plus", width: 60, height: 60 },
  { slug: "polka-dots", name: "Polka Dots", width: 20, height: 20 },
  { slug: "signal", name: "Signal", width: 84, height: 48 },
  { slug: "temple", name: "Temple", width: 152, height: 152 },
  { slug: "texture", name: "Texture", width: 4, height: 4 },
  { slug: "tic-tac-toe", name: "Tic Tac Toe", width: 64, height: 64 },
  { slug: "wiggle", name: "Wiggle", width: 52, height: 26 },
  { slug: "zig-zag", name: "Zig Zag", width: 40, height: 12 },
];
