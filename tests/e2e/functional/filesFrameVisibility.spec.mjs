// The desktop files edition frames another origin's page in a pane and in the sidebar card, and
// that page takes edits only while the browser reports its frame unobscured (IntersectionObserver
// v2 `isVisible`; groot ADR 0099 LF31). A neighbour's drop shadow counts as covering it, so a look
// that adds one makes every file tab read-only with nothing else to show for it. This holds the
// shell's chrome clear of both frames under each default look, Liquid Glass included.
//
// Caveat: stand-in frames (a data: page, so another origin) placed where DesktopFileTab and
// DesktopFoldersSection place theirs, in Chromium on the web build, not the packaged desktop
// app. The pane's stand-in stops short of the bottom-right corner, where the web build floats a
// chat button the files edition does not have, so chrome there is not measured. A split pane's
// neighbour is not measured either, nor a window under 768px wide, where shell.css no longer
// clips a pane's shadow (one pane fills the window there and the sidebar is a drawer over it).

import { expect, test } from "@playwright/test";

import { openFreshPage } from "../../browser/core/app.mjs";
import { pinWarmLook, visitedBefore } from "../support/look.mjs";
import { html } from "../support/surfaceProbes.mjs";

const FRAME_SCRIPT = `new IntersectionObserver((entries) => parent.postMessage({ lgFrame: location.hash.slice(1), visible: entries.at(-1).isVisible, ratio: entries.at(-1).intersectionRatio }, "*"), { trackVisibility: true, delay: 100, threshold: [1] }).observe(document.documentElement);`;
const FRAME_PAGE = `data:text/html,${encodeURIComponent(`<script>${FRAME_SCRIPT}</script>`)}`;

/** Marks the page as the files edition does and places the two stand-in frames; their reports land in window.__lgFrames. */
const placeFrames = (page) =>
  page.evaluate((src) => {
    window.__lgFrames = {};
    window.addEventListener("message", (event) => {
      if (event.data?.lgFrame) window.__lgFrames[event.data.lgFrame] = { visible: event.data.visible, ratio: event.data.ratio };
    });
    document.documentElement.dataset.osioFilesFrames = "";
    const place = (host, slotStyle, frameStyle, name) => {
      const slot = Object.assign(document.createElement("div"), { style: `position:absolute;${slotStyle}` });
      slot.dataset.lgSlot = name;
      slot.append(Object.assign(document.createElement("iframe"), { src: `${src}#${name}`, style: `position:absolute;border:0;${frameStyle}` }));
      host.append(slot);
    };
    // DesktopFileTab: the frame fills the pane's body, flush with the tab strip and both sides.
    place(document.querySelector("[data-osio-pane] > div:last-child"), "inset:0 0 35% 0", "inset:0;width:100%;height:100%", "pane");
    // DesktopFoldersSection: the frame stays 1px inside its slot, which spans the card's width.
    const card = document.querySelector("[data-osio-sidebar-card]");
    if (getComputedStyle(card).position === "static") card.style.position = "relative";
    place(card, "left:0;right:0;top:45%;height:30%", "left:1px;top:1px;width:calc(100% - 2px);height:calc(100% - 2px)", "card");
  }, FRAME_PAGE);

const reports = (page) => page.evaluate(() => window.__lgFrames);
const bothVisible = { pane: { visible: true, ratio: 1 }, card: { visible: true, ratio: 1 } };

const LOOKS = [
  { name: "Liquid Glass, the first-visit default", prepare: () => {}, material: "liquid-glass" },
  { name: "ASAP, the default of a browser that was here before", prepare: visitedBefore, material: null },
  { name: "the built-in look", prepare: pinWarmLook, material: null },
];

test.beforeEach(({ page }) => page.route("**/*", (route) => (route.request().method() === "GET" ? route.fallback() : route.abort())));

for (const look of LOOKS) {
  test(`a frame in a pane and one in the sidebar card stay unobscured under ${look.name}`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await look.prepare(page);
    await openFreshPage(page, baseURL);
    if (look.material) await expect(html(page)).toHaveAttribute("data-material", look.material);
    else await expect(html(page)).not.toHaveAttribute("data-material", /./);
    await placeFrames(page);
    await expect.poll(() => reports(page), { timeout: 10_000 }).toEqual(bothVisible);
    // Still so after the pointer has been over the chrome around them (hover states cast nothing over a frame).
    await page.getByRole("tab", { name: "Explorer", exact: true }).first().hover();
    await page.waitForTimeout(400);
    expect(await reports(page)).toEqual(bothVisible);
  });
}

test("the probe sees a neighbour's shadow: one cast over the pane's frame turns it obscured (negative control)", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openFreshPage(page, baseURL);
  await placeFrames(page);
  await expect.poll(() => reports(page), { timeout: 10_000 }).toEqual(bothVisible);
  await page.evaluate(() => {
    const slot = document.querySelector('[data-lg-slot="pane"]').getBoundingClientRect();
    const neighbour = Object.assign(document.createElement("div"), { style: `position:fixed;z-index:30;left:${slot.left - 60}px;top:${slot.top + 40}px;width:40px;height:200px;box-shadow:0 0 60px 30px rgb(0 0 0 / 0.4)` });
    document.body.append(neighbour);
  });
  await expect.poll(async () => (await reports(page)).pane.visible, { timeout: 10_000 }).toBe(false);
});
