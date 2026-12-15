/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcherCompletion.spec.mjs                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Inline completion in the browser (ADR 0114): where the gray text lands (LS4), what Tab and Esc
// do with it (LS3), the combobox attributes (LS5) and an axe pass over the open launcher.

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { clearAndTypePageTitle, openFreshPage } from "../../browser/core/app.mjs";
import { launcherInput, openLauncher } from "../support/launcher.mjs";

const WCAG_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const TITLE = "Quixotic launcher draft";
const gray = (page) => page.locator("[data-completion-gray]");

/** The caret's x: the input's content edge plus the typed text's width in the input's own font. */
const caretX = (input) => input.evaluate((element) => {
  const style = getComputedStyle(element);
  const context = document.createElement("canvas").getContext("2d");
  context.font = style.font;
  const box = element.getBoundingClientRect();
  return box.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft)
    + context.measureText(element.value).width - element.scrollLeft;
});

async function launcherWithTitle(page, baseURL) {
  await openFreshPage(page, baseURL);
  await clearAndTypePageTitle(page, TITLE);
  const input = await openLauncher(page);
  await input.pressSequentially("quixo");
  await expect(gray(page)).toHaveText("tic launcher draft");
  return input;
}

test.describe("launcher inline completion", () => {
  for (const width of [1440, 1100, 900]) {
    test(`LS4: the gray text starts at the caret at ${width}px`, async ({ page, baseURL }) => {
      await page.setViewportSize({ width, height: 800 });
      const input = await launcherWithTitle(page, baseURL);
      const grayLeft = (await gray(page).boundingBox()).x;
      expect(Math.abs(grayLeft - (await caretX(input)))).toBeLessThanOrEqual(1.5);
      await expect(page.locator("[data-completion-overlay]")).toHaveAttribute("aria-hidden", "true");
    });
  }

  test("LS3: Tab takes the gray text and sends nothing; Esc clears it before it closes", async ({ page, baseURL }) => {
    const input = await launcherWithTitle(page, baseURL);
    await page.keyboard.press("Tab");
    await expect(input).toHaveValue(`quixo${"tic launcher draft"}`);
    await expect(page.getByRole("dialog", { name: "Search" })).toBeVisible();
    await page.keyboard.press("Backspace");
    await expect(gray(page)).toHaveText("t");
    await page.keyboard.press("Escape");
    await expect(gray(page)).toHaveCount(0);
    await expect(input).toHaveValue("quixotic launcher draf");
    await expect(page.getByRole("dialog", { name: "Search" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Search" })).toHaveCount(0);
  });

  test("LS5: the combobox says both, is expanded with its listbox, and the launcher passes axe", async ({ page, baseURL }) => {
    const input = await launcherWithTitle(page, baseURL);
    await expect(input).toHaveAttribute("aria-autocomplete", "both");
    await expect(input).toHaveAttribute("aria-expanded", "true");
    await expect(input).toHaveAttribute("aria-controls", "osio-topbar-results");
    await expect(page.locator('[aria-live="polite"]', { hasText: "Tab to accept" })).toHaveText(`quixo${"tic launcher draft"}, Tab to accept`);
    const { violations } = await new AxeBuilder({ page }).include('[role="dialog"]').withTags(WCAG_AA).analyze();
    expect(violations).toEqual([]);
  });
});
