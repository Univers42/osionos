// WB47: a tab's content learns whether its tab is the shown one in its pane, so a files frame can
// tell its page when it is hidden (the host's active tab, never document visibility).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { TabShownContext, useTabShown } from "../../src/shared/ui/tab-shown/tabShown";

const Probe = () => React.createElement("i", null, String(useTabShown()));

test("WB47: content outside a pane's tab counts as shown", () => {
  assert.equal(renderToStaticMarkup(React.createElement(Probe)), "<i>true</i>");
});

test("WB47: a hidden tab's content reads hidden", () => {
  const markup = renderToStaticMarkup(React.createElement(TabShownContext.Provider, { value: false }, React.createElement(Probe)));
  assert.equal(markup, "<i>false</i>");
});

test("WB47: a pane's tab slot provides whether it is the shown tab, and a file tab posts it to its page", () => {
  const pane = readFileSync(new URL("../../src/widgets/workspace-grid/ui/PaneView.tsx", import.meta.url), "utf8");
  assert.match(pane, /<TabShownContext\.Provider value=\{!hidden\}>/);
  const fileTab = readFileSync(new URL("../../src/features/machines/ui/DesktopFileTab.tsx", import.meta.url), "utf8");
  assert.match(fileTab, /post\(\{ type: EDITOR_SHOWN, shown \}\)/);
});
