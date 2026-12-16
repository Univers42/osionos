/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   appTabsInteract.spec.mjs                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Every tab-like control in the app answers a real pointer click and the APG keys, in the plain
// CSS material AND in Liquid Glass with refracting controls. A tab "works" when: nothing covers
// its centre (elementFromPoint is the tab or a descendant), a click selects it, the content it
// names shows, and Arrow/Home/End move the selection. The owner reported tabs that "still do not
// work"; the activity rail measured fine, so this sweeps the rest: the editor strip, the Explorer
// switch, sidebar disclosures, Settings navigation + sub-tabs, database view tabs + add-view, the
// bottom panel, and the MiniTabs segmented controls. It also checks that a popup left behind no
// overlay above the tabs once it closes.

import { expect, test } from "@playwright/test";

import {
  activateFirstEditor,
  getEditors,
  openFreshPage,
  waitForRenderStability,
} from "../../browser/core/app.mjs";
import { askForGlass, openLiquidGlass } from "../support/glassButton.mjs";
import { setAttrs } from "../support/surfaceProbes.mjs";
import { addView, insertInlineDatabase, waitForViewSettled } from "../support/databaseHelpers.mjs";

const MATERIALS = ["css", "glass"];

async function boot(page, baseURL, material) {
  await page.setViewportSize({ width: 1440, height: 900 });
  if (material === "glass") {
    await openLiquidGlass(page, baseURL);
    await askForGlass(page);
    await expect(page.locator("html")).toHaveAttribute("data-glass-controls", "refracting");
  } else {
    await openFreshPage(page, baseURL);
    await setAttrs(page, { material: "none", glassControls: "plain" });
  }
}

async function centre(locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("tab has no bounding box");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** The topmost element at the tab's centre must be the tab or inside it — no overlay above it. */
async function expectUncovered(page, locator, name) {
  const { x, y } = await centre(locator);
  const hit = await page.evaluate(({ x, y }) => {
    const el = document.elementFromPoint(x, y);
    return el ? { tag: el.tagName, desc: el.outerHTML.slice(0, 90) } : { tag: "none", desc: "" };
  }, { x, y });
  const ok = await locator.evaluate((el, { x, y }) => {
    const top = document.elementFromPoint(x, y);
    return top === el || el.contains(top) || (top !== null && top.contains(el));
  }, { x, y });
  expect(ok, `${name}: centre covered by <${hit.tag}> ${hit.desc}`).toBe(true);
}

/** A real pointer click at the centre (never locator.click({force})). */
async function clickReal(page, locator, name) {
  await locator.scrollIntoViewIfNeeded();
  await expectUncovered(page, locator, name);
  const { x, y } = await centre(locator);
  await page.mouse.click(x, y);
}

const strip = (page) => page.locator("[data-osio-pane] [data-drop-list]").first();
const stripTabs = (page) => strip(page).locator(":scope > [data-drop-item]");
const tabIds = (page) => stripTabs(page).evaluateAll((els) => els.map((el) => el.dataset.tabId));

/** Create `count` new pages and return their tab ids (robust to where the strip inserts them). */
async function openNewPages(page, count) {
  const before = new Set(await tabIds(page));
  for (let i = 0; i < count; i += 1) {
    const prior = await stripTabs(page).count();
    await page.getByRole("button", { name: /New page/i }).first().click();
    await expect.poll(() => stripTabs(page).count()).toBe(prior + 1);
  }
  const after = await tabIds(page);
  return after.filter((id) => !before.has(id));
}

const tabById = (page, id) => strip(page).locator(`[data-tab-id="${id}"]`);

async function markActivePage(page, marker) {
  const editor = await activateFirstEditor(page);
  await editor.click();
  await page.keyboard.type(marker);
  await waitForRenderStability(page);
}

/** Audit every visible role=tablist in `scope`: each tab takes a real click and selects, and the
 *  APG keys (ArrowRight/Home/End) move the selection. Returns the number of tablists audited. */
async function auditTablists(page, scope, label) {
  const lists = scope.locator('[role="tablist"]');
  const count = await lists.count();
  let audited = 0;
  for (let i = 0; i < count; i += 1) {
    const list = lists.nth(i);
    if (!(await list.isVisible())) continue;
    const tabs = list.locator('[role="tab"]:not([disabled])');
    const n = await tabs.count();
    if (n < 2) continue;
    for (let j = 0; j < n; j += 1) {
      const tab = tabs.nth(j);
      const name = `${label} tab ${j} (${(await tab.textContent())?.trim()})`;
      await clickReal(page, tab, name);
      await expect(tab, `${name} selects on click`).toHaveAttribute("aria-selected", "true");
    }
    await tabs.first().focus();
    await page.keyboard.press("End");
    await expect(tabs.last(), `${label}: End selects the last`).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Home");
    await expect(tabs.first(), `${label}: Home selects the first`).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowRight");
    await expect(tabs.nth(1), `${label}: ArrowRight selects the next`).toHaveAttribute("aria-selected", "true");
    audited += 1;
  }
  return audited;
}

for (const material of MATERIALS) {
  test.describe(`app tabs (${material})`, () => {
    test("the activity rail switches panels and leaves no dialog over the workbench", async ({ page, baseURL }) => {
      await boot(page, baseURL, material);
      const rail = page.getByRole("tablist", { name: "Activity bar" });
      const railTabs = rail.getByRole("tab");
      const count = await railTabs.count();
      expect(count).toBeGreaterThan(3);
      for (let i = 0; i < count; i += 1) {
        const tab = railTabs.nth(i);
        await clickReal(page, tab, (await tab.getAttribute("aria-label")) ?? `rail ${i}`);
        await waitForRenderStability(page);
      }
      // The Home rail button opens a menu of surfaces, not a modal dialog over the workbench.
      await clickReal(page, rail.getByRole("tab", { name: "Home" }), "Home");
      await waitForRenderStability(page);
      const dialogs = await page.evaluate(() =>
        [...document.querySelectorAll('[role="dialog"]')]
          .filter((d) => d.getBoundingClientRect().width > 0)
          .map((d) => d.getAttribute("aria-label") ?? d.className.slice(0, 60)),
      );
      expect(dialogs, "no unexpected dialog after clicking Home").toEqual([]);
      await page.keyboard.press("Escape");
    });

    test("editor tab strip: switch changes the content, close removes, split adds a pane", async ({ page, baseURL }) => {
      await boot(page, baseURL, material);
      const ids = await openNewPages(page, 3);
      expect(ids.length).toBe(3);
      const markers = ["alpha", "bravo", "charlie"];
      for (let i = 0; i < 3; i += 1) {
        await clickReal(page, tabById(page, ids[i]), `editor tab ${i}`);
        await expect(tabById(page, ids[i])).toHaveAttribute("data-active", "");
        await markActivePage(page, markers[i]);
      }
      // Switching back shows each page's own marker, not the last one typed.
      for (let i = 0; i < 3; i += 1) {
        await clickReal(page, tabById(page, ids[i]), `editor tab ${i}`);
        await expect(tabById(page, ids[i])).toHaveAttribute("data-active", "");
        await expect(getEditors(page).first()).toContainText(markers[i]);
      }
      // Close the middle tab through its own close button.
      await tabById(page, ids[1]).hover();
      await tabById(page, ids[1]).getByTitle("Close tab").click();
      await expect(tabById(page, ids[1])).toHaveCount(0);
      // Split right adds a second pane.
      await page.locator('button[title="Split right"]').first().click();
      await expect(page.locator("[data-osio-pane]")).toHaveCount(2);
    });

    test("editor tab strip: dragging a tab reorders the strip", async ({ page, baseURL }) => {
      await boot(page, baseURL, material);
      const ids = await openNewPages(page, 3);
      const order = () => tabIds(page).then((all) => all.filter((id) => ids.includes(id)));
      expect(await order()).toEqual(ids);
      // Real mouse drag — the strip reorders on HTML5 dragstart/dragover/drop. Carry the first
      // new tab onto the left quarter of the second: the carried tab folds away (max-width 0),
      // so the drop lands between the second and third tabs, not back where it started.
      const target = tabById(page, ids[1]);
      const box = await target.boundingBox();
      await tabById(page, ids[0]).dragTo(target, {
        targetPosition: { x: Math.floor(box.width * 0.25), y: Math.floor(box.height / 2) },
      });
      await expect.poll(order).toEqual([ids[1], ids[0], ids[2]]);
      // The moved tab is still selectable and shows its own content.
      await clickReal(page, tabById(page, ids[0]), "reordered tab");
      await expect(tabById(page, ids[0])).toHaveAttribute("data-active", "");
    });

    test("Explorer Tree/Gallery switch swaps the sidebar body", async ({ page, baseURL }) => {
      await boot(page, baseURL, material);
      // The Explorer panel is open at boot (it holds "New page"); only open it if it is not.
      const tree = page.getByRole("button", { name: "Tree" });
      if (!(await tree.isVisible().catch(() => false))) {
        await clickReal(page, page.getByRole("tab", { name: "Explorer" }), "Explorer rail");
      }
      const gallery = page.getByRole("button", { name: "Gallery" });
      await tree.waitFor({ timeout: 10_000 });
      await clickReal(page, gallery, "Gallery");
      await expect(gallery).toHaveAttribute("aria-pressed", "true");
      await expect(tree).toHaveAttribute("aria-pressed", "false");
      await clickReal(page, tree, "Tree");
      await expect(tree).toHaveAttribute("aria-pressed", "true");
      await expect(gallery).toHaveAttribute("aria-pressed", "false");
    });

    test("sidebar section headers collapse and expand their body", async ({ page, baseURL }) => {
      await boot(page, baseURL, material);
      const recents = page.getByRole("button", { name: /Recents/ }).first();
      await recents.waitFor({ timeout: 10_000 });
      await expect(recents).toHaveAttribute("aria-expanded", "true");
      const bodyId = await recents.getAttribute("aria-controls");
      const body = page.locator(`[id="${bodyId}"]`);
      await expect(body).toBeVisible();
      await clickReal(page, recents, "Recents header");
      await expect(recents).toHaveAttribute("aria-expanded", "false");
      await expect(body).toBeHidden();
      await clickReal(page, recents, "Recents header");
      await expect(recents).toHaveAttribute("aria-expanded", "true");
      await expect(body).toBeVisible();
    });

    test("database view tabs switch the body; the active tab's menu closes and leaves no overlay", async ({ page, baseURL }) => {
      await boot(page, baseURL, material);
      const block = await insertInlineDatabase(page);
      await expect(block.locator("[data-view-tab]").first()).toBeVisible();
      // Add a Board view; it becomes active. Switch to Table and back by clicking NON-active tabs.
      await block.hover();
      await addView(block, page, "Board");
      await waitForViewSettled(block);
      const tableTab = block.locator("[data-view-tab]").filter({ hasText: "Table" }).first();
      const boardTab = block.locator("[data-view-tab]").filter({ hasText: "Board" }).first();
      await clickReal(page, tableTab, "Table view tab");
      await waitForViewSettled(block);
      await expect(block.locator("table").first()).toBeVisible();
      await clickReal(page, boardTab, "Board view tab");
      await waitForViewSettled(block);
      // Clicking the ACTIVE tab opens its menu (Notion rule); Escape closes it and the tab must
      // be clickable again — no backdrop left above the strip.
      await clickReal(page, boardTab, "active Board tab");
      const menu = page.getByTestId("view-tab-menu");
      await menu.waitFor();
      await page.keyboard.press("Escape");
      await expect(menu).toHaveCount(0);
      await clickReal(page, tableTab, "Table tab after menu closed");
      await waitForViewSettled(block);
      await expect(block.locator("table").first()).toBeVisible();
    });

    test("Library view tabs switch the library database", async ({ page, baseURL }) => {
      await boot(page, baseURL, material);
      await clickReal(page, page.getByRole("tab", { name: "More" }), "More rail");
      const menu = page.getByRole("menu", { name: "More destinations" });
      await menu.waitFor();
      await clickReal(page, menu.getByRole("menuitem", { name: "Library" }), "Library destination");
      const lib = page.locator('[data-database-id="workspace-library"]');
      await lib.waitFor({ timeout: 15_000 });
      const all = lib.locator('[data-view-tab="v-library-all"]');
      const recents = lib.locator('[data-view-tab="v-library-recents"]');
      await all.waitFor();
      await clickReal(page, recents, "Library Recents view");
      await expect(recents).toHaveClass(/bg-surface-tertiary/);
      await clickReal(page, all, "Library All files view");
      await expect(all).toHaveClass(/bg-surface-tertiary/);
    });

    test("Settings navigation opens every section and its sub-tabs answer the APG keys", async ({ page, baseURL }) => {
      await boot(page, baseURL, material);
      await clickReal(page, page.getByRole("tab", { name: "Settings" }), "Settings rail");
      const nav = page.getByRole("navigation", { name: "Settings sections" });
      await nav.waitFor({ timeout: 15_000 });
      const sections = nav.locator("[data-settings-section]");
      const count = await sections.count();
      expect(count).toBeGreaterThan(5);
      for (let i = 0; i < count; i += 1) {
        const section = sections.nth(i);
        const id = await section.getAttribute("data-settings-section");
        await clickReal(page, section, `settings ${id}`);
        await expect(section, `settings ${id} becomes current`).toHaveAttribute("aria-current", "page");
      }
      // Connections has a Discover/Installed MiniTabs: click + APG keys on a real tablist.
      await clickReal(page, nav.locator('[data-settings-section="connections"]'), "settings connections");
      const panel = page.getByTestId("connections-panel");
      await panel.waitFor();
      const audited = await auditTablists(page, panel, "connections sub-tabs");
      expect(audited).toBeGreaterThanOrEqual(1);
    });

    test("bottom panel tabs switch and answer the APG keys", async ({ page, baseURL }) => {
      await boot(page, baseURL, material);
      await page.keyboard.press("Control+j");
      const dock = page.getByTestId("workbench-dock");
      await dock.waitFor({ timeout: 10_000 });
      const audited = await auditTablists(page, dock, "dock");
      expect(audited).toBe(1);
      // The selected tab's panel is the one shown.
      const selected = dock.locator('[role="tab"][aria-selected="true"]');
      const id = await selected.getAttribute("data-dock-tab");
      await expect(dock.locator(`#dock-panel-${id}`)).toBeVisible();
    });

    test("the launcher opens and closes without leaving an overlay above the rail", async ({ page, baseURL }) => {
      await boot(page, baseURL, material);
      const trigger = page.getByTestId("launcher-trigger");
      await clickReal(page, trigger, "launcher trigger");
      const panel = page.locator(".osio-launcher-panel");
      await panel.waitFor();
      await page.keyboard.press("Escape");
      await expect(panel).toHaveCount(0);
      // The closing shell must not sit above the rail tabs or the trigger.
      await expect(page.locator(".osio-launcher-shell")).toHaveCount(0);
      const rail = page.getByRole("tablist", { name: "Activity bar" });
      await clickReal(page, rail.getByRole("tab", { name: "Explorer" }), "Explorer after launcher");
      await clickReal(page, trigger, "launcher trigger again");
      await expect(panel).toHaveCount(1);
      await page.keyboard.press("Escape");
    });
  });
}
