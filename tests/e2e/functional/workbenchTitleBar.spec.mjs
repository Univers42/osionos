/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   workbenchTitleBar.spec.mjs                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/13 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// A page's actions (favourite / edit / share / configuration) live in its pane's
// tab strip, Safari-style: one row, no second title bar, no copy inside the page.

import { expect, test } from "@playwright/test";

import { openFreshPage, shown } from "../../browser/core/app.mjs";
import { openRailItem } from "../support/rail.mjs";

const ACTIONS = "[data-osio-tabstrip] [data-osio-page-actions]";

async function openPage(page, baseURL) {
  await openFreshPage(page, baseURL);
  // The previous tab stays mounted but hidden, so wait on the shown page, not the first.
  await page.locator("[data-tab-visible] .osionos-page").waitFor({ state: "visible", timeout: 20_000 });
}

test("the page actions sit in the tab strip, none inside the page", async ({ page, baseURL }) => {
  await openPage(page, baseURL);

  const actions = page.locator(ACTIONS);
  await expect(actions).toHaveCount(1);
  await expect(page.getByRole("group", { name: /^Page actions:/ })).toBeVisible();
  await expect(actions.getByRole("button", { name: "Open page configuration" })).toBeVisible();
  await expect(page.locator("[data-osio-editor-titlebar]")).toHaveCount(0);
  await expect(shown(page, ".osionos-page").getByRole("button", { name: "Open page configuration" })).toHaveCount(0);
  // The page keeps its trail of ancestors; the title itself is shown once, by the page.
  await expect(shown(page, ".osionos-page").locator("[aria-current=page]")).toHaveCount(0);
});

test("the configuration menu drops from the tab strip unclipped", async ({ page, baseURL }) => {
  await openPage(page, baseURL);
  await page.locator(ACTIONS).getByRole("button", { name: "Open page configuration" }).click();
  const menu = page.getByTestId("page-config-menu");
  await expect(menu).toBeVisible();
  const painted = await menu.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const points = [[0.5, 0.1], [0.5, 0.5], [0.5, 0.9], [0.1, 0.5], [0.9, 0.5]];
    return points.every(([fx, fy]) => el.contains(document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy)));
  });
  expect(painted).toBe(true);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
});

test("a tab that is not a page carries no page actions", async ({ page, baseURL }) => {
  await openPage(page, baseURL);
  await openRailItem(page, "Archived files");
  await expect(page.locator("[data-osio-tabstrip] .osio-tab[data-active]").filter({ hasText: /rash|rchived/ }).first()).toBeVisible();
  await expect(page.locator(ACTIONS)).toHaveCount(0);
});
