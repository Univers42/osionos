// The shared right-click menu draws over the sidebar (z 30): at z-raised (10) the "This computer" header
// menu sat under the Explorer's own rows (ctxmenu smoke 2026-12-15, shots-menus/02). Its backdrop is on
// the same layer, so a press on the sidebar reaches it and closes the menu.
import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ContextMenu } from "@/shared/ui/molecules/ContextMenu";

test("the menu and its backdrop sit on the popover layer, above the sidebar", () => {
  const html = renderToStaticMarkup(React.createElement(ContextMenu<"a">, {
    at: { x: 1, y: 1 }, label: "m", items: [{ id: "a", label: "A", group: 0 }], onRun: () => undefined, onClose: () => undefined,
  }));
  assert.equal(html.match(/z-\[var\(--osio-z-popover\)\]/g)?.length, 2, html);
  assert.doesNotMatch(html, /--osio-z-raised/);
});
