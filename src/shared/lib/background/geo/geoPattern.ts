/**
 * A GeoPattern-style tile (idea: Jason Long's geo_pattern, MIT — see LICENSE.md here): a seed
 * string picks the shape size and a per-cell opacity, so one style yields a stable tile per seed.
 * Every shape is drawn in black; the theme colours the tile as a mask, like the Hero Patterns.
 *
 * Caveat: tiles are not wrap-corrected the way geo_pattern's are — the edge hexagons and
 * triangles are clipped, so a faint seam shows every tile at high opacity; squares, circles
 * and diamonds tile cleanly. Lower the opacity or pick another style if the seam shows.
 */

export type GeoStyle = "hexagons" | "triangles" | "squares" | "diamonds" | "circles";
export interface GeoTile { readonly svg: string; readonly width: number; readonly height: number }

const GRID = 6;

/** FNV-1a then mulberry32: a seed string becomes a stream of numbers in [0, 1). */
function seededRandom(seed: string): () => number {
  let state = 0x811c9dc5;
  for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 0x01000193);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const round = (value: number) => Math.round(value * 100) / 100;
const shape = (body: string, opacity: number) => body.replace("/>", ` fill="black" fill-opacity="${round(opacity)}"/>`);
const points = (list: [number, number][]) => list.map(([x, y]) => `${round(x)},${round(y)}`).join(" ");

type Cell = (col: number, row: number, size: number) => string;

const CELLS: Record<GeoStyle, { readonly cell: Cell; readonly step: (size: number) => [number, number] }> = {
  squares: { step: (size) => [size, size], cell: (col, row, size) => `<rect x="${col * size}" y="${row * size}" width="${size}" height="${size}"/>` },
  circles: {
    step: (size) => [size, size],
    cell: (col, row, size) => `<circle cx="${col * size + size / 2}" cy="${row * size + size / 2}" r="${round(size / 2.4)}"/>`,
  },
  diamonds: {
    step: (size) => [size, size],
    cell: (col, row, size) => {
      const [x, y, half] = [col * size, row * size, size / 2];
      return `<polygon points="${points([[x + half, y], [x + size, y + half], [x + half, y + size], [x, y + half]])}"/>`;
    },
  },
  triangles: {
    step: (size) => [size / 2, size],
    cell: (col, row, size) => {
      const [x, y] = [col * (size / 2), row * size];
      const up = (col + row) % 2 === 0;
      const tri: [number, number][] = up ? [[x, y + size], [x + size / 2, y], [x + size, y + size]] : [[x, y], [x + size, y], [x + size / 2, y + size]];
      return `<polygon points="${points(tri)}"/>`;
    },
  },
  hexagons: {
    step: (size) => [size * 1.5, size * Math.sqrt(3)],
    cell: (col, row, size) => {
      const height = size * Math.sqrt(3);
      const [cx, cy] = [col * size * 1.5 + size, row * height + (col % 2 ? height : height / 2)];
      const corners = Array.from({ length: 6 }, (_, index): [number, number] =>
        [cx + size * Math.cos((Math.PI / 3) * index), cy + size * Math.sin((Math.PI / 3) * index)]);
      return `<polygon points="${points(corners)}"/>`;
    },
  },
};

export function geoPattern(style: GeoStyle, seed: string): GeoTile {
  const random = seededRandom(`${style}:${seed}`);
  const size = 14 + Math.floor(random() * 16);
  const { cell, step } = CELLS[style];
  const [stepX, stepY] = step(size);
  const shapes: string[] = [];
  for (let row = 0; row < GRID; row += 1) {
    for (let col = 0; col < GRID; col += 1) shapes.push(shape(cell(col, row, size), 0.15 + random() * 0.85));
  }
  const [width, height] = [round(stepX * GRID), round(stepY * GRID)];
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${shapes.join("")}</svg>`,
    width,
    height,
  };
}
