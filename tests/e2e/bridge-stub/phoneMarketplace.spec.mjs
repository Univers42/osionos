// At 390x844 there is no rail: the Marketplace (custom apps, "Add app" by address) is reached from
// the account sheet's More group and opens the same panel the desktop sidebar shows.

import { expect, test } from "@playwright/test";

import { stubBridge } from "../support/bridgeStub.mjs";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test("the phone account sheet opens the Marketplace", async ({ page, baseURL }) => {
  await stubBridge(page, () => undefined);
  await page.goto(baseURL, { waitUntil: "domcontentloaded" });
  await page.getByRole("navigation", { name: "Primary" }).waitFor();
  await page.evaluate(() => globalThis.__playgroundUserStore.setState({ activePageJwt: () => "e2e-page-jwt" }));

  await page.getByRole("button", { name: "Account and settings" }).click();
  const account = page.getByRole("dialog", { name: "Account and settings" });
  await account.getByRole("group", { name: "More" }).getByRole("button", { name: "Marketplace", exact: true }).click();

  const market = page.getByRole("dialog", { name: "Marketplace" });
  await expect(market).toBeVisible();
  await expect(market.getByRole("button", { name: /Add app/ })).toBeVisible({ timeout: 15_000 });
});
