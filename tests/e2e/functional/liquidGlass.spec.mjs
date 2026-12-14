// Liquid Glass in a real browser: the theme turns the material on and so does the Liquid Glass
// surface on any theme that does not refuse it; it is the default look of a browser on its
// first visit and of no other; its chrome is see-through and its menus are blurred by one
// layer; reduced transparency puts all of it back solid; a held control takes the press light
// (groot ADR 0103: LG10, LG12, LG13 and D3′-10).
//
// Caveat: "first visit" here is an empty localStorage at the first navigation, which a fresh
// Playwright context is. The blur count and the grounds read computed styles: they prove what
// each element is asked to paint, not what the compositor shows.

import { expect, test } from "@playwright/test";

import { activateFirstEditor, openFreshPage, shown, slashMenu } from "../../browser/core/app.mjs";
import { visitedBefore } from "../support/look.mjs";
import { openSettings, region } from "../support/settingsHelpers.mjs";
import { html, parseColor, probe, setAttrs } from "../support/surfaceProbes.mjs";

/** Painted asked: the glass body is gone and the CSS capsule has finished fading back in (its ground and rim transition). */
async function paintedSettled(page) {
  await setAttrs(page, { glassControls: "plain" });
  const field = page.getByTestId("launcher-trigger");
  await expect(field).not.toHaveAttribute("data-glass-ready", "");
  const look = () => field.evaluate((node) => `${getComputedStyle(node).backgroundColor}|${getComputedStyle(node).boxShadow}`);
  let before = "";
  await expect.poll(async () => { const now = await look(); const still = now === before; before = now; return still; }, { intervals: [250] }).toBe(true);
}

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

const surfaceOption = (page, name) => region(page).getByRole("group", { name: "Surface", exact: true }).getByRole("tab", { name, exact: true });
const groundAlpha = (locator) => locator.evaluate((node) => getComputedStyle(node).backgroundColor).then((colour) => parseColor(colour).a);
const reduceTransparency = (page, value) =>
  page.context().newCDPSession(page).then((cdp) => cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-transparency", value }] }));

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

  test("the Liquid Glass surface wears the material on another theme, across a reload, and High Contrast refuses it", async ({ page, baseURL }) => {
    await visitedBefore(page);
    await openFreshPage(page, baseURL);
    await expect(html(page)).not.toHaveAttribute("data-material", /./);
    await openSettings(page, "Appearance");
    await surfaceOption(page, "Liquid Glass").click();
    await expect(html(page)).toHaveAttribute("data-material", "liquid-glass");
    expect(await lookKeys(page).then((keys) => keys[2]), "the surface stores no theme").toBeNull();
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(html(page)).toHaveAttribute("data-material", "liquid-glass");
    await openSettings(page, "Appearance");
    await card(page, "Harbor Night").click();
    await expect(html(page)).toHaveAttribute("data-material", "liquid-glass");
    await card(page, "High Contrast").click();
    await expect(html(page)).not.toHaveAttribute("data-material", /./);
    await expect(html(page)).toHaveAttribute("data-surface", "liquid");
    await surfaceOption(page, "Solid").click();
    await card(page, "Harbor Night").click();
    await expect(html(page)).not.toHaveAttribute("data-material", /./);
  });

  test("the sidebar card, the search field and the bottom panel's header are see-through, the page and the terminal are not, and reduced transparency puts them back solid", async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openFreshPage(page, baseURL);
    await expect(html(page)).toHaveAttribute("data-material", "liquid-glass");
    // Refracting (a new profile's default) paints the search field with the library's glass; this is the CSS material's.
    await expect(page.getByTestId("launcher-trigger")).toHaveAttribute("data-glass-ready", "");
    await paintedSettled(page);
    const sidebarCard = page.locator("[data-osio-sidebar-card]");
    const field = page.getByTestId("launcher-trigger");
    for (const glass of [sidebarCard, field]) {
      const alpha = await groundAlpha(glass);
      expect(alpha).toBeGreaterThan(0.25);
      expect(alpha).toBeLessThan(0.45);
    }
    const pane = page.locator("[data-osio-pane]").first();
    // The pane's glass ends in an opaque stop one tab strip down: the page below it reads on a solid ground.
    expect(await pane.evaluate((node) => getComputedStyle(node).backgroundImage)).toMatch(/, rgb\(\d+, \d+, \d+\) 36px\)$/);
    expect(await groundAlpha(shown(page, ".osionos-page")), "the reading ground").toBe(1);
    // No ancestor of the page, and nothing in the chrome, is asked to filter or to blur its backdrop.
    const filtered = await page.evaluate(() => [...document.querySelectorAll("[data-osio-shell], [data-osio-shell] *")].filter((node) => getComputedStyle(node).backdropFilter !== "none" || getComputedStyle(node).filter !== "none").length);
    expect(filtered).toBe(0);
    await page.keyboard.press("Control+j");
    const panel = page.getByTestId("workbench-dock");
    const panelHead = panel.locator("[data-osio-panel-head]");
    await panelHead.waitFor();
    expect(await groundAlpha(panelHead), "the panel's header lets the panel's glass through").toBe(0);
    expect(await panel.evaluate((node) => getComputedStyle(node).backgroundImage), "the terminal sits on a solid ground one header down").toMatch(/, rgb\(\d+, \d+, \d+\) 36px\)$/);
    await reduceTransparency(page, "reduce");
    for (const solid of [sidebarCard, field, pane, panel, panelHead]) await expect.poll(() => groundAlpha(solid)).toBe(1);
    expect(await page.locator("[data-osio-shell]").evaluate((node) => getComputedStyle(node).backgroundImage)).toBe("none");
  });

  test("a held control takes the press light and gives it back; reduced motion keeps the press without the colour", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    // The CSS press light; under Refracting the library's glass lights the press itself (P6).
    await paintedSettled(page);
    const field = page.getByTestId("launcher-trigger");
    const shadow = () => field.evaluate((node) => getComputedStyle(node).boxShadow);
    const rest = await shadow();
    const box = await field.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    // Two blurred inset layers in colour join the rim: the press light.
    await expect.poll(shadow).toMatch(/oklch\([^)]+\) 10px -14px 22px -10px inset.*oklch\([^)]+\) -10px 14px 22px -10px inset/);
    await page.mouse.move(2, 2);
    await page.mouse.up();
    await expect.poll(shadow).toBe(rest);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(300);
    expect(await shadow()).not.toMatch(/oklch\([^)]*\/ 0\.\d+\) 10px/);
    expect(await field.evaluate((node) => getComputedStyle(node).getPropertyValue("--lg-bloom-on").trim())).toBe("0");
    await page.mouse.move(2, 2);
    await page.mouse.up();
  });

  test("a menu is blurred by one layer, at the material's own tint, with the Frosted surface set as well or not", async ({ page, baseURL }) => {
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
    expect(alone.blur).toContain("blur(28px)");
    expect(alone.alpha).toBeCloseTo(0.75, 2);
    expect(await blurredLayers(menu)).toBe(1);
    await setAttrs(page, { surface: "frosted" });
    const both = await probe(menu);
    expect(both.blur).toBe(alone.blur);
    expect(both.alpha).toBeCloseTo(0.75, 2);
    expect(both.box).toEqual(alone.box);
    expect(await blurredLayers(menu)).toBe(1);
    await reduceTransparency(page, "reduce");
    await expect.poll(() => probe(menu).then((facts) => [facts.blur, facts.alpha])).toEqual(["none", 1]);
  });
});
