// Glass kit 4, K4-0 (devil 2026-12-14): the liquid-glass library's popup glass on the app's own
// Popover. G4-5: the panel carries data-open while open and data-ending-style while it closes,
// stays mounted until the glass is back in the control, and is gone within the 600 ms ceiling.
// G4-7: reduced motion keeps the CSS panel. Rest: at most two contexts and no draw.
//
// Caveat: headless Chromium draws WebGL2 in software; "drawn" is a surface canvas with a size.

import { expect, test } from "@playwright/test";

import { openLiquidGlass } from "../support/glassButton.mjs";
import { setAttrs } from "../support/surfaceProbes.mjs";

const anchor = (page) => page.locator("[data-board-anchor]");
const panel = (page) => page.locator("[data-osio-popover]");

async function mountBoard(page) {
  const module = await page.evaluateHandle(() => import("/tests/e2e/support/mountGlassPopover.tsx"));
  await module.evaluate((loaded) => {
    globalThis.__unmountPopover?.();
    globalThis.__unmountPopover = loaded.mountGlassPopover("left:520px;top:220px");
  });
}

const surfaceDrawn = (page) => panel(page).evaluate((node) => [...node.querySelectorAll(":scope > canvas")].some((canvas) => canvas.width > 0 && canvas.height > 0));

test("the panel swells out of its control as the library's glass, and closes back into it (G4-5)", async ({ page, baseURL }) => {
  await openLiquidGlass(page, baseURL);
  await mountBoard(page);
  await anchor(page).click();
  await expect(panel(page)).toHaveAttribute("data-glass-popup", "");
  await expect(panel(page)).toHaveAttribute("data-open", "");
  await expect(anchor(page)).toHaveAttribute("data-glass-anchor", "");
  await expect.poll(() => surfaceDrawn(page)).toBe(true);
  await expect(page.getByRole("menuitem", { name: "Express" })).toBeVisible();
  await page.waitForTimeout(700);
  // The glass is the panel's ground: the material's frosted overlay rule must not lay its own under it.
  const ground = await panel(page).evaluate((node) => { const style = getComputedStyle(node); return { color: style.backgroundColor, image: style.backgroundImage, filter: style.backdropFilter, shadow: style.boxShadow }; });
  expect(ground).toEqual({ color: "rgba(0, 0, 0, 0)", image: "none", filter: "none", shadow: "none" });
  await page.screenshot({ path: "test-results/glass-popover-open.png", clip: { x: 480, y: 180, width: 360, height: 280 } });

  // The closing mark can last less than a poll: an observer keeps what the panel went through.
  await panel(page).evaluate((node) => {
    globalThis.__closing = { ending: false, at: 0, gone: 0 };
    new MutationObserver(() => { if (node.hasAttribute("data-ending-style")) globalThis.__closing.ending = true; }).observe(node, { attributes: true });
    new MutationObserver(() => { if (!node.isConnected && !globalThis.__closing.gone) globalThis.__closing.gone = performance.now(); }).observe(document.body, { childList: true });
  });
  await page.keyboard.press("Escape");
  await page.evaluate(() => { globalThis.__closing.at = performance.now(); });
  await expect(panel(page)).toHaveCount(0, { timeout: 2000 });
  const closing = await page.evaluate(() => globalThis.__closing);
  expect(closing.ending, "the panel was marked as closing while it stayed").toBe(true);
  expect(closing.gone - closing.at, "gone within the ceiling and a frame").toBeLessThan(800);
});

test("reduced motion, the app's own, keeps the CSS panel (G4-7)", async ({ page, baseURL }) => {
  await openLiquidGlass(page, baseURL);
  await setAttrs(page, { motion: "reduce" });
  await mountBoard(page);
  await anchor(page).click();
  await expect(panel(page)).toBeVisible();
  await expect(panel(page)).not.toHaveAttribute("data-glass-popup", "");
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
});

test("an open glass panel at rest holds at most two contexts and draws nothing", async ({ page, baseURL }) => {
  await page.addInitScript(() => {
    const seen = new Set();
    globalThis.__gl = { contexts: 0, draws: 0 };
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function counted(kind, ...rest) {
      const context = getContext.call(this, kind, ...rest);
      if (kind === "webgl2" && context && !seen.has(context)) { seen.add(context); globalThis.__gl.contexts += 1; }
      return context;
    };
    for (const name of ["drawArrays", "drawElements"]) {
      const draw = WebGL2RenderingContext.prototype[name];
      WebGL2RenderingContext.prototype[name] = function countedDraw(...args) { globalThis.__gl.draws += 1; return draw.apply(this, args); };
    }
  });
  await openLiquidGlass(page, baseURL);
  await mountBoard(page);
  await anchor(page).click();
  await expect.poll(() => surfaceDrawn(page)).toBe(true);
  // The pointer stays on the trigger: a hovered, open control is the case that used to draw on.
  // Caveat: settled means a quiet second within ten (the jolt after an open lasts ~4.4 s, P8, more
  // on a loaded machine); a loop that draws once a second or slower is not caught.
  const quiet = async () => {
    const before = await page.evaluate(() => globalThis.__gl.draws);
    await page.waitForTimeout(1000);
    return (await page.evaluate(() => globalThis.__gl.draws)) === before;
  };
  await expect.poll(quiet, { timeout: 10_000, intervals: [0] }).toBe(true);
  const settled = await page.evaluate(() => ({ ...globalThis.__gl }));
  await page.waitForTimeout(1000);
  const rest = await page.evaluate(() => ({ ...globalThis.__gl }));
  expect(rest.contexts, "the page's WebGL2 contexts").toBeLessThanOrEqual(2);
  expect(rest.draws - settled.draws, "draws at rest").toBe(0);
});
