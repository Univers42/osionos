// H8: moving around Settings. The search is ready on open, it narrows the section
// list, arrows walk the list without opening rows, a phone pushes a section over the
// list with its own way back, and reduced motion turns the section change into a fade.

import { expect, test } from "@playwright/test";

import { openFreshPage } from "../../browser/core/app.mjs";
import { openSettingsOnPhone } from "../support/phoneNav.mjs";
import { nav, openSection, openSettings, region } from "../support/settingsHelpers.mjs";

const rows = (page) => nav(page).locator("button[data-settings-section]");

test.describe("settings navigation", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  test("the search is focused when Settings opens", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    await openSettings(page);
    await expect(region(page).getByRole("searchbox", { name: "Search settings" })).toBeFocused();
  });

  test("the search narrows the section list and clearing it brings every section back", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    await openSettings(page);
    const all = await rows(page).count();
    const search = region(page).getByRole("searchbox", { name: "Search settings" });
    await search.fill("cookies");
    await expect(nav(page).locator('[data-settings-section="privacy"]')).toBeVisible();
    await expect(nav(page).locator('[data-settings-section="profile"]')).toHaveCount(0);
    expect(await rows(page).count()).toBeLessThan(all);
    await search.press("Escape");
    await expect(rows(page)).toHaveCount(all);
  });

  test("arrow keys move focus between sections with a visible ring, and only Enter opens one", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    await openSettings(page, "Appearance");
    const current = nav(page).locator('[aria-current="page"]');
    const opened = await current.getAttribute("data-settings-section");
    await current.focus();
    await page.keyboard.press("ArrowDown");
    const next = nav(page).locator("button[data-settings-section]:focus");
    await expect(next).toHaveCount(1);
    const nextId = await next.getAttribute("data-settings-section");
    expect(nextId).not.toBe(opened);
    expect(await next.evaluate((node) => getComputedStyle(node).boxShadow)).not.toBe("none");
    await expect(current).toHaveAttribute("data-settings-section", opened);

    await page.keyboard.press("ArrowUp");
    await expect(nav(page).locator(`[data-settings-section="${opened}"]`)).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(nav(page).locator('[aria-current="page"]')).toHaveAttribute("data-settings-section", nextId);
  });

  test("on a phone a section pushes over the list and All settings goes back", async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openFreshPage(page, baseURL);
    await openSettingsOnPhone(page);

    const heading = region(page).getByRole("heading", { level: 1 });
    await expect(nav(page)).toBeVisible();
    await expect(heading).toBeHidden();
    await nav(page).locator('[data-settings-section="motion"]').click();
    await expect(heading).toBeVisible();
    await expect(nav(page)).toBeHidden();

    const back = region(page).getByRole("button", { name: "All settings" });
    await expect(back).toBeVisible();
    expect((await back.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await back.click();
    await expect(nav(page)).toBeVisible();
    await expect(back).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test("narrowing a wide pane keeps the section on screen, the way a split view collapses", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    await openSettings(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(region(page).getByRole("heading", { level: 1, name: "Profile" })).toBeVisible();
    await expect(region(page).getByRole("button", { name: "All settings" })).toBeVisible();
  });

  test("a section change rises in, and under reduced motion it crossfades instead", async ({ page, baseURL }) => {
    const panelAnimation = () => page.locator("[data-settings-panel] > *").first()
      .evaluate((node) => ({ name: getComputedStyle(node).animationName, duration: getComputedStyle(node).animationDuration }));

    await openFreshPage(page, baseURL);
    await openSettings(page, "Motion");
    expect((await panelAnimation()).name).toBe("settings-rise");

    await page.emulateMedia({ reducedMotion: "reduce" });
    await openSection(page, "Appearance");
    const reduced = await panelAnimation();
    expect(reduced.name).toBe("settings-fade");
    expect(reduced.duration).not.toBe("0.00001s");
  });
});
