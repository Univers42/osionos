// Ruling apps-os AO103: an anonymous visitor of a published page that holds an app widget block
// gets a card and nothing else: no frame, no read of anybody's app catalogue, and not even the
// code that draws a widget. Offline: the public-page API (a bridge URL is set, see
// PLAYWRIGHT_BRIDGE_STUB) and every external host are answered by the test.

import { expect, test } from "@playwright/test";

import { stubBridge } from "../support/bridgeStub.mjs";

const TOKEN = "0123456789abcdef0123456789abcdef";
const APP_ID = "0b9f3a52-6c1d-4e8a-9f47-2d5c8e1a7b30";
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

const PAGE = {
  ok: true, title: "Published", icon: null, publishedAt: "2026-12-16T00:00:00.000Z",
  content: [
    { id: "w1", type: "embed", content: `osionos-app:${APP_ID}` },
    { id: "w2", type: "embed", content: "osionos-app:" },
    // A forged preview must not turn the reference into a frame.
    { id: "w3", type: "embed", content: `osionos-app:${APP_ID}`, embed: { url: "https://forged.test/", title: "x", player: { src: "https://forged.test/", kind: "iframe" } } },
  ],
};

test("a published page shows an app widget block as a card: no frame, no catalogue read, no widget code", async ({ page }) => {
  const asked = [];
  page.on("request", (request) => asked.push(request.url()));
  await page.route((url) => !LOCAL_HOSTS.has(url.hostname), (route) => route.fulfill({ status: 204 }));
  await stubBridge(page, (url) => (url.pathname === `/api/public/pages/${TOKEN}` ? { json: PAGE } : undefined));
  await page.goto(`/p/${TOKEN}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Published" })).toBeVisible();
  await expect(page.locator('[data-app-widget="held"]')).toHaveCount(PAGE.content.length);
  await expect(page.locator('[data-app-widget="held"]').first()).toContainText("Not approved here");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("iframe")).toHaveCount(0);
  expect(asked.filter((url) => /\/api\/marketplace\//.test(url))).toEqual([]);
  expect(asked.filter((url) => /AppWidgetBlock|WidgetTile|forged\.test/.test(url))).toEqual([]);
  // The counter above must be looking at a page that did ask for things.
  expect(asked.filter((url) => url.includes(`/api/public/pages/${TOKEN}`)).length).toBeGreaterThan(0);
});
