// The Apps desktop (Home surface "apps"; groot ADR 0119, AO24): every app as a tile on its
// shelf, drawn only for the rows on screen, and opening it asks no app address anything. The
// marketplace routes are mocked, as in customApp.spec.mjs.

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { giveTheAppABridgeOrigin, seedSession, stubRestOfTheBridge } from "../support/bridgeSession.mjs";

const APPS = "**/api/marketplace/apps";
const customRow = (id, title, launchUrl) => ({
  _id: id, title, surface: "app", workspaceId: "5a4b1c2d-1111-4111-8111-000000000001", visibility: "private",
  properties: [
    { key: "custom", label: "Custom", type: "checkbox", value: true },
    { key: "launchKind", label: "Launch kind", type: "text", value: "external" },
    { key: "launchUrl", label: "Launch URL", type: "url", value: launchUrl },
  ],
});

/** Opens the Apps desktop over an in-memory list of apps; returns every URL the page asked for. */
async function openAppsDesktop(page, baseURL, rows = []) {
  const asked = [];
  page.on("request", (request) => asked.push(request.url()));
  await giveTheAppABridgeOrigin(page, new URL(baseURL).origin);
  await seedSession(page, {});
  await stubRestOfTheBridge(page);
  await page.route(APPS, (route) => {
    const request = route.request();
    if (request.method() !== "POST") return route.fulfill({ json: rows });
    const body = request.postDataJSON();
    const row = customRow(`app-${rows.length + 1}`, body.title, body.launchUrl);
    rows.push(row);
    return route.fulfill({ status: 201, json: row });
  });
  await page.goto(`${baseURL}?home=apps`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Apps", exact: true })).toBeVisible();
  return asked;
}

test.describe("the Apps desktop", () => {
  test("an added address becomes a private tile, and nothing is asked of it", async ({ page, baseURL }, testInfo) => {
    const asked = await openAppsDesktop(page, baseURL);
    await expect(page.getByText("No apps yet. Add one by its address, or drop a link or a shortcut here.")).toBeVisible();
    await page.getByRole("button", { name: "Add app" }).click();
    const sheet = page.getByRole("dialog", { name: "Add app" });
    await sheet.getByLabel("Name", { exact: true }).fill("Home router");
    await sheet.getByLabel("Address", { exact: true }).fill("192.168.1.20:8123");
    await sheet.getByRole("button", { name: "Add app", exact: true }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByRole("heading", { name: /Private/ })).toContainText("1");
    const tile = page.getByRole("link", { name: /Home router/ });
    await expect(tile).toHaveAttribute("href", "https://192.168.1.20:8123/");
    await expect(tile).toHaveAttribute("target", "_blank");
    await expect(tile).toHaveAttribute("rel", "noopener noreferrer");
    await page.getByRole("searchbox", { name: "Search apps" }).fill("zzz");
    await expect(page.getByText("No app matches that search.")).toBeVisible();
    await page.getByRole("searchbox", { name: "Search apps" }).fill("router");
    await expect(tile).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("apps-desktop-one.png") });
    // WCAG A/AA on the surface, in the default theme (a11yAudit.spec.mjs covers the shell).
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).include("main").analyze();
    expect(violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(" | ")}`)).toEqual([]);
    expect(asked.filter((url) => url.includes("192.168.1.20"))).toEqual([]);
  });

  test("a dropped link or shortcut fills the Add app sheet, and asks nothing of the address", async ({ page, baseURL }) => {
    const asked = await openAppsDesktop(page, baseURL);
    const surface = page.getByRole("region", { name: "Apps desktop" });
    /** Fires one drag event carrying a link, or a file made in the page. */
    const drag = (type, payload) => surface.evaluate((node, [eventType, carried]) => {
      const transfer = new DataTransfer();
      if (carried.link) transfer.setData("text/uri-list", carried.link);
      if (carried.file) transfer.items.add(new File([carried.file.text], carried.file.name));
      node.dispatchEvent(new DragEvent(eventType, { bubbles: true, cancelable: true, dataTransfer: transfer }));
    }, [type, payload]);
    const link = { link: "http://192.168.1.20:8123/lovelace" };
    await drag("dragenter", link);
    await expect(surface).toHaveAttribute("data-dropping", "true");
    await drag("dragleave", link);
    await expect(surface).not.toHaveAttribute("data-dropping", "true");
    await drag("dragenter", link);
    await drag("drop", link);
    await expect(surface).not.toHaveAttribute("data-dropping", "true");
    const sheet = page.getByRole("dialog", { name: "Add app" });
    await expect(sheet.getByLabel("Name", { exact: true })).toHaveValue("192.168.1.20:8123");
    await expect(sheet.getByLabel("Address", { exact: true })).toHaveValue("http://192.168.1.20:8123/lovelace");
    await expect(sheet.getByText(/a private address/)).toBeVisible();
    await sheet.getByRole("button", { name: "Cancel" }).click();
    await drag("drop", { file: { name: "My NAS.url", text: "[InternetShortcut]\r\nURL=https://nas.example:5001/\r\n" } });
    await expect(sheet.getByLabel("Name", { exact: true })).toHaveValue("My NAS");
    await expect(sheet.getByLabel("Address", { exact: true })).toHaveValue("https://nas.example:5001/");
    await sheet.getByRole("button", { name: "Add app", exact: true }).click();
    await expect(page.getByRole("link", { name: /My NAS/ })).toHaveAttribute("href", "https://nas.example:5001/");
    // A program is refused in words, and no sheet opens.
    await drag("drop", { file: { name: "setup.exe", text: "MZ" } });
    await expect(page.getByRole("status").filter({ hasText: "Drop a link, or a .url, .webloc or .desktop shortcut." })).toBeVisible();
    await expect(sheet).toBeHidden();
    expect(asked.filter((url) => /192\.168\.1\.20|nas\.example/.test(url))).toEqual([]);
  });

  test("2 000 apps draw one screen of tiles and the last one is a scroll away", async ({ page, baseURL }, testInfo) => {
    const rows = Array.from({ length: 2000 }, (_, index) => customRow(`app-${index}`, `App ${String(index).padStart(4, "0")}`, `https://10.0.${Math.floor(index / 250)}.${index % 250}/`));
    const asked = await openAppsDesktop(page, baseURL, rows);
    await expect(page.getByRole("heading", { name: /Private/ })).toContainText("2000");
    await expect(page.getByRole("link", { name: /App 0000/ })).toBeVisible();
    const drawn = await page.getByRole("link", { name: /^App \d{4}/ }).count();
    expect(drawn).toBeGreaterThan(0);
    expect(drawn).toBeLessThan(400);
    await page.screenshot({ path: testInfo.outputPath("apps-desktop-many.png") });
    await page.getByRole("link", { name: /App 0000/ }).hover();
    await page.mouse.wheel(0, 10_000_000);
    await expect(page.getByRole("link", { name: /App 1999/ })).toBeVisible();
    expect(asked.filter((url) => /https:\/\/10\.0\./.test(url))).toEqual([]);
  });
});
