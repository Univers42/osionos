// What the glass Button's specs share: the first-visit Liquid Glass look with the Appearance ask
// for refracting buttons, a board of Buttons to look at, and one pixel of what the browser shows.

import { expect } from "@playwright/test";

import { openFreshPage } from "../../browser/core/app.mjs";
import { html, setAttrs } from "./surfaceProbes.mjs";

export const boardButtons = (page) => page.locator("[data-glass-board] [data-osio-button]");
export const boardHosts = (page) => page.locator("[data-glass-board] [data-glass-host]");
export const readyHosts = (page) => page.locator("[data-glass-board] [data-glass-host][data-glass-ready]");
export const cdp = (page) => page.context().newCDPSession(page);
export const emulate = async (page, name, value) => (await cdp(page)).send("Emulation.setEmulatedMedia", { features: [{ name, value }] });

export async function openLiquidGlass(page, baseURL) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openFreshPage(page, baseURL);
  await expect(html(page)).toHaveAttribute("data-material", "liquid-glass");
}

/** The Appearance ask, written as theme.ts writes it (Settings itself is driven once, in glassButton.spec.mjs). */
export const askForGlass = (page) => setAttrs(page, { glassControls: "refracting" });

/** Mounts a board of Buttons (mountGlassButtons.tsx); window.__unmountBoard takes it away. */
export async function mountBoard(page, board) {
  const module = await page.evaluateHandle(() => import("/tests/e2e/support/mountGlassButtons.tsx"));
  await module.evaluate((loaded, options) => {
    globalThis.__unmountBoard?.();
    globalThis.__unmountBoard = loaded.mountGlassButtons(options);
  }, board);
}

export async function openGlassBoard(page, baseURL, board) {
  await openLiquidGlass(page, baseURL);
  await askForGlass(page);
  await mountBoard(page, board);
  await expect(readyHosts(page)).toHaveCount(board.count);
}

/** One pixel of what the browser shows at a page point, as [r, g, b]. */
export async function pixelAt(page, x, y) {
  const shot = await page.screenshot({ clip: { x: Math.floor(x), y: Math.floor(y), width: 1, height: 1 } });
  return page.evaluate(async (base64) => {
    const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))], { type: "image/png" }));
    const context = new OffscreenCanvas(1, 1).getContext("2d");
    context.drawImage(bitmap, 0, 0, 1, 1);
    return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
  }, shot.toString("base64"));
}

/** What a CSS colour looks like once painted, as [r, g, b]: a swatch is drawn in a corner, read, and removed. */
export async function paintedColour(page, colour) {
  await page.evaluate((value) => {
    const swatch = Object.assign(document.createElement("div"), { id: "lg-swatch" });
    swatch.style.cssText = `position:fixed;left:0;top:0;width:4px;height:4px;z-index:99999;background:${value}`;
    document.body.append(swatch);
  }, colour);
  const pixel = await pixelAt(page, 1, 1);
  await page.evaluate(() => document.getElementById("lg-swatch").remove());
  return pixel;
}

export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Moves keyboard focus onto the Button, so :focus-visible holds (a programmatic focus alone may not). */
export async function focusByKeyboard(page, button) {
  await button.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(button).toBeFocused();
}
