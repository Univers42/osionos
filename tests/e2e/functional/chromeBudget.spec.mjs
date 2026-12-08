// The chrome above a page's first line stays under a budget: 30% below what the
// stacked bars took on 2026-12-06 (243 px at 1440, 227 px at 390, measured with
// support/chromeBudget.mjs), and every control those bars held stays reachable.

import { expect, test } from "@playwright/test";

import { openFreshPage } from "../../browser/core/app.mjs";
import { measureChrome } from "../support/chromeBudget.mjs";

const CASES = [
  { width: 1440, height: 900, budget: 170 },
  { width: 390, height: 844, budget: 158 },
];

// Comments is behind isCommentsEnabled() and absent in this build, before and after.
const PAGE_CONTROLS = ["Open page configuration", "Share page", /^(Add to|Remove from) favorites$/, "Edit"];

for (const { width, height, budget } of CASES) {
  test(`chrome above the page title fits ${budget}px at ${width}`, async ({ browser, baseURL }) => {
    const phone = width < 768;
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: phone, ignoreHTTPSErrors: true });
    const page = await context.newPage();
    await openFreshPage(page, baseURL);
    await page.mouse.move(width - 5, height - 5);

    const bands = await measureChrome(page);
    expect(bands.total, JSON.stringify(bands)).toBeLessThanOrEqual(budget);

    for (const name of PAGE_CONTROLS) {
      const control = page.locator("[data-osio-page-actions], .phone-topbar-actions").getByRole("button", { name, exact: typeof name === "string" }).first();
      await expect(control).toBeVisible();
      const box = await control.boundingBox();
      // 24-28 px on desktop (WCAG 2.2 target size), a full touch target on a phone.
      if (phone) expect(Math.min(box.width, box.height), String(name)).toBeGreaterThanOrEqual(44);
      else expect(box.height, String(name)).toBeLessThanOrEqual(28);
    }
    // The page's own trail: ancestors only, never a second copy of the title.
    const trail = page.locator("[data-tab-visible] .osionos-page, [data-testid=phone-page]").getByRole("navigation", { name: "Page breadcrumbs" });
    await expect(trail.first()).toBeVisible();
    await expect(trail.first().locator("[aria-current=page]")).toHaveCount(0);
    await context.close();
  });
}

test("the page head's hover controls reveal on keyboard focus", async ({ page, baseURL }) => {
  await openFreshPage(page, baseURL);
  const addIcon = page.getByRole("button", { name: "Add icon" }).first();
  await page.mouse.move(5, 895);
  await addIcon.focus();
  await expect(addIcon).toBeFocused();
  await expect.poll(() => addIcon.evaluate((el) => Number(getComputedStyle(el.closest(".osionos-page-toolbar")).opacity))).toBe(1);
});
