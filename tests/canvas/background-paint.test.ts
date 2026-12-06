/**
 * Painting one scope (H3): an upload is signed under the scope's authority before it is drawn
 * (HC19), an Unsplash photo is hotlinked as stored (HC16), and a stale paint never lands.
 */

import assert from "node:assert/strict";
import test from "node:test";

import { paintScope } from "@/features/backgrounds/model/paintScope";
import type { BackgroundTarget } from "@/shared/lib/background/applyBackgrounds";
import type { MediaSigner } from "@/shared/lib/media/mediaSigner";

const MEDIA = "/api/media/uploads/0b5c9a52-6a8e-4c39-9d1e-2f0c3a4b5c6d/" + "a".repeat(64) + ".png";

function fakes() {
  const props = new Map<string, string>();
  const attrs = new Map<string, string>();
  const signed: Array<[string, string | null | undefined]> = [];
  const target: BackgroundTarget = {
    style: { setProperty: (n, v) => void props.set(n, v), removeProperty: (n) => { props.delete(n); return ""; } },
    setAttribute: (n, v) => void attrs.set(n, v),
    removeAttribute: (n) => void attrs.delete(n),
  };
  const signer: MediaSigner = {
    peek: () => ({ kind: "pending" }),
    sign: async (path, authority) => { signed.push([path, authority]); return `${path}?sig=ok`; },
    forget: () => undefined,
  };
  return { target, props, attrs, signed, signer };
}

const noTiles = () => null;

test("an upload is signed under the workspace authority, then drawn as an image", async () => {
  const { target, props, attrs, signed, signer } = fakes();
  await paintScope(target, "sidebar", { kind: "media", mediaId: MEDIA }, { authority: "workspace:w1", signer, patternTile: noTiles, isCurrent: () => true });
  assert.deepEqual(signed, [[MEDIA, "workspace:w1"]]);
  assert.equal(props.get("--osio-bgx-sidebar-fill"), `url("${MEDIA}?sig=ok")`);
  assert.equal(attrs.get("data-osio-bg-sidebar"), "image");
});

test("an Unsplash photo is hotlinked from images.unsplash.com unsigned", async () => {
  const { target, props, signed, signer } = fakes();
  const url = "https://images.unsplash.com/photo-1?w=1600";
  await paintScope(target, "page", { kind: "unsplash", id: "abc", url, credit: { name: "A B", username: "ab" } }, { authority: "p1", signer, patternTile: noTiles, isCurrent: () => true });
  assert.equal(signed.length, 0);
  assert.equal(props.get("--osio-bgx-page-fill"), `url("${url}")`);
});

test("a paint that is no longer current leaves the target untouched", async () => {
  const { target, attrs, signer } = fakes();
  await paintScope(target, "page", { kind: "media", mediaId: MEDIA }, { authority: "p1", signer, patternTile: noTiles, isCurrent: () => false });
  assert.equal(attrs.size, 0);
});

test("null clears the scope", async () => {
  const { target, attrs, signer } = fakes();
  attrs.set("data-osio-bg-page", "fill");
  await paintScope(target, "page", null, { authority: "p1", signer, patternTile: noTiles, isCurrent: () => true });
  assert.equal(attrs.has("data-osio-bg-page"), false);
});
