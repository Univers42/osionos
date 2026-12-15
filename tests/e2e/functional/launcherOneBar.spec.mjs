/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcherOneBar.spec.mjs                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { expect, test } from "@playwright/test";

import { openFreshPage } from "../../browser/core/app.mjs";
import { launcherInput, launcherTrigger } from "../support/launcher.mjs";
import { setAttrs } from "../support/surfaceProbes.mjs";

const results = (page) => page.getByRole("listbox", { name: "Results" });
const dialog = (page) => page.getByRole("dialog", { name: "Search" });
const font = (element) => element.evaluate((node) => getComputedStyle(node).font);

async function expectSameBox(element, field) {
  const box = await element.boundingBox();
  for (const key of ["x", "y", "width", "height"]) {
    expect(Math.abs(box[key] - field[key]), key).toBeLessThanOrEqual(1);
  }
}

test.describe("one desktop launcher bar", () => {
  for (const glassControls of ["refracting", "plain"]) {
    test(`${glassControls} keeps the caret in the field while typing expands and clearing retracts`, async ({ page, baseURL }) => {
      await openFreshPage(page, baseURL);
      await setAttrs(page, { glassControls });
      const pill = launcherTrigger(page);
      const field = await pill.boundingBox();
      const restingFont = await font(pill);
      await pill.click();
      const input = launcherInput(page);
      await expect(input).toBeFocused();
      await expect(page.locator(':is([data-testid="app-topbar"], .osio-launcher-panel) input[type="text"]:visible')).toHaveCount(1);
      await expect(input).toHaveAttribute("placeholder", "Search pages or run a command");
      await expect(input).toHaveAttribute("aria-expanded", "false");
      await expect(results(page)).toHaveCount(0);
      await expectSameBox(input, field);
      await expectSameBox(dialog(page), field);
      expect(await font(input)).toBe(restingFont);
      const original = await input.elementHandle();

      await page.keyboard.type("p");
      await expect(results(page)).toBeVisible();
      await expect(input).toHaveAttribute("aria-expanded", "true");
      await expect(input).toHaveAttribute("aria-controls", "osio-topbar-results");
      const panel = await dialog(page).boundingBox();
      expect(Math.abs(panel.y - field.y)).toBeLessThanOrEqual(1);
      expect(panel.height).toBeGreaterThan(field.height);
      await expectSameBox(input, field);

      await page.keyboard.press("Backspace");
      await expect(results(page)).toHaveCount(0);
      await expect(dialog(page)).not.toHaveAttribute("data-ending-style", "");
      await expectSameBox(dialog(page), field);
      await expect(input).toHaveAttribute("aria-expanded", "false");
      await expect(input).toHaveValue("");
      await expect(input).toBeFocused();
      expect(await input.evaluate((node, first) => node === first, original)).toBe(true);
      await page.keyboard.press("Escape");
      await expect(input).toBeHidden();
      await expect(pill.getByText("Search pages or run a command")).toBeVisible();
      await expectSameBox(pill, field);
    });
  }

  test("Ctrl+K focuses without expanding, a prefix opens results and blur closes", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    const field = await launcherTrigger(page).boundingBox();
    await page.keyboard.press("Control+k");
    const input = launcherInput(page);
    await expect(input).toBeFocused();
    await expectSameBox(input, field);
    await expect(input).toHaveAttribute("aria-keyshortcuts", "Control+K Meta+K");
    await expect(results(page)).toHaveCount(0);
    await page.keyboard.type("?");
    await expect(results(page)).toBeVisible();
    await input.blur();
    await expect(input).toBeHidden();
  });

  test("an outside press ends the empty session before the pointer is released", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    await launcherTrigger(page).click();
    await expect(launcherInput(page)).toBeFocused();
    await page.mouse.move(8, page.viewportSize().height - 8);
    await page.mouse.down();
    await expect(page.locator(".osio-launcher-panel")).toHaveCount(0);
    await page.mouse.up();
    await expect(launcherTrigger(page).getByText("Search pages or run a command")).toBeVisible();
  });
});
