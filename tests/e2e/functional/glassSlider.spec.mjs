// The Liquid Glass slider (ruling "glass kit 3", 2026-12-14, G3-14 to G3-17): the liquid-glass
// library's slider painted under the app's own range input, which keeps the pointer, the keys, the
// value and the label. Refracting is the default for a new profile (G3-9), so a fresh page asks.
//
// Caveat: headless Chromium draws WebGL2 in software. "Painted" is the wrapper's data-glass-ready,
// which the paint sets once a frame is on screen. Firefox and WebKit are not run here (G3-16 asks
// for them; the project's browser suite is Chromium only).

import { expect, test } from "@playwright/test";

import { openLiquidGlass } from "../support/glassButton.mjs";
import { html, setAttrs } from "../support/surfaceProbes.mjs";

const BOARD = { style: "left:500px;top:240px" };
const slider = (page) => page.locator("[data-board-slider]");
const wrapper = (page) => page.locator("[data-slider-board] [data-glass-range]");

async function mountSlider(page, board = BOARD) {
  const module = await page.evaluateHandle(() => import("/tests/e2e/support/mountGlassSlider.tsx"));
  await module.evaluate((loaded, options) => {
    globalThis.__unmountSlider?.();
    globalThis.__unmountSlider = loaded.mountGlassSlider(options);
  }, board);
}

const value = (page) => slider(page).evaluate((input) => Number(input.value));

test("the glass paints under the input, which stays the slider: its role, its value text, and the keys (G3-14, G3-17)", async ({ page, baseURL }) => {
  await openLiquidGlass(page, baseURL);
  await mountSlider(page);
  await expect(wrapper(page)).toHaveAttribute("data-glass-ready", "");
  await expect(page.getByRole("slider", { name: "Level" })).toHaveAttribute("aria-valuetext", "40 percent");
  await expect(page.locator("[data-slider-board] canvas[data-glass-slider]")).toHaveAttribute("aria-hidden", "true");

  await slider(page).focus();
  for (const [key, expected] of [["ArrowRight", 41], ["ArrowLeft", 40], ["PageUp", 50], ["PageDown", 40], ["End", 100], ["Home", 0]]) {
    await page.keyboard.press(key);
    expect(await value(page), key).toBe(expected);
  }
  await expect(page.getByRole("slider", { name: "Level" })).toHaveAttribute("aria-valuetext", "0 percent");
});

test("a drag lands on the value under the pointer, where the glass thumb is drawn (G3-16)", async ({ page, baseURL }) => {
  await openLiquidGlass(page, baseURL);
  await mountSlider(page);
  await expect(wrapper(page)).toHaveAttribute("data-glass-ready", "");
  const box = await slider(page).boundingBox();
  // Chromium's getComputedStyle cannot read ::-webkit-slider-thumb (it answers the input's width),
  // so the drags prove the width: with the default 16 px thumb the 0.2 target lands about 8 px off.
  const thumb = 50;
  const y = box.y + box.height / 2;
  for (const target of [0.2, 0.5, 0.85]) {
    const x = box.x + thumb / 2 + target * (box.width - thumb);
    await page.mouse.move(box.x + thumb / 2 + 0.4 * (box.width - thumb), y);
    await page.mouse.down();
    await page.mouse.move(x, y, { steps: 6 });
    await page.mouse.up();
    const centre = box.x + thumb / 2 + ((await value(page)) / 100) * (box.width - thumb);
    expect(Math.abs(centre - x), `at ${target}: value ${await value(page)}`).toBeLessThanOrEqual(1 + (box.width - thumb) / 100);
  }
});

test("the focus ring shows on the glass slider (G3-15), and Painted brings the CSS slider back", async ({ page, baseURL }) => {
  await openLiquidGlass(page, baseURL);
  await mountSlider(page);
  await expect(wrapper(page)).toHaveAttribute("data-glass-ready", "");
  await slider(page).focus();
  await page.keyboard.press("ArrowRight");
  const ring = await slider(page).evaluate((input) => { const s = getComputedStyle(input); return { style: s.outlineStyle, width: s.outlineWidth }; });
  expect(ring.style).not.toBe("none");
  expect(Number.parseFloat(ring.width)).toBeGreaterThanOrEqual(2);

  await setAttrs(page, { glassControls: "plain" });
  await expect(html(page)).toHaveAttribute("data-glass-controls", "plain");
  await expect(page.locator("[data-slider-board] canvas[data-glass-slider]")).toHaveCount(0);
  await expect(page.getByRole("slider", { name: "Level" })).toHaveValue("41");
});

// The slider's own WebGL2 contexts and their draws; the kit engine's (a new profile's Refracting
// Buttons) are told apart by call stack, as glassButtonLimits does.
const COUNT_SLIDER_GL = () => {
  const mine = new Set();
  globalThis.__sliderGL = { contexts: 0, draws: 0 };
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function getCounted(kind, ...rest) {
    const context = getContext.call(this, kind, ...rest);
    if (kind === "webgl2" && context && !mine.has(context) && !new Error("who").stack.includes("/glass/vendor/kit/")) {
      mine.add(context);
      globalThis.__sliderGL.contexts += 1;
    }
    return context;
  };
  for (const name of ["drawArrays", "drawElements"]) {
    const draw = WebGL2RenderingContext.prototype[name];
    WebGL2RenderingContext.prototype[name] = function counted(...args) {
      if (mine.has(this)) globalThis.__sliderGL.draws += 1;
      return draw.apply(this, args);
    };
  }
};

test("at rest the slider holds at most two contexts and draws nothing (G3-20)", async ({ page, baseURL }) => {
  await page.addInitScript(COUNT_SLIDER_GL);
  await openLiquidGlass(page, baseURL);
  await mountSlider(page);
  await expect(wrapper(page)).toHaveAttribute("data-glass-ready", "");
  const read = () => page.evaluate(() => ({ ...globalThis.__sliderGL }));
  // Caveat: settled means no draw for a whole second after two; a spring still moving past that fails here.
  await page.waitForTimeout(2000);
  const settled = await read();
  await page.waitForTimeout(1000);
  const rest = await read();
  expect(rest.contexts, "the slider's contexts").toBeLessThanOrEqual(2);
  expect(rest.draws - settled.draws, "draws at rest").toBe(0);
});
