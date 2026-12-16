// A tab carried across a strip of twelve tabs over a 400-block page: what each frame of the drag
// costs, with Slide's liquid landing mark (its edges are left and right, layout properties) against
// Line's bar (a transform), on the same strip in the same run. Ruling LL-11: a frame within the
// owner's 20 ms, and no more dropped frames than the bar.
// Caveat: the drag is synthetic, one dragover per frame dispatched from inside the page, so the
// browser's own drag image and its compositing are not in the numbers; the cost is the main
// thread's share of a frame, read as in paneResize.perf.spec.mjs.

import { expect, test } from "@playwright/test";

import { shown } from "../../browser/core/app.mjs";
import { PERF_USE, bootApp, summarize, writeReport } from "./perfHarness.mjs";
import { startDrag, endDrag, strip, stripTabIds } from "../support/tabDrag.mjs";

test.use({ ...PERF_USE, actionTimeout: 30_000 });

const SPEC = "tabDrag";
const FRAME_BUDGET_MS = 20;
const FRAMES = 240;
// Caveat: true at 60 Hz, the rate this harness runs at.
const DROPPED_FRAME_MS = 25;
// Caveat: the same allowance as paneResize.perf.spec.mjs, a guess from a shared host's noise.
const NOISE_DROPS = 2;

// In page: one dragover per frame, sweeping the strip there and back, recording every frame's
// interval and main-thread cost.
function sweepStrip({ frames }) {
  const list = document.querySelector("[data-osio-pane] [data-drop-list]");
  const box = list.getBoundingClientRect();
  const from = box.left + 40;
  const span = Math.min(box.width, list.scrollWidth) - 80;
  const y = box.top + box.height / 2;
  const deltas = [];
  const costs = [];
  const channel = new MessageChannel();
  let frameStart = 0;
  channel.port1.onmessage = () => costs.push(performance.now() - frameStart);
  return new Promise((resolve) => {
    let last = performance.now();
    let frame = 0;
    const tick = (now) => {
      deltas.push(now - last);
      last = now;
      frameStart = performance.now();
      channel.port2.postMessage(0);
      if (frame === frames) {
        requestAnimationFrame(() => resolve({ deltas: deltas.slice(1), costs: costs.slice(1) }));
        return;
      }
      const x = from + span * (0.5 - 0.5 * Math.cos((frame / frames) * Math.PI * 4));
      document.elementFromPoint(x, y)?.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: window.__drag.data, clientX: x, clientY: y }));
      frame += 1;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

async function measure(page, caseName, tabId) {
  await startDrag(page, tabId);
  const frames = await page.evaluate(sweepStrip, { frames: FRAMES });
  await endDrag(page);
  const data = { budgetMs: FRAME_BUDGET_MS, frames: frames.deltas.length, dropped: frames.deltas.filter((ms) => ms > DROPPED_FRAME_MS).length, cost: summarize(frames.costs), interval: summarize(frames.deltas) };
  writeReport(SPEC, caseName, data);
  console.log(`${SPEC} / ${caseName}: ${JSON.stringify(data)}`);
  expect(data.frames).toBeGreaterThanOrEqual(FRAMES - 1);
  return data;
}

test("a tab carried across twelve tabs: Slide's liquid mark against Line's bar", async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => localStorage.setItem("osionos:default-look", "liquid-glass"));
  await bootApp(page);
  await expect(page.locator("html")).toHaveAttribute("data-material", "liquid-glass");
  while ((await stripTabIds(page)).length < 12) {
    const before = (await stripTabIds(page)).length;
    await page.getByRole("button", { name: /New page/i }).first().click();
    await expect.poll(async () => (await stripTabIds(page)).length).toBe(before + 1);
  }
  // Last, so no new page takes its tab: the pane under the strip shows the long page.
  await page.evaluate(() => globalThis.__perfOpenBlockPage(400, "with enough words on the line that it wraps when the pane is narrow"));
  await expect(strip(page).locator("[data-tab-id][data-active]")).toContainText("Blocks 400", { timeout: 30_000 });
  await expect(shown(page, "[data-osio-pane] .osionos-page")).toHaveCount(1, { timeout: 30_000 });
  expect((await stripTabIds(page)).length).toBeGreaterThanOrEqual(12);
  const [carried] = await stripTabIds(page);

  await page.evaluate(() => document.documentElement.setAttribute("data-drag-motion", "line"));
  const line = await measure(page, "line", carried);
  await page.evaluate(() => document.documentElement.removeAttribute("data-drag-motion"));
  const slide = await measure(page, "slide", carried);

  expect(slide.interval.p95, `${SPEC} / slide: p95 frame interval`).toBeLessThanOrEqual(FRAME_BUDGET_MS);
  expect(slide.cost.p95, `${SPEC} / slide: p95 main-thread cost of a frame`).toBeLessThanOrEqual(FRAME_BUDGET_MS);
  expect(slide.dropped, `${SPEC} / slide: dropped frames, against ${line.dropped} for the bar`).toBeLessThanOrEqual(line.dropped + NOISE_DROPS);
});
