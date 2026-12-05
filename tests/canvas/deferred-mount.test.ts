import assert from "node:assert/strict";
import test from "node:test";

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { DeferredMount } from "@/entities/block/ui/DeferredMount";

// The editor defers its database blocks on a phone only (418da51e1 was a phone-home change but
// deferred them on every screen, and the desktop Home lost its galleries until scrolled).
// ReadOnlyBlock's plain deferral of `deferMount` blocks still applies on every screen.
function render(phone: boolean, props: { phoneOnly?: boolean }): string {
  const scope = globalThis as unknown as Record<string, unknown>;
  scope.IntersectionObserver = class {};
  scope.window = { matchMedia: () => ({ matches: phone }) };
  return renderToStaticMarkup(React.createElement(DeferredMount, props, React.createElement("span", null, "block")));
}

test("a phone-only deferral mounts at once on a wide screen", () => {
  assert.match(render(false, { phoneOnly: true }), /<span>block<\/span>/);
});

test("a phone-only deferral waits for the viewport on a phone", () => {
  assert.doesNotMatch(render(true, { phoneOnly: true }), /block/);
});

test("a plain deferral waits for the viewport on a wide screen", () => {
  assert.doesNotMatch(render(false, {}), /block/);
});
