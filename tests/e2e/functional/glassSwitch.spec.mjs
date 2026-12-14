// The Liquid Glass switch (packages/osionos-ui/src/glass; ruling S-1–S-22, 2026-12-14). Under the
// material a canvas draws the library's switch inside osionos's own Toggle button; the CSS
// switch gives way only while that canvas shows the current state. These hold it to that when
// the renderer is lost, missing or refused, and hold the button, its focus ring and the files
// frames next to it unchanged.
//
// Caveat: Chromium's headless WebGL2 (SwiftShader), not a GPU; a lost context is simulated with
// WEBGL_lose_context on the one shared context the renderer makes.

import { expect, test } from "@playwright/test";

import { openFreshPage } from "../../browser/core/app.mjs";
import { placeFrames, reports } from "../support/filesFrames.mjs";
import { visitedBefore } from "../support/look.mjs";
import { openSettings, region } from "../support/settingsHelpers.mjs";
import { html } from "../support/surfaceProbes.mjs";

const switches = (page) => region(page).locator('button[role="switch"]');
const painted = (page) => page.evaluate(() => [...document.querySelectorAll('button[role="switch"]')].map((b) => b.hasAttribute("data-glass-painted")));
/** Painted, and painted in the state the switch is in. */
const showsItsState = (button) => button.evaluate((b) => b.getAttribute("data-glass-painted") === (b.getAttribute("aria-checked") === "true" ? "on" : "off"));
const cdp = (page) => page.context().newCDPSession(page);
const emulate = async (page, name, value) => (await cdp(page)).send("Emulation.setEmulatedMedia", { features: [{ name, value }] });

// The lose-context extension of the renderer's shared WebGL2 context (after a loss getExtension answers null, so it is kept now).
const CAPTURE_GL = () => {
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function getContext(kind, ...rest) {
    const context = original.call(this, kind, ...rest);
    if (kind === "webgl2" && context) (window.__glassGL ??= []).push(context.getExtension("WEBGL_lose_context"));
    return context;
  };
};

/**
 * Glass paints only a switch on screen (an IntersectionObserver per canvas); one the pane clips
 * keeps the CSS switch until it scrolls in. So each is brought into view, then the top again.
 */
async function expectEachPaintedInView(page) {
  const all = await switches(page).all();
  expect(all.length).toBeGreaterThan(3);
  for (const one of all) {
    await one.scrollIntoViewIfNeeded();
    await expect.poll(() => showsItsState(one)).toBe(true);
  }
  await all[0].scrollIntoViewIfNeeded();
}

/** Opens Notifications (six switches) under the first-visit Liquid Glass look and waits until each is painted. */
async function openGlassSwitches(page, baseURL) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openFreshPage(page, baseURL);
  await expect(html(page)).toHaveAttribute("data-material", "liquid-glass");
  await openSettings(page, "Notifications");
  await expect(switches(page).first()).toBeVisible();
  await expectEachPaintedInView(page);
}

/** The CSS switch is what shows: a coloured track and a visible knob. */
const cssShows = (button) =>
  button.evaluate((b) => getComputedStyle(b).backgroundColor !== "rgba(0, 0, 0, 0)" && getComputedStyle(b.querySelector("[data-toggle-knob]")).visibility === "visible");

test.beforeEach(({ page }) => page.route("**/*", (route) => (route.request().method() === "GET" ? route.fallback() : route.abort())));

test("under the material every switch is drawn on glass; one click toggles it once and the canvas follows", async ({ page, baseURL }) => {
  await openGlassSwitches(page, baseURL);
  const first = switches(page).first();
  const before = await first.getAttribute("aria-checked");
  expect(await cssShows(first)).toBe(false);
  await first.click();
  await expect(first).toHaveAttribute("aria-checked", before === "true" ? "false" : "true");
  await page.waitForTimeout(600);
  await expect(first).toHaveAttribute("aria-checked", before === "true" ? "false" : "true");
  await expect.poll(() => showsItsState(first)).toBe(true);
});

test("a lost context brings the CSS switch back at once, a click and a zoom during the loss keep it true, and a restore paints again (S-3, S-4, S-6)", async ({ page, baseURL }) => {
  await page.addInitScript(CAPTURE_GL);
  await openGlassSwitches(page, baseURL);
  const lose = await page.evaluate(() => window.__glassGL.length === 1 && Boolean(window.__glassGL[0]));
  expect(lose, "one shared context, which can be lost").toBe(true);
  await page.evaluate(() => window.__glassGL[0].loseContext());
  await expect.poll(() => painted(page)).not.toContain(true);
  const first = switches(page).first();
  await expect.poll(() => cssShows(first), { message: "the CSS switch fades back in (transition-colors)" }).toBe(true);
  const before = await first.getAttribute("aria-checked");
  await first.click();
  await expect(first).toHaveAttribute("aria-checked", before === "true" ? "false" : "true");
  expect(await cssShows(first), "the CSS switch shows the new state").toBe(true);
  await (await cdp(page)).send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
  await page.waitForTimeout(300);
  expect(await painted(page)).not.toContain(true);
  await page.evaluate(() => window.__glassGL[0].restoreContext());
  await expectEachPaintedInView(page);
});

test("a browser without WebGL2 keeps a working CSS switch (S-5)", async ({ page, baseURL }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function getContext(kind, ...rest) {
      return kind === "webgl2" ? null : original.call(this, kind, ...rest);
    };
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await openFreshPage(page, baseURL);
  await openSettings(page, "Notifications");
  const first = switches(page).first();
  await page.waitForTimeout(800);
  expect(await painted(page)).not.toContain(true);
  await expect.poll(() => cssShows(first), { message: "the CSS switch fades back in (transition-colors)" }).toBe(true);
  const before = await first.getAttribute("aria-checked");
  await first.click();
  await expect(first).toHaveAttribute("aria-checked", before === "true" ? "false" : "true");
});

test("a glass chunk that fails to load leaves the CSS switch and the page standing (S-5)", async ({ page, baseURL }) => {
  await page.route(/GlassSwitchPaint/, (route) => route.abort());
  await page.setViewportSize({ width: 1440, height: 900 });
  await openFreshPage(page, baseURL);
  await openSettings(page, "Notifications");
  await page.waitForTimeout(800);
  expect(await painted(page)).not.toContain(true);
  expect(await cssShows(switches(page).first())).toBe(true);
});

for (const [name, value] of [["prefers-reduced-transparency", "reduce"], ["forced-colors", "active"], ["prefers-contrast", "more"]]) {
  test(`${name}: ${value} puts the CSS switch back and removes the canvas`, async ({ page, baseURL }) => {
    await openGlassSwitches(page, baseURL);
    await emulate(page, name, value);
    await expect.poll(() => page.locator("canvas[data-glass-switch]").count()).toBe(0);
    expect(await painted(page)).not.toContain(true);
  });
}

test("without the material no switch fetches the glass chunk or draws a canvas (S-18)", async ({ page, baseURL }) => {
  const fetched = [];
  page.on("request", (request) => /GlassSwitchPaint|glass\/vendor\/runtime/.test(request.url()) && fetched.push(request.url()));
  await visitedBefore(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openFreshPage(page, baseURL);
  await expect(html(page)).not.toHaveAttribute("data-material", /./);
  await openSettings(page, "Notifications");
  await expect(switches(page).first()).toBeVisible();
  await page.waitForTimeout(800);
  expect(fetched).toEqual([]);
  expect(await page.locator("canvas[data-glass-switch]").count()).toBe(0);
});

test("the button keeps its box, and its focus ring the same pixels, whether glass or CSS draws the switch (S-7, S-8)", async ({ page, baseURL }) => {
  await page.addInitScript(CAPTURE_GL);
  await openGlassSwitches(page, baseURL);
  const first = switches(page).first();
  // Keyboard focus, so global.css's :focus-visible outline shows: 2px wide, 1px out from the button.
  await first.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(first).toBeFocused();
  const box = await first.boundingBox();
  // One pixel on the outline's inner line (2px out) at each side's middle; nearer the button the
  // track's anti-aliased edge differs by a shade between the two drawings.
  const ring = () =>
    Promise.all(
      [
        [box.x + box.width / 2, box.y - 2],
        [box.x + box.width / 2, box.y + box.height + 1],
        [box.x - 2, box.y + box.height / 2],
        [box.x + box.width + 1, box.y + box.height / 2],
      ].map(async ([x, y]) => (await page.screenshot({ clip: { x: Math.floor(x), y: Math.floor(y), width: 1, height: 1 }, animations: "disabled" })).toString("base64")),
    );
  const glass = await ring();
  await page.evaluate(() => window.__glassGL[0].loseContext());
  await expect.poll(() => painted(page)).not.toContain(true);
  expect(await first.boundingBox()).toEqual(box);
  expect(await ring()).toEqual(glass);
});

test("a theme change repaints the track in the new accent (S-10)", async ({ page, baseURL }) => {
  await openGlassSwitches(page, baseURL);
  const on = switches(page).and(page.locator('[aria-checked="true"]')).first();
  const trackPixel = () =>
    on.locator("canvas").evaluate((canvas) => {
      const { width, height } = canvas;
      // The left end of an on track: 7 CSS px of room, then 3 px into the track, at mid height.
      const ratio = width / parseFloat(canvas.style.width);
      return [...canvas.getContext("2d").getImageData(Math.round(10 * ratio), Math.round(height * 0.3), 1, 1).data];
    });
  await page.evaluate(() => document.documentElement.style.setProperty("--osio-accent", "rgb(220, 20, 20)"));
  await expect.poll(async () => { const [r, g, b] = await trackPixel(); return r > 150 && g < 90 && b < 90; }).toBe(true);
});

test("no switch canvas reaches past its clipping container, and stand-in files frames beside held switches stay unobscured (S-12, S-13)", async ({ page, baseURL }) => {
  await openGlassSwitches(page, baseURL);
  const escaping = await page.evaluate(() =>
    [...document.querySelectorAll("canvas[data-glass-switch]")].filter((canvas) => {
      let node = canvas.parentElement?.parentElement;
      while (node && getComputedStyle(node).overflowY === "visible" && getComputedStyle(node).overflowX === "visible") node = node.parentElement;
      return !node || !node.closest("[data-osio-pane]");
    }).length,
  );
  expect(escaping, "each canvas is clipped inside its pane").toBe(0);
  await page.locator('button[title="Split right"]').first().click();
  await expect(page.locator("[data-osio-pane]")).toHaveCount(2);
  await page.mouse.move(4, 896);
  // The left pane keeps Settings; a file tab's frame fills the right pane, as in the files edition.
  const { pane: _settingsPane, ...unobscured } = await placeFrames(page);
  await page.evaluate(() => document.querySelector('[data-lg-slot="pane"]').remove());
  await expect.poll(() => reports(page), { timeout: 10_000 }).toMatchObject(unobscured);
  // Hold the left pane's last switch, the nearest to the right pane: its lens swells to its fullest.
  const nearest = page.locator("[data-osio-pane]").first().locator('button[role="switch"]').last();
  await nearest.scrollIntoViewIfNeeded();
  const box = await nearest.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(500);
  expect(await reports(page)).toMatchObject(unobscured);
  await page.mouse.up();
});
