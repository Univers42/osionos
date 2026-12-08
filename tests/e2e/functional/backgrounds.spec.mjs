// H3 backgrounds: the same gallery picker from ⋯ → Background (the page) and Settings →
// Appearance (workspace, messenger, sidebar); a pick paints the surface through the renderer's
// data-osio-bg-<scope> hook, None clears it (a page's None beats the workspace default; Use
// workspace default returns to it), both survive a reload and offer Undo, Photos offers Unsplash only where a credit line
// is drawn (HC16), the About section carries the pattern credits (HC15), and the picker passes
// axe at WCAG 2.2 AA. Writes are local: non-GET requests are aborted, as appearanceSettings does.

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { openFreshPage, openPageMenuPanel } from "../../browser/core/app.mjs";

const WCAG_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const html = (page) => page.locator("html");
// The page scope paints the page surface inside the pane (PaneContent), not :root or #osio-main.
const pageSurface = (page) => page.locator("#osio-main [data-osio-page-surface]:visible").first();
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
    await expect(pageSurface(page)).toHaveAttribute("data-osio-bg-page", "pattern");
    await expect(picker.getByRole("button", { name: "Polka Dots pattern" })).toHaveAttribute("aria-pressed", "true");

    await picker.getByRole("tab", { name: "Colours" }).click();
    await picker.getByRole("button", { name: "Pink to orange" }).click();
    await expect(pageSurface(page)).toHaveAttribute("data-osio-bg-page", "fill");
    await expect(picker).toContainText("Current: Pink to orange");

    await picker.getByRole("tab", { name: "Photos" }).click();
    await expect(picker.getByRole("textbox", { name: "Search Unsplash photos" })).toBeVisible();
    await expect(picker.getByRole("button", { name: "Upload" })).toBeVisible();

    await picker.getByRole("button", { name: "None", exact: true }).click();
    await expect(pageSurface(page)).not.toHaveAttribute("data-osio-bg-page", /.+/);
  });

  // The removal defect (2026-12-06): Remove sent null ("inherit") and was disabled while a page
  // showed the workspace default, so a page could never drop the default.
  test("a page's None beats the workspace default, Use workspace default returns to it, and both survive a reload", async ({ page, baseURL }) => {
    await start(page, baseURL);
    await openAppearance(page);
    await region(page).getByTestId("background-setting-workspace").click();
    const pages = page.getByRole("dialog", { name: "Pages background" });
    await pages.getByRole("button", { name: "Polka Dots pattern" }).click();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Close Settings" }).click();
    await expect(pageSurface(page)).toHaveAttribute("data-osio-bg-page", "pattern");

    let picker = (await openPageMenuPanel(page, "background")).getByTestId("background-picker");
    await expect(picker).toContainText("Current: Workspace default (Polka Dots pattern)");
    await expect(picker.getByRole("button", { name: "Use workspace default" })).toHaveAttribute("aria-pressed", "true");
    await picker.getByRole("button", { name: "None", exact: true }).click();
    await expect(pageSurface(page)).not.toHaveAttribute("data-osio-bg-page", /.+/);
    await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByRole("button", { name: "Open page configuration" }).first()).toBeVisible();
    await expect(pageSurface(page)).not.toHaveAttribute("data-osio-bg-page", /.+/);
    picker = (await openPageMenuPanel(page, "background")).getByTestId("background-picker");
    await expect(picker.getByRole("button", { name: "None", exact: true })).toHaveAttribute("aria-pressed", "true");

    await picker.getByRole("button", { name: "Use workspace default" }).click();
    await expect(pageSurface(page)).toHaveAttribute("data-osio-bg-page", "pattern");
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(pageSurface(page)).toHaveAttribute("data-osio-bg-page", "pattern");
  });

  test("Undo takes a page's None back", async ({ page, baseURL }) => {
    await start(page, baseURL);
    const picker = (await openPageMenuPanel(page, "background")).getByTestId("background-picker");
    await picker.getByRole("button", { name: "Polka Dots pattern" }).click();
    await picker.getByRole("button", { name: "None", exact: true }).click();
    await expect(pageSurface(page)).not.toHaveAttribute("data-osio-bg-page", /.+/);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(pageSurface(page)).toHaveAttribute("data-osio-bg-page", "pattern");
  });

  for (const [scope, title] of [["workspace", "Pages"], ["messenger", "Messenger"], ["sidebar", "Sidebar"]]) {
    test(`Settings → ${title}: set, None, reload, still none`, async ({ page, baseURL }) => {
      await start(page, baseURL);
      await openAppearance(page);
      const row = region(page).locator('[data-settings-anchor="backgrounds"]');
      await region(page).getByTestId(`background-setting-${scope}`).click();
      const dialog = page.getByRole("dialog", { name: `${title} background` });
      await dialog.getByRole("button", { name: "Polka Dots pattern" }).click();
      await expect(dialog.getByRole("button", { name: "None", exact: true })).toHaveAttribute("aria-pressed", "false");
      await expect(dialog.getByRole("button", { name: "Use workspace default" })).toHaveCount(0);
      await dialog.getByRole("button", { name: "None", exact: true }).click();
      await expect(dialog.getByRole("button", { name: "None", exact: true })).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.press("Escape");
      await page.reload({ waitUntil: "domcontentloaded" });
      await openAppearance(page);
      await expect(row).not.toContainText("Polka Dots");
      if (scope !== "workspace") await expect(html(page)).not.toHaveAttribute(`data-osio-bg-${scope}`, /.+/);
    });
  }

  test("a page background paints inside the page pane, not the canvas around it", async ({ page, baseURL }) => {
    await start(page, baseURL);
    const panel = await openPageMenuPanel(page, "background");
    await panel.getByTestId("background-picker").getByRole("button", { name: "Polka Dots pattern" }).click();
    const surface = pageSurface(page);
    await expect(surface).toHaveAttribute("data-osio-bg-page", "pattern");
    await expect(html(page)).not.toHaveAttribute("data-osio-bg-page", /.+/);
    await expect(page.locator("#osio-main")).not.toHaveAttribute("data-osio-bg-page", /.+/);
    const drawn = await surface.evaluate((el) => {
      const dots = getComputedStyle(el, "::before");
      const box = el.getBoundingClientRect();
      const main = document.getElementById("osio-main");
      return {
        dots: dots.display !== "none" && dots.maskImage !== "none" && Number(dots.opacity) > 0,
        dotsCover: parseFloat(dots.width) === box.width && parseFloat(dots.height) === box.height,
        pageSeeThrough: getComputedStyle(el.querySelector(".osionos-page")).backgroundColor,
        mainPatterned: getComputedStyle(main, "::before").maskImage !== "none",
        insideMain: main.contains(el),
      };
    });
    expect(drawn).toEqual({ dots: true, dotsCover: true, pageSeeThrough: "rgba(0, 0, 0, 0)", mainPatterned: false, insideMain: true });
  });

  test("legibility: the page column sits on a reading sheet, a photo blurs under it, opaque under reduced transparency, pattern off under more contrast", async ({ page, baseURL }) => {
    await start(page, baseURL);
    const panel = await openPageMenuPanel(page, "background");
    await panel.getByTestId("background-picker").getByRole("button", { name: "Polka Dots pattern" }).click();
    await page.keyboard.press("Escape");
    const surface = pageSurface(page);
    await expect(surface).toHaveAttribute("data-osio-bg-page", "pattern");
    const sheet = () => surface.evaluate((el) => {
      const ground = getComputedStyle(document.documentElement).getPropertyValue("--osio-bg-page");
      const probe = document.createElement("i");
      probe.style.color = ground;
      document.body.append(probe);
      const opaque = getComputedStyle(probe).color;
      probe.remove();
      const after = getComputedStyle(el, "::after");
      const before = getComputedStyle(el, "::before");
      return { fill: after.backgroundColor, clip: after.clipPath, backdrop: after.backdropFilter, opaque, blur: before.filter, pattern: before.display };
    });
    const read = await sheet();
    expect(read.fill).not.toBe(read.opaque);
    expect(read.backdrop).toBe("none");
    expect(read.blur).toBe("none");
    // The pattern stays visible in the margins either side of the rounded column.
    expect(read.clip).toMatch(/^inset\(0px .+ round .+\)$/);

    // A photo is gated by the mode attribute alone (offline here, so no real upload): the same
    // sheet over a blurred copy of the photo.
    await surface.evaluate((el) => el.setAttribute("data-osio-bg-page", "image"));
    const photo = await sheet();
    expect(photo.fill).toBe(read.fill);
    expect(photo.clip).toBe(read.clip);
    expect(photo.blur).toMatch(/^blur\(\d+px\) saturate\([\d.]+\)$/);

    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-transparency", value: "reduce" }] });
    const reduced = await sheet();
    expect(reduced.fill).toBe(reduced.opaque);
    expect(reduced.blur).toBe("none");
    await cdp.send("Emulation.setEmulatedMedia", { features: [] });

    await surface.evaluate((el) => el.setAttribute("data-osio-bg-page", "pattern"));
    await page.emulateMedia({ contrast: "more" });
    const contrast = await sheet();
    expect(contrast.pattern).toBe("none");
    expect(contrast.fill).toBe(contrast.opaque);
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
