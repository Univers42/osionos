// The Liquid Glass Button: its solid tones painted by the liquid-glass engine once Appearance asks
// for it (ruling "glass kit 2", 2026-12-14). Off by default (G2-21); each Button in its own
// colour (G2-5); the CSS Button whenever the glass cannot draw (G2-9) or a plain-control
// preference is on (G2-11); the same box held as at rest (G2-16); a focus ring that is an
// outline (G2-17); neighbours that stay apart (G2-19); a press that lights the glass only where
// the label stays readable (vendor/kit/VENDOR.md, P6).
//
// Caveat: headless Chromium draws WebGL2 in software. "Painted" is data-glass-ready, which the
// engine sets on the first frame it copied; the colour checks read that copy.

import { expect, test } from "@playwright/test";

import { askForGlass, boardButtons, boardHosts, distance, emulate, focusByKeyboard, mountBoard, openGlassBoard, openLiquidGlass, paintedColour, pixelAt, readyHosts } from "../support/glassButton.mjs";
import { openSettings, region } from "../support/settingsHelpers.mjs";
import { html, setAttrs } from "../support/surfaceProbes.mjs";

const BOARD = { count: 6, style: "left:500px;top:200px;width:520px;padding:24px" };
const TONE_FILL = { default: "var(--osio-bg-surface)", primary: "var(--osio-accent)", danger: "var(--osio-danger)" };
const box = (locator) => locator.evaluate((el) => { const r = el.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((n) => Math.round(n * 100) / 100); });
const look = (locator) => locator.evaluate((el) => { const s = getComputedStyle(el); return { fill: s.backgroundColor, image: s.backgroundImage, shadow: s.boxShadow, scale: s.scale, transform: s.transform, outline: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineOffset}` }; });
const luminance = (rgb) => rgb.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);
/** The focus outline of a keyboard-focused Button against the ground beside it: both pixels, 2 px and 8 px left of it. */
async function outlineBeside(page, button) {
  await focusByKeyboard(page, button);
  const [x, y, , height] = await box(button);
  return { outline: await pixelAt(page, Math.round(x) - 2, y + height / 2), ground: await pixelAt(page, Math.round(x) - 8, y + height / 2) };
}
/** The middle of the glass a host's canvas shows, as [r, g, b] (the label is DOM, above the canvas). */
const glassColour = (host) =>
  host.evaluate((el) => {
    const canvas = el.querySelector(":scope > canvas");
    const [own, body] = [canvas.getBoundingClientRect(), el.getBoundingClientRect()];
    const ratio = canvas.width / own.width;
    return [...canvas.getContext("2d").getImageData(Math.round((body.x - own.x + body.width / 2) * ratio), Math.round((body.y - own.y + body.height * 0.8) * ratio), 1, 1).data].slice(0, 3);
  });

test("a new profile's solid Buttons are glass of their own colour, and Painted, once chosen, is kept and remembered as a choice (G3-9, G3-10, G2-5)", async ({ page, baseURL }) => {
  await openLiquidGlass(page, baseURL);
  await mountBoard(page, BOARD);
  await expect(html(page), "Refracting is the default with nothing stored").toHaveAttribute("data-glass-controls", "refracting");
  await expect(readyHosts(page)).toHaveCount(BOARD.count);
  const fills = {};
  for (const [tone, colour] of Object.entries(TONE_FILL)) fills[tone] = await paintedColour(page, colour);
  for (const [index, tone] of ["default", "primary", "danger"].entries()) {
    const host = boardHosts(page).nth(index);
    // The CSS ground fades out once the glass is up: read it after the fade, not during it.
    await expect.poll(() => look(host)).toMatchObject({ image: "none", shadow: "none" });
    const seen = await glassColour(host);
    const nearest = Object.keys(fills).sort((a, b) => distance(seen, fills[a]) - distance(seen, fills[b]))[0];
    expect(nearest, `Button ${index} (${tone}) shows ${seen}; fills ${JSON.stringify(fills)}`).toBe(tone);
  }

  await openSettings(page, "Appearance");
  await region(page).getByRole("group", { name: "Glass buttons" }).getByRole("tab", { name: "Painted" }).click();
  await expect(html(page)).not.toHaveAttribute("data-glass-controls");
  await expect(page.locator("[data-glass-host]")).toHaveCount(0);
  expect((await look(boardButtons(page).nth(1))).image, "the material's own gloss").toContain("linear-gradient");
  expect(await page.evaluate(() => ({ stored: JSON.parse(localStorage.getItem("osionos:appearance")).glassControls, chosen: JSON.parse(localStorage.getItem("osionos:appearance-chosen")) }))).toEqual({ stored: "plain", chosen: ["glassControls"] });

  await page.reload();
  await expect(html(page), "the boot script keeps a stored Painted").not.toHaveAttribute("data-glass-controls");
});

for (const [name, block] of [
  ["without WebGL2", (page) => page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function getContextWithoutWebgl2(kind, ...rest) { return kind === "webgl2" ? null : getContext.call(this, kind, ...rest); };
  })],
  ["when the glass chunk fails to load", (page) => page.route("**/glass/vendor/kit/glass-layer*", (route) => route.abort())],
]) {
  test(`${name}, a Button keeps its CSS body and its focus ring (G2-9)`, async ({ page, baseURL }) => {
    await block(page);
    await openLiquidGlass(page, baseURL);
    await askForGlass(page);
    await mountBoard(page, BOARD);
    await expect(boardHosts(page)).toHaveCount(BOARD.count);
    await page.waitForTimeout(1500);
    await expect(readyHosts(page)).toHaveCount(0);
    const primary = boardButtons(page).nth(1);
    expect((await look(primary)).image).toContain("linear-gradient");
    const { outline, ground } = await outlineBeside(page, primary);
    expect((await look(primary)).outline).toBe("solid 2px 1px");
    expect(distance(outline, ground), "the app's focus outline is drawn beside the Button").toBeGreaterThan(40);
  });
}

test("a held glass Button keeps its box under every press preference, and its focus ring is an outline in the ring's colour (G2-16, G2-17)", async ({ page, baseURL }) => {
  await openGlassBoard(page, baseURL, BOARD);
  for (const feedback of [null, "squish"]) {
    if (feedback) await setAttrs(page, { pressFeedback: feedback });
    for (const index of [0, 1, 2]) {
      const host = boardHosts(page).nth(index);
      const rest = await box(host);
      await page.mouse.move(rest[0] + rest[2] / 2, rest[1] + rest[3] / 2);
      await page.waitForTimeout(250);
      expect(await box(host), `hovered, ${feedback ?? "default"} press`).toEqual(rest);
      await page.mouse.down();
      await page.waitForTimeout(250);
      expect(await look(host), `held, ${feedback ?? "default"} press`).toMatchObject({ scale: "none", transform: "none" });
      expect(await box(host)).toEqual(rest);
      await page.mouse.up();
    }
  }
  await page.mouse.move(4, 896);
  for (const index of [0, 1, 2]) {
    const host = boardHosts(page).nth(index);
    const { outline, ground } = await outlineBeside(page, host);
    expect(await look(host)).toMatchObject({ shadow: "none", outline: "solid 2px 1px" });
    expect(contrast(outline, ground), `Button ${index}: outline ${outline} on ${ground}`).toBeGreaterThanOrEqual(3);
  }
});

test("a ring at the edge of a box that clips is cut the same on a glass Button as on a CSS one (G2-17)", async ({ page, baseURL }) => {
  const tight = { count: 3, style: "left:500px;top:200px;width:520px;padding:1px;overflow:hidden" };
  await openLiquidGlass(page, baseURL);
  await mountBoard(page, tight);
  const css = await outlineBeside(page, boardButtons(page).first());
  expect(distance(css.outline, css.ground), "the CSS Button's outline is cut at the box's edge").toBeLessThan(12);
  await askForGlass(page);
  await expect(readyHosts(page)).toHaveCount(tight.count);
  const glass = await outlineBeside(page, boardButtons(page).first());
  expect(distance(glass.outline, css.outline), "the same pixel under glass").toBeLessThan(12);
});

for (const [name, value] of [["prefers-reduced-transparency", "reduce"], ["forced-colors", "active"], ["prefers-contrast", "more"]]) {
  test(`when ${name} turns to ${value}, every glass host is gone within a frame (G2-11)`, async ({ page, baseURL }) => {
    await openGlassBoard(page, baseURL, BOARD);
    await page.evaluate((query) => {
      window.matchMedia(query).addEventListener("change", () => {
        requestAnimationFrame(() => { globalThis.__afterFlip = { hosts: document.querySelectorAll("[data-glass-host]").length, canvases: document.querySelectorAll("[data-glass-board] canvas").length }; });
      }, { once: true });
    }, `(${name}: ${value})`);
    await emulate(page, name, value);
    await expect.poll(() => page.evaluate(() => globalThis.__afterFlip)).toEqual({ hosts: 0, canvases: 0 });
    expect((await look(boardButtons(page).nth(1))).fill, "the CSS Button is back, with a fill of its own").not.toBe("rgba(0, 0, 0, 0)");
  });
}

// Caveat: there is no run with cohesion on to compare against. Turning COHESION.on on at run time
// changed nothing in this gap (measured 2026-12-14: 42 of 255 at most, either way), so this
// proves the gap holds only each edge's own soft pixel, not that the switch is what empties it;
// tests/canvas/glass-kit.test.ts holds the switch (P4).
test("two glass Buttons 2 px apart stay two: no bridge is drawn in the gap, at rest or while one is held (G2-19)", async ({ page, baseURL }) => {
  await openGlassBoard(page, baseURL, { count: 3, style: "left:500px;top:200px;width:520px;padding:24px", gap: 2 });
  const [first, second] = [boardHosts(page).nth(0), boardHosts(page).nth(1)];
  const [a, b] = [await box(first), await box(second)];
  expect(b[0] - (a[0] + a[2]), "the gap between them").toBeCloseTo(2, 0);
  const gap = { x: a[0] + a[2], y: a[1] + a[3] / 2 };
  const SOFT_EDGE = 64;
  /** The most alpha either canvas holds across the two gap pixels (of 255; a bridge is solid). */
  const inGap = () =>
    page.evaluate(({ x, y }) =>
      Math.max(...[...document.querySelectorAll("[data-glass-board] [data-glass-host] > canvas")].slice(0, 2).flatMap((canvas) => {
        const own = canvas.getBoundingClientRect();
        const ratio = canvas.width / own.width;
        return [0, 1].map((dx) => canvas.getContext("2d").getImageData(Math.round((x + dx - own.x) * ratio), Math.round((y - own.y) * ratio), 1, 1).data[3]);
      })), gap);
  expect(await inGap()).toBeLessThanOrEqual(SOFT_EDGE);
  await page.mouse.move(a[0] + a[2] - 6, a[1] + a[3] / 2);
  await page.mouse.down();
  await page.waitForTimeout(400);
  expect(await inGap(), "held: still no bridge").toBeLessThanOrEqual(SOFT_EDGE);
  await page.mouse.up();
});

test("a press lights the glass under a darker label and leaves it alone under a lighter one (P6)", async ({ page, baseURL }) => {
  await openLiquidGlass(page, baseURL);
  await askForGlass(page);
  const fill = { background: "rgb(110, 140, 180)", minWidth: 220 };
  await mountBoard(page, { count: 2, style: "left:500px;top:200px;width:520px;padding:24px", paint: [{ ...fill, color: "rgb(10, 10, 10)" }, { ...fill, color: "rgb(255, 255, 255)" }] });
  await expect(readyHosts(page)).toHaveCount(2);
  // Read under the pointer, clear of the label in the middle and of the bevel at the edge.
  const gain = async (host) => {
    const [x, y, , height] = await box(host);
    const point = [x + 44, y + height / 2];
    await page.mouse.move(...point);
    await page.waitForTimeout(300);
    const rest = luminance(await pixelAt(page, ...point));
    await page.mouse.down();
    await page.waitForTimeout(500);
    const held = luminance(await pixelAt(page, ...point));
    await page.mouse.up();
    await page.mouse.move(0, 0);
    await page.waitForTimeout(900);
    return held - rest;
  };
  const underDark = await gain(boardHosts(page).nth(0));
  const underLight = await gain(boardHosts(page).nth(1));
  console.log(`press light, luminance gained under the pointer: ${underDark.toFixed(3)} under a dark label, ${underLight.toFixed(3)} under a white one`);
  expect(underDark, "a dark label: the press lights the glass").toBeGreaterThan(0.03);
  expect(Math.abs(underLight), "a white label: the glass keeps its colour").toBeLessThan(0.01);
});
