/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   settingsShots.spec.mjs                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/22 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/22 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Screenshots for the design review, not a pixel diff: the committed-PNG
// baselines come from another Chromium than this host's, so the only assertion
// is that no section overflows horizontally. Shots land in target/shots/settings/
// (git-ignored).
// Caveat: scrollWidth misses content clipped by overflow:hidden, so a clipped
// control passes; the shots are what catch that.

import { expect, test } from "@playwright/test";
import { openFreshPage } from "../../browser/core/app.mjs";
import { probePhoneUnderlay, untilAnimationsSettle } from "../support/layoutProbe.mjs";
import { isPhoneWidth, openSettingsOnPhone } from "../support/phoneNav.mjs";
import { nav, region } from "../support/settingsHelpers.mjs";

const WIDTHS = [
  { width: 375, height: 812 },
  { width: 1440, height: 900 },
];
const THEMES = ["light", "dark"];
const OUT = "target/shots/settings";

// Below 768px there is no rail (the phone shell, b72f773d7): Settings opens from the account sheet.
async function openSettingsTab(page) {
  if (isPhoneWidth(page)) await openSettingsOnPhone(page);
  else await page.getByRole("tab", { name: "Settings", exact: true }).or(page.getByRole("tab", { name: "Settings", exact: true })).first().click();
  await region(page).waitFor();
}

function overflowOf(page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    const settings = document.querySelector('[role="region"][aria-label="Settings"]');
    return {
      page: root.scrollWidth - root.clientWidth,
      region: settings ? settings.scrollWidth - settings.clientWidth : 0,
    };
  });
}

for (const theme of THEMES) {
  for (const { width, height } of WIDTHS) {
    test(`settings sections, ${width}px, ${theme}`, async ({ page, baseURL }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width, height });
      await page.addInitScript((mode) => localStorage.setItem("osionos:theme-mode", mode), theme);
      await openFreshPage(page, baseURL);
      await openSettingsTab(page);

      // By data-settings-section: a nav row's accessible name can differ from its label (the profile row carries an avatar).
      const ids = await nav(page).locator("[data-settings-section]").evaluateAll((nodes) => nodes.map((node) => node.dataset.settingsSection));
      expect(ids.length, "the nav lists the sections").toBeGreaterThan(10);

      for (const id of ids) {
        await nav(page).locator(`[data-settings-section="${id}"]`).click();
        await expect(region(page).locator(`[data-settings-panel="${id}"]`)).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        // Below 520px the detail pushes in from translateX(24px): measured mid-slide, the region's
        // scrollWidth runs 1-24px past its width although overflow-x:hidden shows nothing.
        await untilAnimationsSettle(page);
        await region(page).screenshot({ path: `${OUT}/${id}-${width}-${theme}.png` });
        const overflow = await overflowOf(page);
        expect(overflow.page, `${id}: page overflows at ${width}px`).toBeLessThanOrEqual(0);
        expect(overflow.region, `${id}: settings region overflows at ${width}px`).toBeLessThanOrEqual(0);
        // The kept-alive Home tab view sits under the settings page; none of it may paint through.
        if (isPhoneWidth(page)) expect(await probePhoneUnderlay(page), `${id}: the tab view beneath paints through`).toEqual([]);
        // A phone shows list THEN detail (d98a9791e): the next row is only reachable from the list.
        if (isPhoneWidth(page)) await region(page).getByRole("button", { name: "All settings" }).click();
      }
    });
  }
}
