/**
 * The background model (H3): the resolver's fallback chain, the token-only fill mapping, and
 * the url() escape the CSSOM renderer relies on (HC18).
 */

import assert from "node:assert/strict";
import test from "node:test";

import { backgroundLayer, cssUrl, resolveBackground, type Background } from "@/shared/lib/background/background";

const dots: Background = { kind: "pattern", id: "hero-polka-dots", fg: "blue" };
const teal: Background = { kind: "solid", token: "green" };
const patternTile = (id: string) => (id === "hero-polka-dots" ? { url: "/assets/polka-dots.svg", width: 20, height: 20 } : null);

test("a page's own background wins, then the workspace default, then nothing", () => {
  assert.deepEqual(resolveBackground("page", { page: teal, workspace: { workspace: dots } }), teal);
  assert.deepEqual(resolveBackground("page", { page: undefined, workspace: { workspace: dots } }), dots);
  assert.equal(resolveBackground("page", { page: undefined, workspace: null }), null);
});

test("an explicit none on the page overrides the workspace default", () => {
  assert.equal(resolveBackground("page", { page: { kind: "none" }, workspace: { workspace: dots } }), null);
});

test("messenger and sidebar read only their own scope, never the workspace default", () => {
  assert.deepEqual(resolveBackground("messenger", { workspace: { messenger: teal, workspace: dots } }), teal);
  assert.equal(resolveBackground("sidebar", { workspace: { workspace: dots } }), null);
});

test("an invalid stored value is ignored rather than drawn", () => {
  const raw = { kind: "solid", token: "red; background: url(//evil)" } as unknown as Background;
  assert.deepEqual(resolveBackground("page", { page: raw, workspace: { workspace: dots } }), dots);
  assert.equal(resolveBackground("sidebar", { workspace: { sidebar: raw } }), null);
});

test("solid and gradient fills are palette token var()s only", () => {
  assert.deepEqual(backgroundLayer(teal, { patternTile, imageUrl: null }), {
    fill: "linear-gradient(var(--osio-block-tint-green-bg), var(--osio-block-tint-green-bg))", mask: null, maskSize: null, ink: null, alpha: null,
  });
  const gradient = backgroundLayer({ kind: "gradient", from: "accent", to: "pink" }, { patternTile, imageUrl: null });
  assert.equal(gradient?.fill, "linear-gradient(135deg, var(--osio-accent-subtle), var(--osio-block-tint-pink-bg))");
});

test("a pattern is a token-coloured mask over an optional token fill", () => {
  assert.deepEqual(backgroundLayer({ ...dots, opacity: 0.2 }, { patternTile, imageUrl: null }), {
    fill: null, mask: 'url("/assets/polka-dots.svg")', maskSize: "20px 20px",
    ink: "var(--osio-block-tint-blue-fg)", alpha: "0.2",
  });
  assert.equal(backgroundLayer({ kind: "pattern", id: "hero-aztec" }, { patternTile, imageUrl: null }), null);
});

test("an image is drawn only once its URL is known", () => {
  const media: Background = { kind: "media", mediaId: `/api/media/uploads/${"a".repeat(8)}-aaaa-aaaa-aaaa-${"a".repeat(12)}/${"b".repeat(64)}.png` };
  assert.equal(backgroundLayer(media, { patternTile, imageUrl: null }), null);
  assert.equal(backgroundLayer(media, { patternTile, imageUrl: "blob:x" })?.fill, 'url("blob:x")');
});

test("cssUrl escapes everything that could leave the string", () => {
  assert.equal(cssUrl('a"b\\c\nd)'), 'url("a\\22 b\\5c c\\a d)")');
});
