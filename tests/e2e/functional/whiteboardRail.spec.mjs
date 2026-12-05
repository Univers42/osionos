// The Whiteboard rail icon of the built-in app: one static icon in the Apps group while the
// feature is on, for every account, whatever the installed map holds. An installed
// `osionos.whiteboard` (or the retired `osionos.draw`) entry must not add a second one.
// Hydrawn (https://localhost:3008) is mocked.

import { expect, test } from "@playwright/test";

import { activityRail as rail, railItem } from "../support/rail.mjs";
import { HYDRAWN_ORIGIN, mockHydrawn, mockInstalled, skipWhenOffline, WHITEBOARD_INSTALLED } from "../support/whiteboardMocks.mjs";

// On the rail or in its More menu: either way exactly one entry.
const whiteboardIcons = (page) => railItem(page, "Whiteboard");

async function openApp(page, baseURL) {
  await page.goto(baseURL, { waitUntil: "domcontentloaded" });
  await rail(page).waitFor({ state: "visible" });
}

test.describe("whiteboard rail icon", () => {
  test("is shown exactly once with an empty installed map and opens the whiteboard", async ({ page, baseURL }) => {
    await mockInstalled(page, {});
    await mockHydrawn(page);
    await openApp(page, baseURL);
    await expect(await whiteboardIcons(page)).toHaveCount(1);

    await (await whiteboardIcons(page)).click();
    await expect(page.locator(`iframe[src^="${HYDRAWN_ORIGIN}"]`)).toBeVisible();
  });

  test("an installed osionos.whiteboard or osionos.draw adds no second icon", async ({ page, baseURL }) => {
    const installed = {
      ...WHITEBOARD_INSTALLED,
      "osionos.draw": { ...WHITEBOARD_INSTALLED["osionos.whiteboard"], identifier: "osionos.draw", title: "Draw" },
    };
    const probe = await mockInstalled(page, installed);
    await mockHydrawn(page);
    await openApp(page, baseURL);
    await skipWhenOffline(page, probe);
    await expect(await whiteboardIcons(page)).toHaveCount(1);
    await expect(await railItem(page, "Draw")).toHaveCount(0);
  });

  test("the osio.whiteboard kill-switch hides it", async ({ page, baseURL }) => {
    await page.addInitScript(() => window.localStorage.setItem("osio.whiteboard", "0"));
    await openApp(page, baseURL);
    await expect(await railItem(page, "Marketplace")).toHaveCount(1);
    await expect(await whiteboardIcons(page)).toHaveCount(0);
  });
});
