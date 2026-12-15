// Glass kit 4, K4-3 (devil 2026-12-14): the kit's Dropdown opens in the liquid-glass library's
// popup glass, the "Choose a speed" select. G4-20: inside a Modal the list is above the dialog
// (z 10003) and Escape closes the list, not the dialog. G4-19 is the callers' own specs.
//
// Caveat: headless Chromium draws WebGL2 in software; "drawn" is a surface canvas with a size.

import { expect, test } from "@playwright/test";

import { openLiquidGlass } from "../support/glassButton.mjs";

const combo = (page) => page.getByRole("combobox", { name: "Choose a speed" });
const glassPanels = (page) => page.locator("[data-glass-popup]");

async function mountBoard(page) {
  const module = await page.evaluateHandle(() => import("/tests/e2e/support/mountGlassDropdown.tsx"));
  await module.evaluate((loaded) => { globalThis.__unmountDropdown = loaded.mountGlassDropdown(); });
}

test("in a Modal the list opens above the dialog in the glass, keeps its keys, and Escape leaves the dialog open (G4-20)", async ({ page, baseURL }) => {
  await openLiquidGlass(page, baseURL);
  await mountBoard(page);
  await expect(page.getByRole("dialog", { name: "Delivery" })).toBeVisible();
  await combo(page).click();
  const list = page.getByRole("listbox");
  await expect(list).toBeVisible();
  const panel = glassPanels(page);
  await expect(panel).toHaveAttribute("data-open", "");
  await expect(combo(page)).toHaveAttribute("data-glass-anchor", "");
  await expect.poll(() => panel.evaluate((node) => [...node.querySelectorAll(":scope > canvas")].some((canvas) => canvas.width > 0))).toBe(true);
  const express = page.getByRole("option", { name: "Express" });
  const box = await express.boundingBox();
  const topmost = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('[role="option"]')?.textContent ?? null, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
  expect(topmost, "the option, not the dialog, is under the pointer").toBe("Express");
  await page.waitForTimeout(700);
  await page.screenshot({ path: "test-results/glass-dropdown-open.png" });

  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(combo(page)).toBeFocused();
  await expect(page.getByRole("dialog", { name: "Delivery" })).toBeVisible();
  await expect(glassPanels(page)).toHaveCount(0, { timeout: 1000 });

  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("option", { name: "Standard" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-board-value]")).toHaveAttribute("data-board-value", "express");
  await expect(combo(page)).toBeFocused();
});
