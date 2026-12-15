// Glass kit 4, K4-2 (devil 2026-12-14): the title bar's menus swell out of their triggers in the
// liquid-glass library's popup glass. G4-11: useMenuNavigation keeps the keys and the focus.
// G4-12: rows stay menuitems and the stagger stops at the eighth. A menu leaving in the glass is
// not a menu any more (hidden, inert), so the menubar only ever finds the open one.
//
// Caveat: headless Chromium draws WebGL2 in software; "drawn" is a surface canvas with a size.

import { expect, test } from "@playwright/test";

import { openLiquidGlass } from "../support/glassButton.mjs";

const bar = (page) => page.getByTestId("app-topbar");
const trigger = (page, name) => bar(page).getByRole("button", { name, exact: true });
const glassPanels = (page) => page.locator("[data-glass-popup]");

test("a title-bar menu opens in the glass, keeps its keys, and leaves without a second menu (G4-11, G4-12)", async ({ page, baseURL }) => {
  await openLiquidGlass(page, baseURL);
  await expect(page.locator("html")).toHaveAttribute("data-glass-controls", "refracting");
  await trigger(page, "File").focus();
  await page.keyboard.press("ArrowDown");
  const menu = page.getByRole("menu");
  await expect(menu).toHaveCount(1);
  await expect(menu).toHaveAttribute("data-glass-popup", "");
  await expect(menu).toHaveAttribute("data-open", "");
  await expect(trigger(page, "File")).toHaveAttribute("data-glass-anchor", "");
  await expect.poll(() => menu.evaluate((node) => [...node.querySelectorAll(":scope > canvas")].some((canvas) => canvas.width > 0))).toBe(true);
  await expect(page.getByRole("menuitem", { name: "New page" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "New folder" })).toBeFocused();
  const steps = await menu.evaluate((node) => [...node.querySelectorAll('[role^="menuitem"]')].map((row) => Number(row.style.getPropertyValue("--glass-i"))));
  expect(Math.max(...steps)).toBeLessThanOrEqual(8);
  await page.waitForTimeout(700);
  await page.screenshot({ path: "test-results/glass-menu-open.png", clip: { x: 0, y: 0, width: 520, height: 420 } });

  await page.keyboard.press("ArrowRight");
  await expect(trigger(page, "Edit")).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("menu")).toHaveCount(1);
  await expect(glassPanels(page)).toHaveCount(1, { timeout: 1000 });

  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(trigger(page, "Edit")).toBeFocused();
  await expect(glassPanels(page)).toHaveCount(0, { timeout: 1000 });
});
