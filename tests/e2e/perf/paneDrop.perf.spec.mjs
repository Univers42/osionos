// A tab dropped on a pane's edge over a 400-block page: what the drop costs and how the frames after
// it run, and how long the pane dropped onto shows its loading placeholder instead of its page.
// Ruling LM-12: the drop frame no more than 3 ms dearer and the frames after it no more than 2 ms
// dearer at p95 than before the card's copy flew; each number is the median of five drops.
// Caveat: the drag is synthetic, so the browser's drag image and its end-of-drag work are not in
// the numbers; "the drop frame" is the drop event to the second animation frame after it.

import { expect, test } from "@playwright/test";

import { PERF_USE, bootApp, percentile, writeReport } from "./perfHarness.mjs";
import { dragEventAt, endDrag, startDrag, stripTabIds } from "../support/tabDrag.mjs";

test.use({ ...PERF_USE, actionTimeout: 30_000 });

const SPEC = "paneDrop";
const DROPS = 5;
// Twice the slow duration at its default, 260 ms: as long as the card's copy can fly.
const AFTER_MS = 520;

const panes = (page) => page.locator("[data-osio-pane]");

async function zonePoint(page, paneIndex, zone) {
  const body = await panes(page).nth(paneIndex).boundingBox();
  const at = { center: [0.5, 0.55], right: [0.94, 0.55] }[zone];
  return { x: body.x + body.width * at[0], y: body.y + body.height * at[1] };
}

// In page: drops at (x, y) and times the drop to its second frame, every frame interval for
// AFTER_MS, and how long the first pane shows a placeholder.
function dropAndTime({ x, y, afterMs }) {
  return new Promise((resolve) => {
    const started = performance.now();
    document.elementFromPoint(x, y).dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: window.__drag.data, clientX: x, clientY: y }));
    const intervals = [];
    let dropFrame = 0;
    let placeholderUntil = 0;
    let frames = 0;
    let last = performance.now();
    const tick = (now) => {
      frames += 1;
      if (frames === 2) dropFrame = now - started;
      if (frames > 1) intervals.push(now - last);
      last = now;
      if (document.querySelector('[data-osio-pane] > div > [aria-busy="true"]')) placeholderUntil = now - started;
      if (now - started < afterMs || document.querySelector('[data-osio-pane] > div > [aria-busy="true"]')) requestAnimationFrame(tick);
      else resolve({ dropFrame, intervals, placeholderMs: placeholderUntil });
    };
    requestAnimationFrame(tick);
  });
}

const median = (values) => percentile(values, 50);

test("a tab dropped on a pane's edge over a 400-block page", async ({ page }) => {
  test.setTimeout(240_000);
  await bootApp(page);
  await page.getByRole("button", { name: /New page/i }).first().click();
  await expect.poll(async () => (await stripTabIds(page)).length).toBeGreaterThanOrEqual(2);
  await page.evaluate(() => globalThis.__perfOpenBlockPage(400, "with enough words on the line that it wraps when the pane is narrow"));
  await page.waitForTimeout(2_000);
  const runs = [];
  for (let run = 0; run < DROPS; run += 1) {
    const [, carried] = await stripTabIds(page);
    await startDrag(page, carried);
    const edge = await zonePoint(page, 0, "right");
    await dragEventAt(page, "dragover", edge.x, edge.y);
    const timed = await page.evaluate(dropAndTime, { ...edge, afterMs: AFTER_MS });
    await endDrag(page);
    await expect(panes(page)).toHaveCount(2);
    runs.push({ dropFrame: timed.dropFrame, afterP95: percentile(timed.intervals, 95), placeholderMs: timed.placeholderMs });
    // Back into the first pane, so every run drops onto the same layout.
    await page.waitForTimeout(1_000);
    await startDrag(page, carried);
    const centre = await zonePoint(page, 0, "center");
    await dragEventAt(page, "dragover", centre.x, centre.y);
    await dragEventAt(page, "drop", centre.x, centre.y);
    await endDrag(page);
    await expect(panes(page)).toHaveCount(1);
    await page.waitForTimeout(1_000);
  }
  const data = {
    drops: DROPS,
    dropFrameMs: median(runs.map((run) => run.dropFrame)),
    afterP95Ms: median(runs.map((run) => run.afterP95)),
    placeholderMs: median(runs.map((run) => run.placeholderMs)),
    runs,
  };
  writeReport(SPEC, "edge", data);
  console.log(`${SPEC} / edge: ${JSON.stringify(data)}`);
  expect(data.dropFrameMs).toBeGreaterThan(0);
});
