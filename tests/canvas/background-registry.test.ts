/**
 * The Hero Patterns registry (H3) matches the bridge's closed id list and the SVGs on disk,
 * and every vendored SVG is inert: a mask drawn in #000, with no script, link or nested url().
 */

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

import { HERO_PATTERNS } from "@/shared/lib/background/heroPatterns";
import { HERO_PATTERN_IDS } from "../../scripts/bridge-background-rules.mjs";

const DIR = new URL("../../src/shared/lib/background/hero-patterns/", import.meta.url);
const svgSlugs = readdirSync(DIR).filter((file) => file.endsWith(".svg")).map((file) => file.slice(0, -4)).sort();

test("the registry, the bridge's id list and the files on disk name the same 27 patterns", () => {
  const registry = HERO_PATTERNS.map((pattern) => pattern.slug).sort();
  assert.equal(registry.length, 27);
  assert.deepEqual(registry, [...HERO_PATTERN_IDS].sort());
  assert.deepEqual(svgSlugs, registry);
});

test("every pattern has a name and a positive tile size", () => {
  for (const pattern of HERO_PATTERNS) {
    assert.ok(pattern.name.length > 0, pattern.slug);
    assert.ok(pattern.width > 0 && pattern.height > 0, pattern.slug);
  }
});

test("every vendored SVG is an inert #000 mask", () => {
  const allowedTags = new Set(["svg", "g", "path", "rect", "circle", "polygon", "ellipse"]);
  for (const slug of svgSlugs) {
    const svg = readFileSync(new URL(`${slug}.svg`, DIR), "utf8");
    assert.doesNotMatch(svg, /<script|href|url\(|on[a-z]+=|<!|<\?xml-stylesheet|<style/i, slug);
    for (const [, tag] of svg.matchAll(/<([a-zA-Z]+)/g)) assert.ok(allowedTags.has(tag), `${slug}: <${tag}>`);
    for (const [, fill] of svg.matchAll(/fill="([^"]*)"/g)) assert.ok(fill === "#000" || fill === "none", `${slug}: fill ${fill}`);
  }
});
