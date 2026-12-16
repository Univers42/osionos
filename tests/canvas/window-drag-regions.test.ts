/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   window-drag-regions.test.ts                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */
// On macOS a real mouse-down inside the top bar's drag region moves the window unless the element
// under the pointer is no-drag (the owner's Mac 0.6.81: panel options took keys but every click
// went to the window). The no-drag selectors must cover every interactive role and the floating
// layers that paint over the bar from outside it (the one-bar launcher, the title menus' popup).

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync("src/app/styles/shell.css", "utf8");
const noDragSelectors = [...css.matchAll(/([^{}]+)\{[^}]*-webkit-app-region:\s*no-drag[^}]*\}/g)].map((match) => match[1]);

const INTERACTIVE = [
  "button", "a", "input", "select", "textarea", "label", "[contenteditable]", "[tabindex]",
  '[role="button"]', '[role="menuitem"]', '[role="menuitemcheckbox"]', '[role="menuitemradio"]',
  '[role="combobox"]', '[role="option"]', '[role="listbox"]', '[role="menu"]', '[role="dialog"]', '[role="tab"]',
];

test("the top bar stays draggable by its empty background", () => {
  assert.match(css, /\[data-window-drag\]\s*\{\s*-webkit-app-region:\s*drag;/);
});

test("every interactive role and control is no-drag", () => {
  assert.ok(noDragSelectors.length > 0, "shell.css has no no-drag rule");
  for (const part of INTERACTIVE) {
    assert.ok(noDragSelectors.some((selector) => selector.includes(part)), `no-drag misses ${part}`);
  }
});

test("the floating layers over the bar are no-drag without needing to sit inside it", () => {
  // They portal to <body>, so a rule scoped to [data-window-drag] descendants never matches them.
  for (const layer of ["[data-glass-popup]", ".osio-launcher-panel"]) {
    assert.ok(
      noDragSelectors.some((selector) => selector.includes(layer) && !selector.includes("[data-window-drag]")),
      `${layer} is only no-drag inside the bar, or not at all`,
    );
  }
});
