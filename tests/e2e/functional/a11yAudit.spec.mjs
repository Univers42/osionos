/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   a11yAudit.spec.mjs                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/30 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/30 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// WCAG 2.x A + AA, as axe-core checks it, on the surfaces every user meets (#224).
// Caveat: axe proves the absence of the machine-checkable failures only — roughly a third
// of the RGAA criteria. Keyboard order, meaningful alternatives and reading order still
// need a human pass; a green run here is not an AA claim.

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { openRailItem } from "../support/rail.mjs";

import {
  activateFirstEditor,
  clearAndTypePageTitle,
  createBlockViaSlash,
  createParagraphs,
  openFreshPage,
  openPageMenuPanel,
  selectText,
} from "../../browser/core/app.mjs";
import { insertInlineDatabase } from "../support/databaseHelpers.mjs";
import { openLauncher } from "../support/launcher.mjs";

const WCAG_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function violations(page, include) {
  const builder = new AxeBuilder({ page }).withTags(WCAG_AA);
  if (include) builder.include(include);
  const { violations: found } = await builder.analyze();
  return found.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes.slice(0, 4).map((n) => `${n.target.join(" ")}: ${n.failureSummary?.split("\n")[1] ?? ""}`),
    count: v.nodes.length,
  }));
}

const GRID_OWNS = {
  grid: ["rowgroup", "row"],
  rowgroup: ["row"],
  row: ["gridcell", "columnheader", "rowheader"],
};
const TRANSPARENT = new Set(["generic", "none", "presentation"]);

/** What Chrome's own accessibility tree puts where a grid allows only rows and cells. axe
 *  models every <tr> as a row, but Chrome drops a role-less row of a presentational table
 *  into the grid: its buttons became direct children of the grid (#224, measured). */
async function gridStructureFaults(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send("Accessibility.getFullAXTree");
  const byId = new Map(nodes.map((node) => [node.nodeId, node]));
  const faults = [];
  const owned = (node) => (node.childIds ?? []).flatMap((id) => {
    const child = byId.get(id);
    if (!child) return [];
    return child.ignored || TRANSPARENT.has(child.role?.value) ? owned(child) : [child];
  });
  const check = (node) => {
    const role = node.role.value;
    for (const child of owned(node)) {
      const childRole = child.role?.value;
      if (!GRID_OWNS[role].includes(childRole)) faults.push(`${role} > ${childRole} "${child.name?.value ?? ""}"`);
      else if (GRID_OWNS[childRole]) check(child);
    }
  };
  const grids = nodes.filter((node) => node.role?.value === "grid" && !node.ignored);
  grids.forEach(check);
  return { grids: grids.length, faults };
}

for (const theme of ["light", "dark"]) {
  test.describe(`WCAG AA, ${theme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((mode) => localStorage.setItem("osionos:theme-mode", mode), theme);
    });

    test("a page with text has no AA violation", async ({ page, baseURL }) => {
      await openFreshPage(page, baseURL);
      await createParagraphs(page, ["First paragraph", "Second paragraph"]);
      expect(await violations(page)).toEqual([]);
    });

    test("the slash menu has no AA violation", async ({ page, baseURL }) => {
      await openFreshPage(page, baseURL);
      await createParagraphs(page, ["x"]);
      await page.keyboard.press("End");
      await page.keyboard.type("/");
      await expect(page.getByRole("listbox").or(page.getByRole("menu")).first()).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });

    test("the settings pane has no AA violation", async ({ page, baseURL }) => {
      await openFreshPage(page, baseURL);
      await page.getByRole("tab", { name: "Settings", exact: true }).click();
      await expect(page.getByRole("button", { name: "Appearance", exact: true })).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });

    test("the page menu has no AA violation", async ({ page, baseURL }) => {
      await openFreshPage(page, baseURL);
      await openPageMenuPanel(page, "appearance");
      expect(await violations(page)).toEqual([]);
    });

    test("an inline database has no AA violation", async ({ page }) => {
      const block = await insertInlineDatabase(page);
      await expect(block.locator('[aria-label="Add property"]')).toBeVisible();
      expect(await violations(page)).toEqual([]);
      expect(await gridStructureFaults(page)).toEqual({ grids: 1, faults: [] });
    });

    test("the search palette has no AA violation", async ({ page, baseURL }) => {
      await openFreshPage(page, baseURL);
      await (await openLauncher(page)).fill("Getting");
      await expect(page.getByRole("option").first()).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });

    // LC5: the empty query shows Suggestions (or their empty note) inside the open dialog.
    test("the launcher with an empty query has no AA violation", async ({ page, baseURL }) => {
      await openFreshPage(page, baseURL);
      await openLauncher(page);
      await expect(page.getByRole("dialog", { name: "Search" })).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });

    // L3: the action panel is a second listbox inside the same dialog.
    test("the launcher's action panel has no AA violation", async ({ page, baseURL }) => {
      await openFreshPage(page, baseURL);
      await clearAndTypePageTitle(page, "Zq audit");
      const input = await openLauncher(page);
      await input.fill("Zq audit");
      await expect(page.getByRole("option").first()).toHaveAccessibleName(/^Zq audit/);
      await input.press("Control+k");
      await expect(page.getByRole("listbox", { name: "Actions for Zq audit" })).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });

    // The settings, ask and help modes add their own chip, hint and rows to the bar.
    for (const prefix of [":", "/", "?"]) {
      test(`the bar's "${prefix}" mode has no AA violation`, async ({ page, baseURL }) => {
        await openFreshPage(page, baseURL);
        await (await openLauncher(page)).fill(prefix);
        await expect(page.getByRole("option").first()).toBeVisible();
        expect(await violations(page)).toEqual([]);
      });
    }

    // The Connect button sat inside each person option: a control in a control, out of
    // keyboard reach, since focus stays on the combobox. The option opens the profile tab,
    // which carries the reachable Connect button (#224).
    test("people results have no AA violation, and Enter opens the person's profile", async ({ page, baseURL }) => {
      await page.route("**/src/shared/api/client.ts", async (route) => {
        const response = await route.fetch();
        const body = (await response.text()).replace(/("VITE_API_URL":\s*)""/, `$1"${new URL(baseURL).origin}"`);
        await route.fulfill({ response, body });
      });
      await page.route("**/api/directory/search**", (route) => route.fulfill({ json: { people: [
        { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", name: "Ada Lovelace", username: "ada", avatar: null, headline: "Mathematician", online: false },
      ] } }));
      await openFreshPage(page, baseURL);
      const search = await openLauncher(page);
      await search.fill("user:ada");
      const person = page.getByRole("option", { name: /Ada Lovelace/ });
      await expect(person).toBeVisible();
      expect(await violations(page)).toEqual([]);
      await expect(person.getByRole("button")).toHaveCount(0);
      await page.screenshot({ path: test.info().outputPath("people-results.png"), animations: "disabled" });

      await search.press("Enter");
      await expect(page.locator("[data-osio-tabstrip] .osio-tab[data-active]").filter({ hasText: "Ada Lovelace" }).first()).toBeVisible();
    });

    test("the marketplace has no AA violation", async ({ page, baseURL }) => {
      await openFreshPage(page, baseURL);
      await openRailItem(page, "Marketplace");
      await expect(page.locator('[data-sidebar-panel="marketplace"]:not([hidden])')).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });

    test("the inline text selection toolbar has no AA violation", async ({ page, baseURL }) => {
      await openFreshPage(page, baseURL);
      const editor = await activateFirstEditor(page);
      await editor.type("Sample sentence for testing inline formatting selection toolbar.");
      await selectText(editor, "testing");
      const toolbar = page.getByTestId("inline-selection-toolbar");
      await expect(toolbar).toBeVisible();
      expect(await violations(page, '[data-testid="inline-selection-toolbar"]')).toEqual([]);
    });

    test("the block drag handle satisfies WCAG 2.2 target size and focus visibility", async ({ page, baseURL }) => {
      await openFreshPage(page, baseURL);
      const editor = await activateFirstEditor(page);
      await editor.type("Test paragraph for block drag handle inspection.");
      // The typed block: .first() could be a hidden block on the kept Home tab.
      const block = editor.locator('xpath=ancestor::*[@data-testid="draggable-block"][1]');
      await block.hover();
      const handle = block.locator('> [data-testid="block-drag-handle"]');
      await expect(handle).toBeAttached();
      const box = await handle.boundingBox();
      expect(box).toBeDefined();
      expect(box.width).toBeGreaterThanOrEqual(24);
      expect(box.height).toBeGreaterThanOrEqual(24);
      await handle.focus();
      const opacity = await handle.evaluate((el) => window.getComputedStyle(el).opacity);
      expect(Number(opacity)).toBeGreaterThan(0);
    });

    test("toggle and collapse controls satisfy WCAG 2.2 target size and focus visibility", async ({ page, baseURL }) => {
      await openFreshPage(page, baseURL);
      await createBlockViaSlash(page, "toggle", "Toggle");
      const toggleBtn = page.getByRole("button", { name: /expand toggle|collapse toggle/i });
      await expect(toggleBtn).toBeVisible();
      const toggleBox = await toggleBtn.boundingBox();
      expect(toggleBox).toBeDefined();
      expect(toggleBox.width).toBeGreaterThanOrEqual(24);
      expect(toggleBox.height).toBeGreaterThanOrEqual(24);
      await toggleBtn.focus();
      await expect(toggleBtn).toHaveClass(/focus-visible:ring-2/);
    });

    test("todo due date controls satisfy WCAG 2.2 target size and focus visibility", async ({ page, baseURL }) => {
      await openFreshPage(page, baseURL);
      await createBlockViaSlash(page, "todo", "To-do");
      const addDateBtn = page.getByRole("button", { name: "Add date" });
      await expect(addDateBtn).toBeAttached();
      const box = await addDateBtn.boundingBox();
      expect(box).toBeDefined();
      expect(box.width).toBeGreaterThanOrEqual(24);
      expect(box.height).toBeGreaterThanOrEqual(24);
      await addDateBtn.focus();
      await expect(addDateBtn).toHaveClass(/focus-visible:ring-2/);
    });

    test("table add axis flyout controls satisfy WCAG 2.2 target size and focus visibility", async ({ page, baseURL }) => {
      await openFreshPage(page, baseURL);
      await createBlockViaSlash(page, "table", "Table");
      const addRowBtn = page.getByRole("button", { name: "Add row" });
      await expect(addRowBtn).toBeAttached();
      await addRowBtn.focus();
      const add2Btn = page.getByRole("button", { name: "Add 2 rows" });
      await expect(add2Btn).toBeVisible();
      const box = await add2Btn.boundingBox();
      expect(box).toBeDefined();
      expect(box.width).toBeGreaterThanOrEqual(24);
      expect(box.height).toBeGreaterThanOrEqual(24);
      await add2Btn.focus();
      await expect(add2Btn).toHaveClass(/focus-visible:ring-2/);
    });
  });
}
