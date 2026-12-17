// Moving a tab's content into another pane (ruling LM, research/liquid-tabs/pane-drop-ruling.md):
// the drop area is a card in the place the drop takes, naming what is carried; on a drop on an edge
// a copy of the card travels into the pane the drop made and is removed, while that pane only fades
// in. The pane itself is never moved, scaled, clipped or filtered.
// Caveat: the drag is synthetic (support/tabDrag.mjs says what that leaves out); the copy's flight
// is read from its WAAPI keyframes, not from painted frames.

import { expect, test } from "@playwright/test";

import { activateFirstEditor, explorerRow } from "../../browser/core/app.mjs";
import { composite, contrastRatio, parseColor } from "../support/surfaceProbes.mjs";
import { applyShippedTheme, shippedThemeNames } from "../support/themeSwitch.mjs";
import { dragEventAt, endDrag, openTabs, seedDragVisit, startDrag, stripTabIds } from "../support/tabDrag.mjs";

const panes = (page) => page.locator("[data-osio-pane]");
const ghosts = (page) => page.locator(".osio-drop-ghost");

/** Where in a pane's body a zone is aimed: its middle, or close to one edge. */
async function zonePoint(page, paneIndex, zone) {
  const body = await panes(page).nth(paneIndex).boundingBox();
  const at = { center: [0.5, 0.55], left: [0.06, 0.55], right: [0.94, 0.55], top: [0.5, 0.12], bottom: [0.5, 0.94] }[zone];
  return { x: body.x + body.width * at[0], y: body.y + body.height * at[1] };
}

async function dropTab(page, tabId, paneIndex, zone) {
  await startDrag(page, tabId);
  const point = await zonePoint(page, paneIndex, zone);
  await dragEventAt(page, "dragover", point.x, point.y);
  await expect(page.locator(`[data-drop-zone="${zone}"]`)).toBeVisible();
  await dragEventAt(page, "drop", point.x, point.y);
  await endDrag(page);
}

/** Counts copies of the card appended to <body> from now on. */
const countGhostsAppended = (page) =>
  page.evaluate(() => {
    globalThis.__ghostsAppended = 0;
    new MutationObserver((records) => {
      for (const record of records) for (const node of record.addedNodes) if (node.classList?.contains("osio-drop-ghost")) globalThis.__ghostsAppended += 1;
    }).observe(document.body, { childList: true });
  });
const ghostsAppended = (page) => page.evaluate(() => globalThis.__ghostsAppended);

/** Samples every pane's transform, clip-path and filter on each frame for `ms`; returns the odd ones. */
const paneOddities = (page, ms) =>
  page.evaluate((ms) => new Promise((resolve) => {
    const odd = [];
    const end = performance.now() + ms;
    const sample = () => {
      for (const pane of document.querySelectorAll("[data-osio-pane]")) {
        const style = getComputedStyle(pane);
        for (const [name, value] of [["transform", style.transform], ["clip-path", style.clipPath], ["filter", style.filter]]) if (value !== "none") odd.push(`${name}: ${value}`);
      }
      if (performance.now() < end) requestAnimationFrame(sample);
      else resolve(odd);
    };
    requestAnimationFrame(sample);
  }), ms);

test.describe("a tab's content moved into another pane", () => {
  test("LM-8: the card names the carried tab, and a page dragged from the sidebar", async ({ page, baseURL }) => {
    await seedDragVisit(page);
    const [first] = await openTabs(page, baseURL, 2);
    const title = await page.locator(`[data-tab-id="${first}"]`).innerText();
    await startDrag(page, first);
    const centre = await zonePoint(page, 0, "center");
    await dragEventAt(page, "dragover", centre.x, centre.y);
    await expect(page.locator(".osio-drop-label")).toHaveText(title);
    await endDrag(page);

    await explorerRow(page, "Tasks database").evaluate((row) => {
      const source = row.matches("[draggable=true]") ? row : row.querySelector("[draggable=true]");
      window.__drag = { id: "", data: new DataTransfer() };
      source.dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: window.__drag.data }));
    });
    await dragEventAt(page, "dragover", centre.x, centre.y);
    await expect(page.locator(".osio-drop-label")).toHaveText("Tasks database");
  });

  test("LM-1/2/3/5: the last tab of a pane dropped on the other pane's left edge: the card flies into the new pane, which only fades in", async ({ page, baseURL }) => {
    await seedDragVisit(page);
    const [first, second] = await openTabs(page, baseURL, 2);
    await dropTab(page, second, 0, "right");
    await expect(panes(page)).toHaveCount(2);
    await page.waitForTimeout(1000);

    await countGhostsAppended(page);
    await startDrag(page, first);
    const edge = await zonePoint(page, 1, "left");
    await dragEventAt(page, "dragover", edge.x, edge.y);
    await expect(page.locator('[data-drop-zone="left"]')).toBeVisible();
    await page.evaluate(({ x, y }) => {
      document.elementFromPoint(x, y).dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: window.__drag.data, clientX: x, clientY: y }));
    }, edge);
    const oddities = paneOddities(page, 600);
    const flight = await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => {
      const ghost = document.querySelector(".osio-drop-ghost");
      const motion = ghost?.getAnimations()[0];
      // Where the copy starts: its own box, before the transform that moves it.
      const from = ghost && { x: parseFloat(ghost.style.left), y: parseFloat(ghost.style.top), width: parseFloat(ghost.style.width), height: parseFloat(ghost.style.height) };
      resolve(motion ? { from, last: motion.effect.getKeyframes().at(-1).transform, blur: getComputedStyle(ghost).backdropFilter, hidden: ghost.getAttribute("aria-hidden"), inert: ghost.inert, events: getComputedStyle(ghost).pointerEvents } : null);
    }))));
    await endDrag(page);
    expect(flight, "a copy of the card is in flight").not.toBeNull();
    expect({ blur: flight.blur, hidden: flight.hidden, inert: flight.inert, events: flight.events }).toEqual({ blur: "none", hidden: "true", inert: true, events: "none" });

    await expect(panes(page)).toHaveCount(2);
    const made = panes(page).first();
    await expect(made).toHaveAttribute("data-pane-enter", "drop");
    await expect(made.locator(`[data-tab-id="${first}"]`)).toHaveCount(1);
    const to = await made.boundingBox();
    const [, dx, dy, sx, sy] = flight.last.match(/translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([-\d.]+), ([-\d.]+)\)/).map(Number);
    const end = { x: flight.from.x + dx, y: flight.from.y + dy, width: flight.from.width * sx, height: flight.from.height * sy };
    for (const key of ["x", "y", "width", "height"]) expect(Math.abs(end[key] - to[key]), `the copy lands on the new pane's ${key}`).toBeLessThanOrEqual(2);

    expect(await oddities).toEqual([]);
    await page.waitForTimeout(1000);
    await expect(ghosts(page)).toHaveCount(0);
    expect(await ghostsAppended(page)).toBe(1);
  });

  test("LM-2/4/6: twenty drops leave no copy; a centre drop makes none; a split by button after a drop grows in", async ({ page, baseURL }) => {
    await seedDragVisit(page);
    const [, second] = await openTabs(page, baseURL, 2);
    await countGhostsAppended(page);
    for (let round = 0; round < 10; round += 1) {
      await dropTab(page, second, 0, "right");
      await expect(panes(page)).toHaveCount(2);
      await dropTab(page, second, 0, "center");
      await expect(panes(page)).toHaveCount(1);
    }
    expect(await stripTabIds(page)).toContain(second);
    await page.waitForTimeout(1000);
    await expect(ghosts(page)).toHaveCount(0);
    expect(await ghostsAppended(page), "one copy per edge drop, none for a centre drop").toBe(10);

    await dropTab(page, second, 0, "right");
    await page.locator('button[title="Split right"]').first().click();
    await expect(panes(page)).toHaveCount(3);
    await expect(page.locator('[data-pane-enter="split"]')).toHaveCount(1);
    expect(await ghostsAppended(page)).toBe(11);
  });

  // The owner's rule (2026-12-16): contrast holds after a live theme switch, in every theme.
  // Caveat: the ground is the label's own background over the card's colour over the pane's; the
  // card's light and gloss are pictures and are not in the number.
  test("LM-9: the card's label stays readable after a live switch to every shipped theme", async ({ page, baseURL }) => {
    await seedDragVisit(page);
    const [first] = await openTabs(page, baseURL, 2);
    const names = await shippedThemeNames(page);
    expect(names.length).toBeGreaterThan(5);
    const low = [];
    for (const name of names) {
      await applyShippedTheme(page, name);
      await startDrag(page, first);
      const centre = await zonePoint(page, 0, "center");
      await dragEventAt(page, "dragover", centre.x, centre.y);
      const colours = await page.locator(".osio-drop-label").evaluate((label) => {
        const layers = [];
        for (let node = label; node; node = node.parentElement) layers.push(getComputedStyle(node).backgroundColor);
        return { ink: getComputedStyle(label).color, layers };
      });
      let ground = [255, 255, 255];
      for (const layer of colours.layers.reverse()) ground = composite(parseColor(layer), ground);
      const ink = composite(parseColor(colours.ink), ground);
      const ratio = contrastRatio(ink, ground);
      if (ratio < 4.5) low.push(`${name}: ${ratio.toFixed(2)}`);
      await endDrag(page);
    }
    expect(low).toEqual([]);
  });

  test("LM-10: with reduced motion no copy is made and the new pane has no animation", async ({ page, baseURL }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await seedDragVisit(page);
    const [, second] = await openTabs(page, baseURL, 2);
    await countGhostsAppended(page);
    await dropTab(page, second, 0, "right");
    await expect(panes(page)).toHaveCount(2);
    await page.waitForTimeout(300);
    expect(await ghostsAppended(page)).toBe(0);
    expect(await panes(page).evaluateAll((list) => list.flatMap((pane) => pane.getAnimations()).filter((motion) => motion.playState === "running").length)).toBe(0);
  });

  test("LM-13: in a zoomed pane the card's copy starts where the card is painted", async ({ page, baseURL }) => {
    await seedDragVisit(page);
    const [, second] = await openTabs(page, baseURL, 2);
    const editor = await activateFirstEditor(page);
    await editor.click();
    for (let step = 0; step < 4; step += 1) await page.keyboard.press("Control+=");
    const zoom = await editor.evaluate((element) => element.currentCSSZoom ?? 1);
    test.skip(zoom <= 1, "pane zoom is off in this build or browser");
    await startDrag(page, second);
    const edge = await zonePoint(page, 0, "right");
    await dragEventAt(page, "dragover", edge.x, edge.y);
    // The card grows in from 96 %; compared with the layout it rests in, it must be at rest.
    await expect.poll(() => page.locator("[data-drop-zone]").evaluate((card) => card.getAnimations().length)).toBe(0);
    const body = await page.locator("[data-drop-zone]").evaluate((card) => card.parentElement.getBoundingClientRect().toJSON());
    await page.evaluate(({ x, y }) => {
      globalThis.__ghostStart = null;
      new MutationObserver((records, watcher) => {
        const ghost = records.flatMap((record) => [...record.addedNodes]).find((node) => node.classList?.contains("osio-drop-ghost"));
        if (!ghost) return;
        globalThis.__ghostStart = { x: parseFloat(ghost.style.left), y: parseFloat(ghost.style.top), right: parseFloat(ghost.style.left) + parseFloat(ghost.style.width) };
        watcher.disconnect();
      }).observe(document.body, { childList: true });
      document.elementFromPoint(x, y).dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: window.__drag.data, clientX: x, clientY: y }));
    }, edge);
    await endDrag(page);
    const start = await page.evaluate(() => globalThis.__ghostStart);
    // The right card is inset 4px (CSS px, so 4 × zoom on screen) from the top and right of the
    // body, and starts at its middle.
    expect(Math.abs(start.x - (body.x + body.width / 2))).toBeLessThanOrEqual(2);
    expect(Math.abs(start.y - (body.y + 4 * zoom))).toBeLessThanOrEqual(2);
    expect(Math.abs(start.right - (body.x + body.width - 4 * zoom))).toBeLessThanOrEqual(2);
  });

  test("LM-11: with reduced transparency the card is opaque, with a 2px accent border", async ({ page, baseURL }) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-transparency", value: "reduce" }] });
    await seedDragVisit(page);
    const [first] = await openTabs(page, baseURL, 2);
    await startDrag(page, first);
    const centre = await zonePoint(page, 0, "center");
    await dragEventAt(page, "dragover", centre.x, centre.y);
    const card = await page.locator("[data-drop-zone]").evaluate((box) => ({ fill: getComputedStyle(box).backgroundColor, image: getComputedStyle(box).backgroundImage, border: getComputedStyle(box).borderTopWidth }));
    expect(parseColor(card.fill).a).toBe(1);
    expect(card.image).toBe("none");
    expect(card.border).toBe("2px");
    await endDrag(page);
  });
});
