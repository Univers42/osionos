/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   e2e-kept-tab-scope.test.ts                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// A pane keeps its recent tabs mounted under an inert wrapper (PaneView TabSlot, 4396f8d5a), so
// a page-wide `page.locator(".osionos-page")` also matches the hidden Home tab: `.first()` and
// strict matches then race on which tab rendered first. Four CI rounds failed on that class
// (2026-12-06). A page-content locator goes through `shown()` (tests/browser/core/app.mjs).
// Caveat: a regex scan over `page.locator|getByTestId|getByLabel(<literal>)` lines and the
// block drag-handle and page-cover `getByRole`, so it under-reports. It misses a selector held in a constant
// or built by a helper, a receiver not named `page` (`popup`, `frame`), any other `getByRole`
// that lands in a kept tab, and every `document.querySelector` inside `evaluate`. It accepts a line that mentions LIVE, `:visible`,
// `visible: true` or `data-tab-visible` anywhere, even for another call on that line. Escape
// hatch for a query that must see every tab: an `// all-tabs: <reason>` comment on the line or
// the line above.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const TESTS = new URL("../", import.meta.url);
const SCANNED = ["e2e/", "browser/"];
const HELPER_HOME = "browser/core/app.mjs";
const PAGE_CONTENT =
  /data-block-id|data-block-type|draggable-block|osionos-page|osionos-database-block|osionos-layout-cell|contenteditable|aria-multiline|block-drag-handle|cursor-ns-resize|data-placeholder-block|page-cover|^Page title$/;
const PAGE_WIDE_CALL = /\bpage\.(?:locator|getByTestId|getByLabel)\((["'`])/g;
const PAGE_WIDE_DRAG_HANDLE = /\bpage\s*\.getByRole\([^)]*(?:Drag to reorder block|(?:Add|Change|Remove) cover)/;
const SCOPED = /LIVE|data-tab-visible|:visible|visible: true|all-tabs:/;

function specFiles(dir: string): string[] {
  return readdirSync(new URL(dir, TESTS), { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(".mjs"))
    .map((name) => dir + name)
    .filter((path) => path !== HELPER_HOME);
}

function unscopedPageContent(source: string): number[] {
  const lines = source.split("\n");
  const hits: number[] = [];
  lines.forEach((line, index) => {
    if (SCOPED.test(line) || /all-tabs:/.test(lines[index - 1] ?? "")) return;
    if (PAGE_WIDE_DRAG_HANDLE.test(line)) hits.push(index + 1);
    for (const call of line.matchAll(PAGE_WIDE_CALL)) {
      const start = (call.index ?? 0) + call[0].length;
      const literal = line.slice(start, line.indexOf(call[1], start));
      const isHasFilter = /has:\s*$/.test(line.slice(0, call.index));
      if (PAGE_CONTENT.test(literal) && !isHasFilter) hits.push(index + 1);
    }
  });
  return hits;
}

test("the scan flags a page-wide page-content locator and accepts the scoped forms", () => {
  assert.deepEqual(unscopedPageContent(`page.locator(".osionos-page").first()`), [1]);
  assert.deepEqual(unscopedPageContent(`page.locator('[data-block-id="a"]')`), [1]);
  assert.deepEqual(unscopedPageContent(`shown(page, ".osionos-page").first()`), []);
  assert.deepEqual(unscopedPageContent("page.locator(`[data-block-id]${LIVE}`)"), []);
  assert.deepEqual(unscopedPageContent(`// all-tabs: why\npage.locator(".osionos-page")`), []);
  assert.deepEqual(unscopedPageContent(`row.filter({ has: page.locator("[data-block-id]") })`), []);
  assert.deepEqual(unscopedPageContent(`page.locator(".sidebar").first()`), []);
  assert.deepEqual(unscopedPageContent(`page.getByTestId("draggable-block").nth(1)`), [1]);
  assert.deepEqual(unscopedPageContent(`page.getByLabel("Page title")`), [1]);
  assert.deepEqual(unscopedPageContent(`page.getByRole("button", { name: /Drag to reorder block/i })`), [1]);
  assert.deepEqual(unscopedPageContent(`page.getByTestId("page-cover-media").innerHTML()`), [1]);
  assert.deepEqual(unscopedPageContent(`page.getByRole("button", { name: /Change cover/i })`), [1]);
  assert.deepEqual(unscopedPageContent(`page.getByTestId("app-topbar")`), []);
});

test("no e2e or browser spec queries page content across the kept tabs", () => {
  const offenders = SCANNED.flatMap(specFiles).flatMap((path) =>
    unscopedPageContent(readFileSync(new URL(path, TESTS), "utf8")).map((line) => `tests/${path}:${line}`),
  );
  assert.deepEqual(offenders, [], "use shown(page, selector) from tests/browser/core/app.mjs");
});
