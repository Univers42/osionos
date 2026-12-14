// A pointer on the Liquid Glass switch (packages/osionos-ui/src/glass/switchDrag.ts; ruling
// "glass kit" K-2–K-8, 2026-12-14). A drag slides the knob and where it is let go decides the
// side; nothing a pointer does toggles twice; and with no pointer on the switch its knob is
// drawn at the end its state names.
//
// Caveat: the mouse and the finger are CDP's synthetic input on Chromium's headless build. A
// finger's tap slop, and whether a click follows a touch, are that build's (15 px, a desktop
// one), not a phone's: a phone that sends no click after a 5 px drag takes the same path as the
// drag across here, which no click follows.

import { expect, test } from "@playwright/test";

import { KNOB_REST, knobAt, openGlassSwitches, showsItsState, slideFinger, slideKnob, switches } from "../support/glassSwitch.mjs";

test.beforeEach(({ page }) => page.route("**/*", (route) => (route.request().method() === "GET" ? route.fallback() : route.abort())));

const flipped = (value) => (value === "true" ? "false" : "true");
const knobRestsAt = async (button, state) => Math.abs(((await knobAt(button)) ?? -1) - KNOB_REST[state === "true" ? "on" : "off"]) < 0.04;

/** The switch reads `expected`, still does half a second on, and its knob has come to rest at that end (K-5). */
async function settled(page, button, expected) {
  await expect(button).toHaveAttribute("aria-checked", expected);
  await page.waitForTimeout(500);
  await expect(button, "toggled once, not twice").toHaveAttribute("aria-checked", expected);
  await expect.poll(() => showsItsState(button)).toBe(true);
  await expect.poll(() => knobRestsAt(button, expected), { message: "with no pointer on it, the knob is drawn at the end its state names" }).toBe(true);
}

/** The first switch, what it reads, and which way its knob can go. */
async function firstSwitch(page, baseURL) {
  await openGlassSwitches(page, baseURL);
  const first = switches(page).first();
  const state = () => first.getAttribute("aria-checked");
  return { first, state, towards: async () => ((await state()) === "true" ? -1 : 1) };
}

test("the knob follows a drag: let go past the middle it toggles once, let go short it toggles nothing, a flick toggles, and the keys still do", async ({ page, baseURL }) => {
  const { first, state, towards } = await firstSwitch(page, baseURL);
  const box = await first.boundingBox();

  // A slow drag all the way across: where it is let go decides.
  let before = await state();
  await slideKnob(page, first, { dx: (await towards()) * box.width * 0.4, gap: 30, hold: 250 });
  await settled(page, first, flipped(before));

  // A slow drag of 5 px, let go on the side it left: the click that follows is swallowed.
  before = await state();
  await slideKnob(page, first, { dx: (await towards()) * 5, gap: 30, hold: 250 });
  await settled(page, first, before);
  // And only that click: the next plain one toggles.
  await first.click();
  await settled(page, first, flipped(before));

  // A flick: 7 px in 30 ms (0.23 px/ms, over the library's 0.11) and let go at once, short of the middle.
  before = await state();
  await slideKnob(page, first, { dx: (await towards()) * 7, moves: 3, gap: 10 });
  await settled(page, first, flipped(before));

  before = await state();
  await first.focus();
  await page.keyboard.press("Space");
  await settled(page, first, flipped(before));
});

test("a finger: a tap toggles once, a drag across once, 5 px and back nothing, a flick once, and a key after a drag is its own (K-2)", async ({ page, baseURL }) => {
  const { first, state, towards } = await firstSwitch(page, baseURL);
  const tap = () => slideFinger(page, first, { hold: 60 });

  let before = await state();
  await tap();
  await settled(page, first, flipped(before));

  before = await state();
  await slideFinger(page, first, { dx: (await towards()) * 20, moves: 6, gap: 30, hold: 250 });
  await settled(page, first, flipped(before));

  // Inside the browser's tap slop, so a click follows the finger: it is the drag's, and swallowed.
  before = await state();
  await slideFinger(page, first, { dx: (await towards()) * 5, moves: 3, gap: 30, hold: 250 });
  await settled(page, first, before);
  await tap();
  await settled(page, first, flipped(before));

  before = await state();
  await slideFinger(page, first, { dx: (await towards()) * 7, moves: 3, gap: 10 });
  await settled(page, first, flipped(before));

  // No click follows a drag past the slop. The next press of Space is not taken for one.
  before = await state();
  await slideFinger(page, first, { dx: (await towards()) * 20, moves: 6, gap: 30, hold: 250 });
  await settled(page, first, flipped(before));
  await first.focus();
  await page.keyboard.press("Space");
  await settled(page, first, before);
});

test("a finger moving up or down on a switch scrolls the page and toggles nothing (K-7)", async ({ page, baseURL }) => {
  const { first, state } = await firstSwitch(page, baseURL);
  await page.setViewportSize({ width: 1440, height: 420 });
  const scrollTop = () =>
    first.evaluate((button) => {
      let node = button.parentElement;
      while (node && !(node.scrollHeight > node.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(node).overflowY))) node = node.parentElement;
      return node ? node.scrollTop : null;
    });
  await first.scrollIntoViewIfNeeded();
  const [before, from] = [await state(), await scrollTop()];
  expect(from, "the section scrolls at this height").not.toBeNull();
  await slideFinger(page, first, { dy: -90, moves: 6, gap: 20, hold: 100 });
  await expect.poll(scrollTop).toBeGreaterThan(from + 20);
  await expect(first).toHaveAttribute("aria-checked", before);
  await first.scrollIntoViewIfNeeded();
  await settled(page, first, before);
});

test("a disabled switch neither swells nor slides nor toggles under a press and a drag (K-3)", async ({ page, baseURL }) => {
  const { first, state, towards } = await firstSwitch(page, baseURL);
  const before = await state();
  expect(await knobRestsAt(first, before)).toBe(true);
  await first.evaluate((button) => { button.disabled = true; });
  const { letGo } = await slideKnob(page, first, { dx: (await towards()) * 20, gap: 30, hold: 300, release: false });
  expect(await knobRestsAt(first, before), "still the white pill where it was: no lens, no slide").toBe(true);
  await letGo();
  await settled(page, first, before);
});

test("a drag whose pointer capture is lost puts the knob back and toggles nothing, nor does the click after it (K-4)", async ({ page, baseURL }) => {
  const { first, state, towards } = await firstSwitch(page, baseURL);
  const before = await state();
  await first.evaluate((button) => button.addEventListener("pointerdown", (event) => { window.__switchPointer = event.pointerId; }, { once: true }));
  const { letGo, nudge } = await slideKnob(page, first, { dx: (await towards()) * 20, gap: 30, hold: 300, release: false });
  expect(await knobAt(first), "held and dragged, the knob is a clear lens").toBeNull();
  // The browser tells the button on the pointer's next event that the capture is gone.
  await first.evaluate((button) => button.releasePointerCapture(window.__switchPointer));
  await nudge();
  expect(await showsItsState(first)).toBe(true);
  await expect.poll(() => knobRestsAt(first, before), { message: "the knob goes back while the button is still down" }).toBe(true);
  await letGo();
  await settled(page, first, before);
});

test("at 1440, 768 and 320 px wide every switch on screen keeps the library's shape and stays inside the page (K-8)", async ({ page, baseURL }, testInfo) => {
  await openGlassSwitches(page, baseURL);
  for (const width of [1440, 768, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(400);
    // A box is right minus left in single precision: a switch laid out at a fraction of a pixel reports 49.99998 for 50.
    const boxes = await switches(page).evaluateAll((all) => all.map((button) => button.getBoundingClientRect()).filter((box) => box.width > 0).map((box) => ({ left: box.left, right: box.right, width: Math.round(box.width * 100) / 100, height: Math.round(box.height * 100) / 100 })));
    await page.screenshot({ path: testInfo.outputPath(`switches-${width}.png`) });
    expect(boxes.length, `${width}px shows the switches`).toBeGreaterThan(3);
    for (const box of boxes) {
      expect([[50, 22], [41, 18]], `${width}px: ${box.width}x${box.height}`).toContainEqual([box.width, box.height]);
      expect(box.left >= 0 && box.right <= width, `${width}px: a switch from ${box.left} to ${box.right}`).toBe(true);
    }
  }
});
