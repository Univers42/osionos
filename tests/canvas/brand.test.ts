// The static files a browser reads before any script runs (index.html, the web manifest,
// the tab icon) cannot import the brand module, so they are copies. These tests are what
// keeps the copies equal to it: a rename is one edit in brand.ts plus whatever fails here.

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

import { BRAND, brandTitle } from "../../src/shared/config/brand.ts";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("index.html carries the brand's title and description", () => {
  const html = read("index.html");
  assert.ok(html.includes(`<title>${brandTitle()}</title>`), "title");
  assert.ok(html.includes(`content="${BRAND.description}"`), "meta description");
});

test("the web manifest names the app as the brand does and ships raster icons", () => {
  const manifest = JSON.parse(read("public/manifest.webmanifest"));
  assert.equal(manifest.name, BRAND.name);
  assert.equal(manifest.short_name, BRAND.name);
  assert.equal(manifest.description, BRAND.description);
  for (const icon of manifest.icons) assert.ok(existsSync(new URL(`../../public${icon.src}`, import.meta.url)), icon.src);
  assert.ok(manifest.icons.some((icon: { sizes: string }) => icon.sizes === "512x512"), "an installable 512 px icon");
});

test("the mark the brand points at exists and is labelled with the brand name", () => {
  const mark = read(`public${BRAND.markUrl}`);
  assert.match(mark, new RegExp(`aria-label="${BRAND.name}"`));
});

test("a page title puts the page first and the brand last", () => {
  assert.equal(brandTitle("Roadmap"), `Roadmap — ${BRAND.name}`);
  assert.equal(brandTitle(), `${BRAND.name} — ${BRAND.tagline}`);
});
