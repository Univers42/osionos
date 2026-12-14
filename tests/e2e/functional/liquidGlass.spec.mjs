// Liquid Glass in a real browser: the theme turns the material on, it is the default look of a
// browser on its first visit and of no other, and a menu under it is blurred by one layer,
// with the Frosted surface set as well or not (groot ADR 0103: LG10, LG12 and D3′-10).
//
// Caveat: "first visit" here is an empty localStorage at the first navigation, which a fresh
// Playwright context is. The blur count reads computed styles: it proves how many elements
// carry a backdrop-filter, not what the compositor paints.

import { expect, test } from "@playwright/test";

import { activateFirstEditor, openFreshPage, slashMenu } from "../../browser/core/app.mjs";
import { visitedBefore } from "../support/look.mjs";
import { openSettings, region } from "../support/settingsHelpers.mjs";
import { html, probe, setAttrs } from "../support/surfaceProbes.mjs";

const card = (page, name) => region(page).getByRole("radiogroup", { name: "Theme", exact: true }).getByRole("radio", { name, exact: true });
const lookKeys = (page) => page.evaluate(() => ["osionos:default-look", "osionos:theme-library", "osionos:theme-vars"].map((key) => localStorage.getItem(key)));
const canvasColour = (page) => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--osio-bg-canvas").trim());

/** How many elements from the menu's root down, and its ancestors, blur what is behind them. */
const blurredLayers = (menu) =>
  menu.evaluate((node) => {
    const chain = [];
    for (let up = node.parentElement; up; up = up.parentElement) chain.push(up);
    return [node, ...node.querySelectorAll("*"), ...chain].filter((layer) => getComputedStyle(layer).backdropFilter !== "none").length;
  });

test.beforeEach(({ page }) => page.route("**/*", (route) => (route.request().method() === "GET" ? route.fallback() : route.abort())));

test.describe("liquid glass", () => {
  test("a browser on its first visit gets Liquid Glass; a mode shows through it and no theme is stored", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    await expect(html(page)).toHaveAttribute("data-material", "liquid-glass");
    await openSettings(page, "Appearance");
    await expect(card(page, "Liquid Glass")).toHaveAttribute("aria-checked", "true");
    await page.evaluate(async () => (await import("/src/shared/config/theme.ts")).setThemeMode("dark"));
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    await expect(html(page)).toHaveAttribute("data-material", "liquid-glass");
    expect(await lookKeys(page)).toEqual(["liquid-glass", null, null]);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(html(page)).toHaveAttribute("data-material", "liquid-glass");
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
  });

  test("a browser that was here before keeps ASAP and is not marked", async ({ page, baseURL }) => {
    await visitedBefore(page);
    await openFreshPage(page, baseURL);
    await expect(html(page)).not.toHaveAttribute("data-material", /./);
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    expect(await canvasColour(page)).toBe("#07080a");
    expect(await lookKeys(page)).toEqual([null, null, null]);
    await openSettings(page, "Appearance");
    await expect(card(page, "ASAP")).toHaveAttribute("aria-checked", "true");
  });

  test("choosing the built-in look ends the first-visit default, across a reload", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    await openSettings(page, "Appearance");
    await card(page, "Built-in").click();
    await expect(html(page)).not.toHaveAttribute("data-material", /./);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByRole("tab", { name: "Settings", exact: true }).first()).toBeVisible();
    await expect(html(page)).not.toHaveAttribute("data-material", /./);
    expect((await lookKeys(page))[2]).toBeNull();
  });

  test("picking the theme from the gallery turns the material on, and another theme turns it off", async ({ page, baseURL }) => {
    await visitedBefore(page);
    await openFreshPage(page, baseURL);
    await openSettings(page, "Appearance");
    await card(page, "Liquid Glass").click();
    await expect(html(page)).toHaveAttribute("data-material", "liquid-glass");
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(html(page)).toHaveAttribute("data-material", "liquid-glass");
    await openSettings(page, "Appearance");
    await card(page, "Harbor Night").click();
    await expect(html(page)).not.toHaveAttribute("data-material", /./);
  });

  test("a menu is blurred by one layer, at the material's denser tint, with the Frosted surface set as well or not", async ({ page, baseURL }) => {
    await page.addInitScript(() => {
      if (localStorage.length === 0) localStorage.setItem("osionos:theme-mode", "light");
    });
    await openFreshPage(page, baseURL);
    await page.evaluate(async () => (await import("/src/features/theme/model/useThemeLibrary.ts")).useThemeLibrary.getState().setActiveTheme("Liquid Glass"));
    await activateFirstEditor(page);
    await page.keyboard.type("/");
    const menu = slashMenu(page);
    await menu.waitFor();
    await page.waitForTimeout(600);
    const alone = await probe(menu);
    expect(alone.blur).toContain("blur(20px)");
    expect(alone.alpha).toBeCloseTo(0.88, 2);
    expect(await blurredLayers(menu)).toBe(1);
    await setAttrs(page, { surface: "frosted" });
    const both = await probe(menu);
    expect(both.blur).toBe(alone.blur);
    expect(both.alpha).toBeCloseTo(0.88, 2);
    expect(both.box).toEqual(alone.box);
    expect(await blurredLayers(menu)).toBe(1);
  });
});
