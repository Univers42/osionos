/** The GeoPattern-style generator (H3): seeded, deterministic, and an inert black mask for every style. */

import assert from "node:assert/strict";
import test from "node:test";

import { geoPattern } from "@/shared/lib/background/geo/geoPattern";
import { GEO_STYLES } from "../../scripts/bridge-background-rules.mjs";

test("the same seed draws the same tile; another seed draws another", () => {
  for (const style of GEO_STYLES) {
    assert.deepEqual(geoPattern(style, "osionos"), geoPattern(style, "osionos"), style);
    assert.notEqual(geoPattern(style, "osionos").svg, geoPattern(style, "groot").svg, style);
  }
});

test("every style is a sized SVG of black shapes with no link or script", () => {
  for (const style of GEO_STYLES) {
    const tile = geoPattern(style, "seed");
    assert.ok(tile.width > 0 && tile.height > 0, style);
    assert.match(tile.svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="\d+(\.\d+)?" height="\d+(\.\d+)?">/, style);
    assert.doesNotMatch(tile.svg, /script|href|url\(/i, style);
    for (const [, fill] of tile.svg.matchAll(/fill="([^"]*)"/g)) assert.equal(fill, "black", style);
  }
});
