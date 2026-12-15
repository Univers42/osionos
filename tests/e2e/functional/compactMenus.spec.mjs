/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   compactMenus.spec.mjs                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The compact-menus unit, measured: the Customize layout menu and its button
// stay whole inside the window at 900/1280/1920 px, in CSS and liquid glass;
// the explorer right-click menu and the tab strip menu wear the compact
// desktop metrics (24px rows, 13px text, fit-to-content width capped at
// 260px) and clamp inside the window even when opened at its bottom-right
// corner. Screenshots land in test-results/shots/compact-menus for the
// before/after record; the numbers are logged for the report.

import { expect, test } from "@playwright/test";
import { explorerRow, openFreshPage } from "../../browser/core/app.mjs";
import { visitedBefore } from "../support/look.mjs";

const SHOTS = "test-results/shots/compact-menus";
const HEIGHT = 832;
const LOOKS = [
  { name: "glass", prepare: () => {} },
  { name: "css", prepare: visitedBefore },
];

const shot = (page, name, clip) => page.screenshot({ path: `${SHOTS}/${name}.png`, ...(clip ? { clip } : {}) });
const log = (label, value) => console.log(`[compact-menus] ${label} ${JSON.stringify(value)}`);

// Caveat: slower frames can outlast this delay. The pop-in scales the box for 120ms and the glass morph rides the panel for ~380ms;
// a box read mid-animation under-measures or reads the ride's offset.
const settled = (page) => page.waitForTimeout(450);

function inside(box, view) {
  expect(box, "a box to measure").toBeTruthy();
  expect(box.x).toBeGreaterThanOrEqual(-0.5);
  expect(box.y).toBeGreaterThanOrEqual(-0.5);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width + 0.5);
  expect(box.y + box.height).toBeLessThanOrEqual(view.height + 0.5);
}

/** Ancestors whose overflow cuts the element's box: the button must have none. */
const clippedBy = (locator) =>
  locator.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const cuts = [];
    for (let node = el.parentElement; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.overflowX === "visible" && style.overflowY === "visible") continue;
      const clip = node.getBoundingClientRect();
      const over = Math.max(clip.left - box.left, box.right - clip.right, clip.top - box.top, box.bottom - clip.bottom);
      if (over > 0.5) cuts.push({ tag: node.tagName, testid: node.getAttribute("data-testid"), overflow: `${style.overflowX}/${style.overflowY}`, over });
    }
    return cuts;
  });

const customizeMenu = (page) => page.getByTestId("customize-layout");

async function openCustomize(page) {
  await customizeMenu(page).click();
  const menu = page.getByRole("menu").first();
  await menu.waitFor();
  const last = menu.getByRole("menuitemcheckbox", { name: "Right", exact: true });
  await expect(last).toHaveCSS("opacity", "1");
  await settled(page);
  return menu;
}

async function openExplorerMenu(page) {
  await explorerRow(page, "Getting Started").click({ button: "right" });
  const menu = page.getByRole("menu");
  await menu.waitFor();
  await settled(page);
  return menu;
}

for (const look of LOOKS) {
  for (const width of [900, 1280, 1920]) {
    test(`Customize layout menu and button stay inside the window at ${width}px (${look.name})`, async ({ page, baseURL }) => {
      await page.setViewportSize({ width, height: HEIGHT });
      await look.prepare(page);
      await openFreshPage(page, baseURL);
      const button = customizeMenu(page);
      const buttonBox = await button.boundingBox();
      const cuts = await clippedBy(button);
      const menu = await openCustomize(page);
      const menuBox = await menu.boundingBox();
      const canvasBox = await menu.evaluate((panel) => panel.querySelector(":scope > canvas")?.getBoundingClientRect().toJSON());
      log(`button ${look.name} ${width}`, { buttonBox, cuts });
      log(`menu ${look.name} ${width}`, { menuBox, canvasBox });
      await shot(page, `customize-${look.name}-${width}-light`);
      await shot(page, `customize-detail-${look.name}-${width}-light`, { x: Math.max(0, width - 340), y: 0, width: Math.min(340, width), height: 440 });
      inside(buttonBox, { width, height: HEIGHT });
      expect(cuts).toEqual([]);
      inside(menuBox, { width, height: HEIGHT });
      await page.keyboard.press("Escape");
      await expect(menu).toHaveCount(0);
      await expect(button).toBeFocused();
    });
  }
}

for (const look of LOOKS) {
  for (const theme of ["light", "dark"]) {
    test(`screenshots: both menus in ${look.name} ${theme}`, async ({ page, baseURL }) => {
      await page.setViewportSize({ width: 1280, height: HEIGHT });
      await page.addInitScript(({ mode, material }) => {
        if (material === "glass") localStorage.setItem("osionos:default-look", "liquid-glass");
        localStorage.setItem("osionos:theme-mode", mode);
      }, { mode: theme, material: look.name });
      await look.prepare(page);
      await openFreshPage(page, baseURL);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      if (look.name === "glass") await expect(page.locator("html")).toHaveAttribute("data-material", "liquid-glass");
      await openCustomize(page);
      await shot(page, `customize-${look.name}-${theme}`);
      await page.keyboard.press("Escape");
      await openExplorerMenu(page);
      await shot(page, `explorer-${look.name}-${theme}`);
      await page.keyboard.press("Escape");
    });
  }
}

test.describe("explorer right-click menu is a compact desktop menu", () => {
  test("rows are 20-24px tall with 13px text and the panel fits its content under 260px", async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 1280, height: HEIGHT });
    await openFreshPage(page, baseURL);
    const menu = await openExplorerMenu(page);
    const metrics = await menu.evaluate((panel) => {
      const rows = [...panel.querySelectorAll('[role="menuitem"]')];
      const style = getComputedStyle(rows[0]);
      return {
        width: panel.offsetWidth,
        height: panel.offsetHeight,
        rowHeights: rows.map((row) => row.getBoundingClientRect().height),
        fontSize: style.fontSize,
        paddingInline: style.paddingLeft,
      };
    });
    log("explorer metrics", metrics);
    expect(metrics.width).toBeLessThanOrEqual(260);
    expect(Math.max(...metrics.rowHeights)).toBeLessThanOrEqual(24);
    expect(Math.min(...metrics.rowHeights)).toBeGreaterThanOrEqual(20);
    expect(metrics.fontSize).toBe("13px");
    inside(await menu.boundingBox(), { width: 1280, height: HEIGHT });
  });

  test("opened at the bottom-right corner it flips inside the window, keys move, Escape returns focus to the row", async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 1280, height: HEIGHT });
    await openFreshPage(page, baseURL);
    const row = explorerRow(page, "Getting Started");
    await row.locator("> div").evaluate((el) => {
      el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: innerWidth - 2, clientY: innerHeight - 2 }));
    });
    const menu = page.getByRole("menu");
    await menu.waitFor();
    await settled(page);
    const box = await menu.boundingBox();
    log("explorer bottom-right", box);
    await shot(page, "explorer-bottom-right");
    inside(box, { width: 1280, height: HEIGHT });
    // PageContextMenu roves a highlight (the container keeps DOM focus): the active row is the one painted.
    const activeIndex = () => menu.evaluate((panel) => [...panel.querySelectorAll('[role="menuitem"]')].findIndex((row) => row.style.background !== ""));
    await page.keyboard.press("ArrowDown");
    await expect.poll(activeIndex).toBe(1);
    await page.keyboard.press("End");
    const last = await menu.evaluate((panel) => panel.querySelectorAll('[role="menuitem"]').length - 1);
    await expect.poll(activeIndex).toBe(last);
    await page.keyboard.press("Home");
    await expect.poll(activeIndex).toBe(0);
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    expect(await page.evaluate(() => document.activeElement?.getAttribute("role"))).toBe("treeitem");
  });

  test("clicking a row runs it and closes the menu", async ({ page, baseURL, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
    await page.setViewportSize({ width: 1280, height: HEIGHT });
    await openFreshPage(page, baseURL);
    const menu = await openExplorerMenu(page);
    await menu.getByRole("menuitem", { name: "More actions" }).click();
    await expect(menu.getByRole("menuitem", { name: "File history" })).toBeVisible();
    await menu.getByRole("menuitem", { name: "Copy path", exact: true }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain("Getting Started");
    await expect(menu).toHaveCount(0);
    expect(await page.evaluate(() => document.activeElement?.getAttribute("role"))).toBe("treeitem");
  });
});

test("the tab strip menu wears the same compact metrics", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: HEIGHT });
  await openFreshPage(page, baseURL);
  await page.locator("[data-osio-tabstrip] [data-tab-id]").first().click({ button: "right" });
  const menu = page.getByRole("menu", { name: "Tab actions" });
  await menu.waitFor();
  await settled(page);
  const metrics = await menu.evaluate((panel) => {
    const rows = [...panel.querySelectorAll('[role="menuitem"]')];
    return { width: panel.offsetWidth, rowHeights: rows.map((row) => row.getBoundingClientRect().height), fontSize: getComputedStyle(rows[0]).fontSize };
  });
  log("tab metrics", metrics);
  expect(metrics.width).toBeLessThanOrEqual(260);
  expect(Math.max(...metrics.rowHeights)).toBeLessThanOrEqual(24);
  expect(Math.min(...metrics.rowHeights)).toBeGreaterThanOrEqual(20);
  expect(metrics.fontSize).toBe("13px");
  inside(await menu.boundingBox(), { width: 1280, height: HEIGHT });
});

test("the menubar's View › Appearance submenu stays inside the window at 900px", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 900, height: HEIGHT });
  await openFreshPage(page, baseURL);
  await page.getByTestId("app-topbar").getByRole("button", { name: "View", exact: true }).click();
  await page.getByRole("menuitem", { name: "Appearance" }).hover();
  const sub = page.getByRole("menu").nth(1);
  await sub.waitFor();
  await settled(page);
  const box = await sub.boundingBox();
  log("appearance submenu 900", box);
  inside(box, { width: 900, height: HEIGHT });
});

test("a short window caps the Customize layout menu with internal scroll (css)", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: 360 });
  await visitedBefore(page);
  await openFreshPage(page, baseURL);
  const menu = await openCustomize(page);
  const box = await menu.boundingBox();
  log("short window", box);
  await shot(page, "customize-css-short-window");
  inside(box, { width: 1280, height: 360 });
  const rows = menu.locator(":scope > [data-menu-rows]");
  expect(await rows.evaluate((list) => list.scrollHeight > list.clientHeight)).toBe(true);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("End");
  await expect(menu.getByRole("menuitemcheckbox").last()).toBeInViewport({ ratio: 1 });
});
