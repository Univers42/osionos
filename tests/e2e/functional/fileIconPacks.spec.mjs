// ************************************************************************** //
//                                                                            //
//                                                        :::      ::::::::   //
//   fileIconPacks.spec.mjs                               :+:      :+:    :+:   //
//                                                    +:+ +:+         +:+     //
//   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        //
//                                                +#+#+#+#+#+   +#+           //
//   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             //
//   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       //
//                                                                            //
// ************************************************************************** //

// File-icon packs (file-icons ruling 2026-12-15): the explorer draws Modern (hashed
// SVG assets, FI-5), Classic (today's lucide glyphs, FI-8) and Emoji (text glyphs),
// each in colour or mono (FI-10). Every icon is decorative (FI-9): axe passes for each
// pack, and the icon swap shifts no layout (FI-7, CLS 0). Screenshots of the four
// looks in light and dark land in test-results/file-icon-shots/ for the unit report.

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { explorerRow } from "../../browser/core/app.mjs";

import { seedPages } from "../support/embedSeed.mjs";

const WCAG_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const FILES = '[data-sidebar-panel="files"]';
const DIVERSE = ["file-0000.ts", "Dockerfile", "main.py", "README.md", "style.css", "data.json", "pic.svg", "notes.txt"];

async function bootExplorer(page, pack, variant, mode) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(([p, v, m]) => {
    localStorage.setItem("osio:perf", "1");
    localStorage.setItem("osionos:theme-mode", m);
    localStorage.setItem("osionos:appearance", JSON.stringify({ fileIcons: { pack: p, variant: v } }));
  }, [pack, variant, mode]);
  await page.addInitScript(() => {
    globalThis.__cls = 0;
    // Only shifts whose source is inside the Explorer panel count: the editor and the
    // tab strip load their own surfaces during the window, and those are not the icons'.
    new PerformanceObserver((list) => {
      const panel = document.querySelector('[data-sidebar-panel="files"]');
      for (const entry of list.getEntries()) {
        if (entry.hadRecentInput || !panel) continue;
        if (entry.sources?.some((source) => source.node && panel.contains(source.node))) globalThis.__cls += entry.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  await seedPages(page, [
    { _id: "folder", title: "perf-folder", content: [] },
    { _id: "page", title: "Meeting", icon: "📅", content: [] },
    ...DIVERSE.map((title) => ({
      _id: title, title, surface: "code", parentPageId: "folder",
      content: [{ id: title, type: "code", content: "", fileName: title }],
    })),
  ]);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  if (pack === "classic") {
    await expect(explorerRow(page, "Meeting")).toContainText("📅");
    await expect(explorerRow(page, "perf-folder").locator("svg.lucide-folder")).toBeVisible();
  }
  await explorerRow(page, "perf-folder").click();
  await expect(explorerRow(page, "file-0000.ts")).toBeVisible();
  // CLS is measured from here: the boot's own shifts are not the icon swap's.
  await page.evaluate(() => { globalThis.__cls = 0; });
}

/** The icon element of a row: img (Modern colour), masked span (Modern mono),
 *  lucide svg (Classic) or an aria-hidden text span (Emoji). */
const iconOf = (row, pack, variant) => {
  if (pack === "modern" && variant === "colour") return row.locator("img");
  if (variant === "mono" && pack !== "classic") return row.locator('span[style*="mask-image"]');
  if (pack === "classic") return row.locator("svg");
  return row.locator('span[aria-hidden="true"]').filter({ hasText: /\p{Emoji}/u });
};

async function expectPackLook(page, pack, variant) {
  const file = explorerRow(page, "file-0000.ts");
  const folder = explorerRow(page, "perf-folder");
  const icon = iconOf(file, pack, variant);
  await expect(icon.first()).toBeVisible({ timeout: 30_000 });
  await expect(iconOf(folder, pack, variant).first()).toBeVisible();
  if (pack === "modern" && variant === "colour") {
    // FI-5/FI-9: a same-origin .svg drawn as <img alt="">, never inline markup.
    const src = await icon.first().getAttribute("src");
    expect(src).toMatch(/\.svg$/);
    await expect.poll(() => icon.first().evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);
    expect(await icon.first().getAttribute("alt")).toBe("");
    expect(await icon.first().getAttribute("aria-hidden")).toBe("true");
    expect(new URL(src, page.url()).origin).toBe(new URL(page.url()).origin);
    expect(await file.locator("svg").count()).toBe(0);
  }
  if (pack !== "classic" && variant === "mono") {
    // FI-10: the mask draws in currentColor, not the asset's own colours.
    const look = await icon.first().evaluate((el) => ({
      mask: getComputedStyle(el).maskImage || getComputedStyle(el).webkitMaskImage,
      bg: getComputedStyle(el).backgroundColor,
    }));
    expect(look.mask).toContain("url(");
    const rowColor = await file.locator("> div").evaluate((el) => getComputedStyle(el).color);
    expect(look.bg).toBe(rowColor);
  }
  if (pack === "classic") {
    // FI-8: today's look — a lucide svg, the code file's in the language accent.
    expect(await file.locator("img").count()).toBe(0);
    const color = await file.locator("svg").first().evaluate((el) => el.style.color);
    await expect(folder.locator("svg.lucide-folder-open")).toBeVisible();
    await expect(file.locator("svg.lucide-file-code-2, svg.lucide-file-code2")).toBeVisible();
    if (variant === "colour") expect(color).toContain("color-mix");
    else expect(color).toBe("");
  }
  if (pack === "emoji") {
    await expect(icon.first()).toHaveText("🟦"); // the TypeScript family
    expect(await file.locator("img, svg").count()).toBe(0);
  }
}

for (const mode of ["light", "dark"]) {
  for (const [pack, variant] of [["modern", "colour"], ["modern", "mono"], ["classic", "colour"], ["emoji", "colour"], ["classic", "mono"], ["emoji", "mono"]]) {
    test(`${pack}/${variant} draws in the explorer, passes axe and shifts nothing (${mode})`, async ({ page }) => {
      test.setTimeout(180_000);
      await bootExplorer(page, pack, variant, mode);
      await expectPackLook(page, pack, variant);
      // FI-7: the icon swap (including the Modern lazy chunk) moves no row.
      expect(await page.evaluate(() => globalThis.__cls)).toBe(0);
      const { violations } = await new AxeBuilder({ page }).withTags(WCAG_AA).include(FILES).analyze();
      expect(violations.map((v) => v.id)).toEqual([]);
      await page.locator(FILES).screenshot({ path: `test-results/file-icon-shots/${pack}-${variant}-${mode}.png` });
    });
  }
}

test("the pack picker in Settings › Appearance switches the explorer live and stores the choice", async ({ page }) => {
  test.setTimeout(180_000);
  await bootExplorer(page, "modern", "colour", "light");
  const file = explorerRow(page, "file-0000.ts");
  await expect(file.locator("img").first()).toBeVisible({ timeout: 30_000 });

  await page.getByRole("tab", { name: "Settings", exact: true }).first().click();
  await page.getByRole("region", { name: "Settings", exact: true }).waitFor();
  await page.getByRole("navigation", { name: "Settings sections" }).getByRole("button", { name: "Appearance", exact: true }).click();
  const section = page.locator('[data-settings-anchor="file-icons"]');
  await section.scrollIntoViewIfNeeded();
  await section.getByRole("tab", { name: "Emoji", exact: true }).click();

  // The explorer is still mounted beside Settings: the choice applies without a reload.
  await expect(file.locator('span[aria-hidden="true"]').filter({ hasText: "🟦" }).first()).toBeVisible();
  expect(await file.locator("img").count()).toBe(0);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("osionos:appearance") ?? "{}"));
  expect(stored.fileIcons).toEqual({ pack: "emoji", variant: "colour" });

  await section.getByRole("tab", { name: "Monochrome", exact: true }).click();
  await expect(file.locator('span[style*="mask-image"]')).toHaveCSS("background-color", await file.locator("> div").evaluate((el) => getComputedStyle(el).color));

  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_AA).include('[data-settings-anchor="file-icons"]').analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

test("forced colours keep Classic in currentColor through the Modern lazy swap", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await bootExplorer(page, "modern", "colour", "light");
  const file = explorerRow(page, "file-0000.ts");
  const glyph = file.locator('svg[stroke="currentColor"]');
  await expect(glyph).toBeVisible();
  expect(await glyph.evaluate((el) => el.style.color)).toBe("");
  const box = glyph.locator("..");
  await expect(box).toHaveCSS("width", "22px");
  await expect(box).toHaveCSS("height", "22px");
  const before = await box.boundingBox();
  await page.emulateMedia({ forcedColors: "none" });
  const image = file.locator("img");
  await expect(image).toBeVisible();
  await image.evaluate((el) => el.decode());
  expect(await image.locator("..").boundingBox()).toEqual(before);
  expect(await page.evaluate(() => globalThis.__cls)).toBe(0);
});

test("import a device icon set and override a file type without changing its pack", async ({ page }) => {
  test.setTimeout(180_000);
  await bootExplorer(page, "modern", "colour", "light");
  const python = explorerRow(page, "main.py");
  await page.getByRole("tab", { name: "Settings", exact: true }).first().click();
  await page.getByRole("navigation", { name: "Settings sections" }).getByRole("button", { name: "Appearance", exact: true }).click();
  const settings = page.locator('[data-settings-anchor="file-icons"]');
  await settings.getByLabel("Icon files").setInputFiles([
    "tests/fixtures/file-icons/manifest.json", "tests/fixtures/file-icons/planet.svg",
  ]);
  const image = python.locator("img");
  await expect(image).toHaveAttribute("src", /^data:image\/svg\+xml;base64,/);
  const source = await image.getAttribute("src");
  const cleaned = Buffer.from(source.split(",")[1], "base64").toString();
  expect(cleaned).toContain("<ellipse");
  expect(cleaned).not.toMatch(/script|style|onload|foreignObject|image|animate|<set|iframe|audio|video|bad|999999/i);
  await expect.poll(() => image.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  await settings.getByLabel("Extension", { exact: true }).fill(".py");
  await settings.getByLabel("Your emoji").fill("🪐");
  await settings.getByRole("button", { name: "Add icon" }).click();
  await expect(python).toContainText("🪐");
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_AA).include('[data-settings-anchor="file-icons"]').analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  await settings.screenshot({ path: "test-results/file-icon-shots/user-settings.png" });
  await page.locator(FILES).screenshot({ path: "test-results/file-icon-shots/user-explorer.png" });
  await settings.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(image).toHaveAttribute("src", source);
  const picker = settings.getByLabel("Icon pack", { exact: true });
  const orbit = await picker.inputValue();
  for (let i = 0; i < 10; i++) {
    await picker.selectOption("modern");
    await expect(image).toHaveAttribute("src", /\.svg$/);
    await picker.selectOption(orbit);
    await expect(image).toHaveAttribute("src", source);
  }
  await settings.getByRole("button", { name: "Remove Orbit" }).click();
  await expect(image).toHaveAttribute("src", /\.svg$/);
});
