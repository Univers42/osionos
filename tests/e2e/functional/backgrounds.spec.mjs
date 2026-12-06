// H3 backgrounds: the same gallery picker from ⋯ → Background (the page) and Settings →
// Appearance (workspace, messenger, sidebar); a pick paints the surface through the renderer's
// data-osio-bg-<scope> hook, Remove clears it, Photos offers Unsplash only where a credit line
// is drawn (HC16), the About section carries the pattern credits (HC15), and the picker passes
// axe at WCAG 2.2 AA. Writes are local: non-GET requests are aborted, as appearanceSettings does.

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { openFreshPage, openPageMenuPanel } from "../../browser/core/app.mjs";

const WCAG_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const html = (page) => page.locator("html");
const region = (page) => page.getByRole("region", { name: "Settings", exact: true });

async function start(page, baseURL) {
  await page.route("**/*", (route) => (route.request().method() === "GET" ? route.fallback() : route.abort()));
  await openFreshPage(page, baseURL);
}

async function openAppearance(page) {
  await page.getByRole("tab", { name: "Settings", exact: true }).first().click();
  await region(page).waitFor();
  await page.getByRole("navigation", { name: "Settings sections" }).getByRole("button", { name: "Appearance", exact: true }).click();
  await region(page).locator('[data-settings-anchor="backgrounds"]').waitFor();
}

test.describe("backgrounds", () => {
  test("⋯ → Background paints the page, switches to a colour and removes it", async ({ page, baseURL }) => {
    await start(page, baseURL);
    const panel = await openPageMenuPanel(page, "background");
    const picker = panel.getByTestId("background-picker");
    // The submenu panel was a fixed 220 px and clipped the 22 rem picker (the Photos tab, a column).
    await expect(picker.getByRole("tab", { name: "Photos" })).toBeVisible();
    expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
    await picker.getByRole("button", { name: "Polka Dots pattern" }).click();
    await expect(html(page)).toHaveAttribute("data-osio-bg-page", "pattern");
    await expect(picker.getByRole("button", { name: "Polka Dots pattern" })).toHaveAttribute("aria-pressed", "true");

    await picker.getByRole("tab", { name: "Colours" }).click();
    await picker.getByRole("button", { name: "Pink to orange" }).click();
    await expect(html(page)).toHaveAttribute("data-osio-bg-page", "fill");
    await expect(picker).toContainText("Current: Pink to orange");

    await picker.getByRole("tab", { name: "Photos" }).click();
    await expect(picker.getByRole("textbox", { name: "Search Unsplash photos" })).toBeVisible();
    await expect(picker.getByRole("button", { name: "Upload" })).toBeVisible();

    await picker.getByRole("button", { name: "Remove" }).click();
    await expect(html(page)).not.toHaveAttribute("data-osio-bg-page", /.+/);
  });

  test("Settings sets the messenger and sidebar backgrounds; the sidebar offers no Unsplash", async ({ page, baseURL }) => {
    await start(page, baseURL);
    await openAppearance(page);
    await region(page).getByTestId("background-setting-messenger").click();
    const dialog = page.getByRole("dialog", { name: "Messenger background" });
    await dialog.getByRole("button", { name: "Geometric hexagons pattern" }).click();
    await expect(html(page)).toHaveAttribute("data-osio-bg-messenger", "pattern");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(region(page).locator('[data-settings-anchor="backgrounds"]')).toContainText("Now: Geometric hexagons pattern");

    await region(page).getByTestId("background-setting-sidebar").click();
    const sidebar = page.getByRole("dialog", { name: "Sidebar background" });
    await sidebar.getByRole("tab", { name: "Colours" }).click();
    await sidebar.getByRole("button", { name: "Blue", exact: true }).click();
    await expect(html(page)).toHaveAttribute("data-osio-bg-sidebar", "fill");
    await sidebar.getByRole("tab", { name: "Photos" }).click();
    await expect(sidebar.getByRole("textbox", { name: "Search Unsplash photos" })).toHaveCount(0);
  });

  test("About credits Hero Patterns (CC BY 4.0, recoloured) and GeoPattern (MIT)", async ({ page, baseURL }) => {
    await start(page, baseURL);
    await openAppearance(page);
    const hero = region(page).getByTestId("credit-hero-patterns");
    await expect(hero).toContainText("Steve Schoger");
    await expect(hero).toContainText("Modified: recoloured");
    await expect(hero.getByRole("link", { name: "CC BY 4.0" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by/4.0/");
    await expect(region(page).getByTestId("credit-geopattern")).toContainText("MIT");
  });

  test("the picker passes axe at WCAG 2.2 AA", async ({ page, baseURL }) => {
    await start(page, baseURL);
    const panel = await openPageMenuPanel(page, "background");
    await panel.getByTestId("background-picker").waitFor();
    const { violations } = await new AxeBuilder({ page }).include('[data-testid="background-picker"]').withTags(WCAG_AA).analyze();
    expect(violations.map((violation) => `${violation.id}: ${violation.nodes.length}`)).toEqual([]);
  });
});
