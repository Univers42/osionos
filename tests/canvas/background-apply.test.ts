/**
 * The CSSOM renderer (H3 HC18): every value reaches the page through style.setProperty on
 * custom properties, never through a style string, and a cleared scope leaves nothing behind.
 */

import assert from "node:assert/strict";
import test from "node:test";

import { applyBackground, type BackgroundTarget } from "@/shared/lib/background/applyBackgrounds";

function fakeTarget() {
  const props = new Map<string, string>();
  const attrs = new Map<string, string>();
  const target: BackgroundTarget = {
    style: {
      setProperty: (name, value) => void props.set(name, value),
      removeProperty: (name) => { props.delete(name); return ""; },
    },
    setAttribute: (name, value) => void attrs.set(name, value),
    removeAttribute: (name) => void attrs.delete(name),
  };
  return { target, props, attrs };
}

const patternLayer = { fill: null, mask: 'url("/a.svg")', maskSize: "20px 20px", ink: "var(--x)", alpha: "0.12" };

test("a pattern sets its declared vars and names the pattern mode", () => {
  const { target, props, attrs } = fakeTarget();
  applyBackground(target, "sidebar", { kind: "pattern", id: "hero-aztec" }, patternLayer);
  assert.equal(attrs.get("data-osio-bg-sidebar"), "pattern");
  assert.equal(props.get("--osio-bgx-sidebar-mask"), 'url("/a.svg")');
  assert.equal(props.get("--osio-bgx-sidebar-alpha"), "0.12");
  assert.equal(props.has("--osio-bgx-sidebar-fill"), false);
});

test("a photo is the image mode, a colour is the fill mode", () => {
  const { target, attrs } = fakeTarget();
  const flat = { fill: 'url("/x.png")', mask: null, maskSize: null, ink: null, alpha: null };
  applyBackground(target, "page", { kind: "media", mediaId: "/api/media/uploads/x" }, flat);
  assert.equal(attrs.get("data-osio-bg-page"), "image");
  applyBackground(target, "messenger", { kind: "solid", token: "blue" }, { ...flat, fill: "linear-gradient(red, red)" });
  assert.equal(attrs.get("data-osio-bg-messenger"), "fill");
});

test("a null layer clears every var and the attribute of that scope only", () => {
  const { target, props, attrs } = fakeTarget();
  applyBackground(target, "page", { kind: "pattern", id: "hero-aztec" }, patternLayer);
  applyBackground(target, "sidebar", { kind: "pattern", id: "hero-aztec" }, patternLayer);
  applyBackground(target, "page", null, null);
  assert.equal(attrs.has("data-osio-bg-page"), false);
  assert.equal([...props.keys()].some((name) => name.startsWith("--osio-bgx-page-")), false);
  assert.equal(attrs.get("data-osio-bg-sidebar"), "pattern");
});

test("a picker tile is its own preview scope", () => {
  const { target, props, attrs } = fakeTarget();
  applyBackground(target, "preview", { kind: "pattern", id: "hero-aztec" }, patternLayer);
  assert.equal(attrs.get("data-osio-bg-preview"), "pattern");
  assert.equal(props.get("--osio-bgx-preview-mask-size"), "20px 20px");
});
