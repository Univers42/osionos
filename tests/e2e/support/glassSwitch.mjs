// What the Liquid Glass switch's specs share: finding the switches of an open settings section,
// knowing what each shows, and driving one with a mouse or a finger through CDP, whose events
// carry the timestamps written here, so a flick's speed does not depend on the machine's load.

import { expect } from "@playwright/test";

import { openFreshPage } from "../../browser/core/app.mjs";
import { openSettings, region } from "./settingsHelpers.mjs";
import { html } from "./surfaceProbes.mjs";

export const switches = (page) => region(page).locator('button[role="switch"]');
/** Painted, and painted in the state the switch is in. */
export const showsItsState = (button) => button.evaluate((b) => b.getAttribute("data-glass-painted") === (b.getAttribute("aria-checked") === "true" ? "on" : "off"));
export const cdp = (page) => page.context().newCDPSession(page);

/**
 * Glass paints only a switch on screen (an IntersectionObserver per canvas); one the pane clips
 * keeps the CSS switch until it scrolls in. So each is brought into view, then the top again.
 */
export async function expectEachPaintedInView(page) {
  const all = await switches(page).all();
  expect(all.length).toBeGreaterThan(3);
  for (const one of all) {
    await one.scrollIntoViewIfNeeded();
    await expect.poll(() => showsItsState(one)).toBe(true);
  }
  await all[0].scrollIntoViewIfNeeded();
}

/** Opens Notifications (six switches) under the first-visit Liquid Glass look and waits until each is painted. */
export async function openGlassSwitches(page, baseURL) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openFreshPage(page, baseURL);
  await expect(html(page)).toHaveAttribute("data-material", "liquid-glass");
  await openSettings(page, "Notifications");
  await expect(switches(page).first()).toBeVisible();
  await expectEachPaintedInView(page);
}

/** Where the knob rests in the library's shape (switchShape.ts), as a share of the track's width. */
export const KNOB_REST = { off: 45 / 137, on: 92 / 137 };

/**
 * The middle of the white knob the canvas shows, as a share of the button's width; null when no
 * white pill is drawn (a held knob is a clear lens).
 * Caveat: "white" is every channel at 225 or more along the track's middle line, which tells the
 * knob from the shipped themes' tracks but not from an accent as light as white (Mono dark, whose
 * knob is dark).
 */
export const knobAt = (button) =>
  button.locator("canvas").evaluate((canvas) => {
    const ratio = canvas.width / Number.parseFloat(canvas.style.width);
    const [track, own] = [canvas.parentElement.getBoundingClientRect(), canvas.getBoundingClientRect()];
    const width = Math.round(track.width * ratio);
    const row = canvas.getContext("2d").getImageData(Math.round((track.left - own.left) * ratio), Math.round((track.top - own.top + track.height / 2) * ratio), width, 1).data;
    const white = [];
    for (let x = 0; x < width; x++) if (row[x * 4 + 3] === 255 && Math.min(row[x * 4], row[x * 4 + 1], row[x * 4 + 2]) >= 225) white.push(x);
    return white.length < width / 4 ? null : (white[0] + white[white.length - 1] + 1) / 2 / width;
  });

/** Where a pointer takes the knob: its middle, at the track's mid height. */
async function knobPoint(button) {
  const box = await button.boundingBox();
  const on = (await button.getAttribute("aria-checked")) === "true";
  return { x: box.x + box.width * (on ? KNOB_REST.on : KNOB_REST.off), y: box.y + box.height / 2 };
}

/**
 * Presses the knob with the mouse, slides `dx` px in `moves` steps `gap` ms apart, holds `hold`
 * ms and lets go. With `release: false` the button stays down, and the returned `nudge` moves
 * the pointer one more pixel and `letGo` releases it.
 */
export async function slideKnob(page, button, { dx, moves = 4, gap = 10, hold = 0, release = true }) {
  const session = await cdp(page);
  const { x, y } = await knobPoint(button);
  let at = Date.now() / 1000;
  const mouse = (type, px, buttons) => session.send("Input.dispatchMouseEvent", { type, x: px, y, button: "left", buttons, clickCount: 1, timestamp: at });
  await mouse("mouseMoved", x, 0);
  await mouse("mousePressed", x, 1);
  for (let step = 1; step <= moves; step++) {
    at += gap / 1000;
    await mouse("mouseMoved", x + (dx * step) / moves, 1);
  }
  if (hold) await page.waitForTimeout(hold);
  at += (hold + 5) / 1000;
  const letGo = () => mouse("mouseReleased", x + dx, 0);
  if (release) await letGo();
  return { letGo, nudge: () => mouse("mouseMoved", x + dx + Math.sign(dx), 1) };
}

/** The same with a finger; `dy` pans it up or down instead, and no path at all is a tap. */
export async function slideFinger(page, button, { dx = 0, dy = 0, moves = 4, gap = 10, hold = 0 }) {
  const session = await cdp(page);
  await session.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  const { x, y } = await knobPoint(button);
  let at = Date.now() / 1000;
  const touch = (type, points) => session.send("Input.dispatchTouchEvent", { type, touchPoints: points, timestamp: at });
  await touch("touchStart", [{ x, y }]);
  for (let step = 1; (dx || dy) && step <= moves; step++) {
    at += gap / 1000;
    await page.waitForTimeout(gap);
    await touch("touchMove", [{ x: x + (dx * step) / moves, y: y + (dy * step) / moves }]);
  }
  if (hold) await page.waitForTimeout(hold);
  at += (hold + 5) / 1000;
  await touch("touchEnd", []);
}
