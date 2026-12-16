/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   themeBlackGoldShots.spec.mjs                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Graphite Compact as the owner sees it, in both materials: pure black ground, brushed-gold
// accent, a soft gold backdrop, coloured syntax. Four scenes each for CSS (solid) and liquid
// glass — Home, a TypeScript code file open, the launcher, a title-bar menu — into
// test-results/black-gold/<material>-<scene>.png. The theme is seeded as the first-paint cache
// the app itself would write and the material as the appearance the app itself would read, so
// the shots show the shipped theme, not a hand-painted look.
// Caveat: a screenshot is evidence for a person; the assertions only pin that each surface opened.

import { mkdirSync, readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";

import { waitForRenderStability } from "../../browser/core/app.mjs";
import { compileThemeDoc } from "../../../scripts/tokens/themeCompile.mjs";
import { openLauncher } from "../support/launcher.mjs";

const SHOTS = "test-results/black-gold";
const doc = JSON.parse(readFileSync(new URL("../../../src/shared/config/themes/graphite-compact.json", import.meta.url), "utf8"));
const compiled = compileThemeDoc(doc);

const CODE = [
  "// Gold on black",
  "interface Theme { name: string; accent: string }",
  'const gold = "#d8a942";',
  "export function paint(theme: Theme): string {",
  "  const count = 42;",
  "  return `${theme.name}: ${gold}`;",
  "}",
].join("\n");

async function shoot(page, name) {
  mkdirSync(SHOTS, { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await waitForRenderStability(page);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

/** Home on the seeded theme, in the material the appearance store itself would set. */
async function openHome(page, baseURL, material) {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.addInitScript(({ base, palette, vars, surface }) => {
    localStorage.setItem("osionos:theme-mode", "dark");
    localStorage.setItem("osionos:theme-vars", JSON.stringify({ v: 1, base, palette, vars }));
    localStorage.setItem("osionos:theme-library", JSON.stringify({ state: { themes: {}, activeTheme: "Graphite Compact" }, version: 0 }));
    localStorage.setItem("osionos:appearance", JSON.stringify({ surface }));
    localStorage.setItem("osio:perf", "1");
  }, { ...compiled, surface: material === "glass" ? "liquid" : "solid" });
  await page.goto(baseURL, { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("app-shell")).toBeVisible();
  await expect(page.getByRole("tab", { name: "Home" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  if (material === "glass") await expect(page.locator("html")).toHaveAttribute("data-material", "liquid-glass");
  else await expect(page.locator("html")).not.toHaveAttribute("data-material", "liquid-glass");
}

/** A real code file page (Monaco), tokenized before the shot. */
async function openCodeFile(page) {
  await page.waitForFunction(() => typeof globalThis.__perfOpenCodePage === "function", null, { timeout: 60_000 });
  await page.evaluate(([name, body]) => globalThis.__perfOpenCodePage(name, body), ["black-gold.ts", CODE]);
  await page.locator(".monaco-editor").first().waitFor({ state: "visible", timeout: 120_000 });
  await expect.poll(() => page.locator(".monaco-editor .view-line > span > span").count(), { timeout: 120_000 }).toBeGreaterThan(0);
}

for (const material of ["css", "glass"]) {
  test(`Home on the black ground, ${material}`, async ({ page, baseURL }) => {
    await openHome(page, baseURL, material);
    await shoot(page, `${material}-home`);
  });

  test(`a TypeScript code file keeps coloured syntax on black, ${material}`, async ({ page, baseURL }) => {
    test.setTimeout(300_000); // cold Vite compile of the Monaco chunk, then the grammar
    await openHome(page, baseURL, material);
    await openCodeFile(page);
    await shoot(page, `${material}-code`);
  });

  test(`the launcher open, ${material}`, async ({ page, baseURL }) => {
    await openHome(page, baseURL, material);
    await openLauncher(page);
    await expect(page.locator('.osio-launcher-panel[role="dialog"]')).toBeVisible();
    await shoot(page, `${material}-launcher`);
  });

  test(`a title-bar menu open, ${material}`, async ({ page, baseURL }) => {
    await openHome(page, baseURL, material);
    await page.getByTestId("app-topbar").getByRole("button", { name: "File", exact: true }).click();
    await expect(page.getByRole("menu")).toBeVisible();
    await shoot(page, `${material}-menu`);
  });
}
