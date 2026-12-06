// Personal appearance: an accent (preset or free hue), density, corners and
// text size. Each is an attribute on <html> written by theme.ts, mirrored by the
// boot script in index.html so a stored choice is there before first paint, and
// kept under one localStorage key.

import { expect, test } from "@playwright/test";

import { customTokens, presetTokens, withAccent } from "../../../scripts/tokens/accents.mjs";
import { PALETTES } from "../../../scripts/tokens/palettes.mjs";
import { openFreshPage } from "../../browser/core/app.mjs";
import { computed, openStyleguide, section } from "../support/styleguideHelpers.mjs";

const html = (page) => page.locator("html");
const rootToken = (page, name) => page.evaluate((token) => getComputedStyle(document.documentElement).getPropertyValue(token).trim(), name);
const storedAppearance = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("osionos:appearance") ?? "null"));

/** Stores a light theme and, once per tab, the raw appearance value before the app boots. */
async function seed(page, appearance) {
  await page.addInitScript((raw) => {
    if (sessionStorage.getItem("appearance-seeded")) return;
    sessionStorage.setItem("appearance-seeded", "1");
    localStorage.setItem("osionos:theme-mode", "light");
    if (raw !== null) localStorage.setItem("osionos:appearance", raw);
  }, appearance === undefined ? null : typeof appearance === "string" ? appearance : JSON.stringify(appearance));
}

async function openAppearanceSettings(page) {
  await page.getByRole("tab", { name: "Settings", exact: true }).first().click();
  await page.getByRole("region", { name: "Settings", exact: true }).waitFor();
  await page.getByRole("navigation", { name: "Settings sections" }).getByRole("button", { name: "Appearance", exact: true }).click();
  await page.getByRole("group", { name: "Accent" }).waitFor();
}

test.describe("appearance preferences", () => {
  test("the caret is personal in every browser: colour, a drawn shape that follows typing, a reload", async ({ page, baseURL, browserName }) => {
    await seed(page);
    await openFreshPage(page, baseURL);
    await openAppearanceSettings(page);
    const tryIt = page.getByRole("textbox", { name: "Try the caret" });
    const pink = await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.style.color = "var(--osio-block-tint-pink-fg)";
      document.body.append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    });
    await page.getByRole("button", { name: "Pink caret", exact: true }).click();
    await expect(html(page)).toHaveAttribute("data-caret-color", "pink");
    await expect(tryIt).toHaveCSS("caret-color", pink);
    expect((await storedAppearance(page)).caretColor).toBe("pink");

    // The native caret cannot be thick or a block in Firefox: the app draws it instead.
    const drawn = page.locator(".osio-drawn-caret");
    await page.getByRole("group", { name: "Caret shape" }).getByRole("tab", { name: "Block" }).click();
    await expect(html(page)).toHaveAttribute("data-caret-shape", "block");
    await tryIt.click();
    await page.keyboard.press("End");
    await expect(drawn).toBeVisible();
    await expect(tryIt).toHaveCSS("caret-color", "rgba(0, 0, 0, 0)");
    await expect(drawn).toHaveCSS("background-color", pink);
    const before = (await drawn.boundingBox()).x;
    await page.keyboard.type("abc");
    await expect.poll(async () => (await drawn.boundingBox()).x).toBeGreaterThan(before + 5);
    const box = await drawn.boundingBox();
    const line = await tryIt.evaluate((element) => {
      const range = document.getSelection().getRangeAt(0);
      const rect = range.getClientRects()[0] ?? element.getBoundingClientRect();
      return { x: rect.left, y: rect.top };
    });
    expect(Math.abs(box.x - line.x)).toBeLessThan(2);
    expect(Math.abs(box.y - line.y)).toBeLessThan(2);
    await page.getByRole("group", { name: "Caret shape" }).getByRole("tab", { name: "Thick" }).click();
    await tryIt.click();
    await expect.poll(async () => Math.round((await drawn.boundingBox())?.width ?? 0)).toBe(3);
    await page.screenshot({ path: `test-results/caret-settings-${browserName}.png` });

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(html(page)).toHaveAttribute("data-caret-color", "pink");
    await expect(html(page)).toHaveAttribute("data-caret-shape", "thick");

    await openAppearanceSettings(page);
    await page.getByRole("button", { name: "Accent caret", exact: true }).click();
    await expect(html(page)).not.toHaveAttribute("data-caret-color", /.*/);
    await page.getByRole("group", { name: "Caret shape" }).getByRole("tab", { name: "Thin" }).click();
    await expect(html(page)).not.toHaveAttribute("data-caret-drawn", /.*/);
    await expect(page.locator(".osio-drawn-caret")).toBeHidden();
  });

  test("choosing an accent in Settings recolours the app and survives a reload", async ({ page, baseURL }) => {
    await seed(page);
    await openFreshPage(page, baseURL);
    await openAppearanceSettings(page);
    await page.getByRole("button", { name: "Terracotta", exact: true }).click();
    const ember = presetTokens("ember", "light")["--osio-a-solid"].toLowerCase();
    await expect(html(page)).toHaveAttribute("data-accent", "ember");
    expect((await rootToken(page, "--osio-accent")).toLowerCase()).toBe(ember);
    expect((await storedAppearance(page)).accent).toBe("ember");

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(html(page)).toHaveAttribute("data-accent", "ember");
    expect((await rootToken(page, "--osio-accent")).toLowerCase()).toBe(ember);
  });

  test("in dark each swatch shows the accent the person will get", async ({ page, baseURL }) => {
    await seed(page, { accent: "ember" });
    await page.addInitScript(() => localStorage.setItem("osionos:theme-mode", "dark"));
    await openFreshPage(page, baseURL);
    await openAppearanceSettings(page);
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    for (const label of ["Terracotta", "Indigo", "Cobalt"]) {
      await page.getByRole("button", { name: label, exact: true }).click();
      const swatch = page.getByRole("button", { name: label, exact: true });
      await expect(swatch).toHaveAttribute("aria-pressed", "true");
      const accent = await page.evaluate(() => {
        const probe = document.createElement("div");
        probe.style.backgroundColor = "var(--osio-accent)";
        document.body.append(probe);
        const value = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return value;
      });
      await expect(swatch).toHaveCSS("background-color", accent);
    }
  });

  test("the default accent writes no attribute", async ({ page, baseURL }) => {
    await seed(page, { accent: "ember" });
    await openFreshPage(page, baseURL);
    await openAppearanceSettings(page);
    await page.getByRole("button", { name: "Cobalt", exact: true }).click();
    await expect(html(page)).not.toHaveAttribute("data-accent", /.*/);
    expect((await rootToken(page, "--osio-accent")).toLowerCase()).toBe(withAccent(PALETTES[0], "light", {})["--osio-accent"].toLowerCase());
  });

  test("a stored accent is on <html> before the app mounts, so there is no flash", async ({ page, baseURL }) => {
    await seed(page, { accent: "ember", density: "compact", radius: "sharp", uiScale: "large" });
    await page.addInitScript(() => {
      window.__firstAppearance = null;
      // <html> does not exist yet when init scripts run, so watch the document.
      new MutationObserver(() => {
        const { accent, density, radius, uiScale } = document.documentElement.dataset;
        if (window.__firstAppearance || !accent) return;
        window.__firstAppearance = { accent, density, radius, uiScale, readyState: document.readyState, mounted: Boolean(document.getElementById("root")?.firstChild) };
      }).observe(document, { attributes: true, subtree: true });
    });
    await page.goto(baseURL, { waitUntil: "domcontentloaded" });
    const first = await page.evaluate(() => window.__firstAppearance);
    expect(first).toEqual({ accent: "ember", density: "compact", radius: "sharp", uiScale: "large", readyState: "loading", mounted: false });
    // CSS arrives with the app's own module, so the computed value is read once it has.
    await page.getByRole("textbox", { name: "Page title" }).waitFor({ state: "attached" }).catch(() => undefined);
    expect((await rootToken(page, "--osio-accent")).toLowerCase()).toBe(presetTokens("ember", "light")["--osio-a-solid"].toLowerCase());
  });

  test("a corrupt stored value is ignored", async ({ page, baseURL }) => {
    await seed(page, '{"accent":"chartreuse","hue":999,"density":"dense"');
    await openFreshPage(page, baseURL);
    for (const attribute of ["data-accent", "data-density", "data-radius", "data-ui-scale"]) {
      await expect(html(page)).not.toHaveAttribute(attribute, /.*/);
    }
  });

  test("compact density makes a medium button 28px and takes the frame gap to 0", async ({ page, baseURL }) => {
    await seed(page, { density: "compact" });
    await openStyleguide(page, baseURL);
    const button = section(page, "Primitives").getByRole("button", { name: "Default", exact: true });
    expect(await computed(button, "height")).toBe("28px");
    expect(await rootToken(page, "--osio-frame-gap")).toBe("0px");
  });

  test("comfortable density keeps a medium button at 32px", async ({ page, baseURL }) => {
    await seed(page);
    await openStyleguide(page, baseURL);
    const button = section(page, "Primitives").getByRole("button", { name: "Default", exact: true });
    expect(await computed(button, "height")).toBe("32px");
  });

  test("sharp corners halve the pane radius", async ({ page, baseURL }) => {
    await seed(page, { radius: "sharp" });
    await openFreshPage(page, baseURL);
    const pane = page.locator("[data-osio-pane]").first();
    expect(await computed(pane, "border-top-left-radius")).toBe("6px");
  });

  test("round corners widen the pane radius", async ({ page, baseURL }) => {
    await seed(page, { radius: "round" });
    await openFreshPage(page, baseURL);
    const pane = page.locator("[data-osio-pane]").first();
    const radius = Number.parseFloat(await computed(pane, "border-top-left-radius"));
    expect(radius).toBeCloseTo(15.96, 1);
  });

  test("the segmented controls apply instantly, persist, and clear at their defaults", async ({ page, baseURL }) => {
    await seed(page);
    await openFreshPage(page, baseURL);
    await openAppearanceSettings(page);
    const tab = (group, name) => page.getByRole("group", { name: group, exact: true }).getByRole("tab", { name, exact: true });
    await tab("Density", "Compact").click();
    await tab("Corners", "Sharp").click();
    await tab("Text size", "Large").click();
    await expect(html(page)).toHaveAttribute("data-density", "compact");
    await expect(html(page)).toHaveAttribute("data-radius", "sharp");
    await expect(html(page)).toHaveAttribute("data-ui-scale", "large");
    expect(await computed(page.locator("body"), "font-size")).toBe("15px");
    expect(await storedAppearance(page)).toMatchObject({ density: "compact", radius: "sharp", uiScale: "large" });

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(html(page)).toHaveAttribute("data-density", "compact");
    await openAppearanceSettings(page);
    await tab("Density", "Comfortable").click();
    await tab("Corners", "Default").click();
    await tab("Text size", "Default").click();
    for (const attribute of ["data-density", "data-radius", "data-ui-scale"]) {
      await expect(html(page)).not.toHaveAttribute(attribute, /.*/);
    }
    expect(await computed(page.locator("body"), "font-size")).toBe("14px");
  });

  test("a custom hue takes its accent from the slider, by keyboard too", async ({ page, baseURL }) => {
    await seed(page, { accent: "custom", hue: 140 });
    await openFreshPage(page, baseURL);
    expect(await rootToken(page, "--osio-accent")).toMatch(/^oklch\(/);
    expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("--osio-accent-hue"))).toBe("140");

    await openAppearanceSettings(page);
    const slider = page.getByRole("slider", { name: "Accent hue" });
    await expect(slider).toHaveValue("140");
    await slider.focus();
    await page.keyboard.press("ArrowRight");
    await expect(slider).toHaveValue("141");
    await expect(html(page)).toHaveCSS("--osio-accent-hue", "141");
    expect((await storedAppearance(page)).hue).toBe(141);
  });

  test("the Monaco theme receives a #RRGGBB accent for a custom hue", async ({ page }) => {
    test.setTimeout(120_000);
    await page.addInitScript(() => {
      localStorage.setItem("osionos:theme-mode", "light");
      localStorage.setItem("osionos:appearance", JSON.stringify({ accent: "custom", hue: 140 }));
    });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    // The workbench is the only layout: a file created in the sidebar Explorer opens in Monaco.
    await page.getByRole("toolbar", { name: "Workspace files actions" }).getByRole("button", { name: "New file" }).click();
    const name = page.getByRole("textbox", { name: "New file name" });
    await name.fill("hello.py");
    await name.press("Enter");
    await page.locator(".monaco-editor").first().waitFor({ timeout: 30_000 });
    // Monaco writes its theme as CSS rules; the cursor colour is the accent.
    const cursor = await page.evaluate(() => {
      const rules = [...document.querySelectorAll("style.monaco-colors")].map((style) => style.textContent ?? "").join("\n");
      return /\.cursor\s*\{[^}]*?(#[0-9a-fA-F]{6})/.exec(rules)?.[1] ?? null;
    });
    expect(cursor).toMatch(/^#[0-9A-F]{6}$/i);
    const want = customTokens("light", 140)["--osio-a-solid"];
    const channel = (hex, at) => Number.parseInt(hex.slice(at, at + 2), 16);
    for (const at of [1, 3, 5]) expect(Math.abs(channel(cursor, at) - channel(want, at))).toBeLessThanOrEqual(3);
  });
  // Chromium clips an out-of-gamut oklch() per channel, so the generator's numbers are not
  // enough: read the painted pixels back and measure the contrast the person actually gets.
  test("a teal custom hue keeps accent text readable on Nord's muted surface as painted", async ({ page, baseURL }) => {
    await page.addInitScript(() => localStorage.setItem("osionos:palette", "nord"));
    await seed(page, { accent: "custom", hue: 192 });
    await openFreshPage(page, baseURL);
    const ratio = await page.evaluate(() => {
      const paint = (token) => {
        const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
        ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
        ctx.fillRect(0, 0, 1, 1);
        const linear = [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((v) => ((v / 255 + 0.055) / 1.055) ** 2.4);
        return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
      };
      const [a, b] = [paint("--osio-accent-text"), paint("--osio-bg-muted")];
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  test("a stored hue that is a string falls back to 260 in the boot script as in theme.ts, so the accent never changes on mount", async ({ page, baseURL }) => {
    await seed(page, { accent: "custom", hue: "140" });
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        window.__firstHue = document.documentElement.style.getPropertyValue("--osio-accent-hue");
      });
    });
    await openFreshPage(page, baseURL);
    expect(await page.evaluate(() => window.__firstHue)).toBe("260");
  });
});
