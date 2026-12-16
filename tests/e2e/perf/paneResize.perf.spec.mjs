// Resizing four panes with a real pointer: what one frame of the drag costs the main thread, and
// how many frames carry a new size. The budget is the owner's: a frame of the drag is drawn in
// about 20 ms. The crossing of a 2×2 moves three dividers at once; it must cost no more than the
// divider between the two columns, which already makes all four panes lay out again.
// Caveat: the cost is the main thread's share of a frame (the animation-frame callbacks, style,
// layout and paint, read as the time from the frame's start to the first task after it); raster
// and the GPU are not in it. Only frames that carried a new size are judged, so a drag the governor
// paces down shows as fewer such frames (the floor on their count), not as cheaper ones.

import { expect, test } from "@playwright/test";

import { explorerRow, shown } from "../../browser/core/app.mjs";
import { PERF_USE, bootApp, summarize, writeReport } from "./perfHarness.mjs";

test.use({ ...PERF_USE, actionTimeout: 30_000 });

const SPEC = "paneResize";
const FRAME_BUDGET_MS = 20;
const LONG_LINE = "with enough words on the line that a pane made narrower wraps it onto a second one";
const MOVES = 160;
// A frame that came later than this was dropped.
// Caveat: true at 60 Hz, the rate this harness runs at; on a 120 Hz screen a frame is already
// dropped at 12 ms and this would not count it.
const DROPPED_FRAME_MS = 25;
// How many dropped frames one sweep may show for no reason of its own.
// Caveat: a guess from five runs on a shared host, where the same divider on the same code
// dropped 0, 13, 1, 0 and 0 frames of about 340; a drag that really drops frames shows first as
// a p95 cost over the budget, which is the gate that holds.
const NOISE_DROPS = 2;

const panes = (page) => page.locator("[data-osio-pane]");
const splitOf = (page, index, title) => panes(page).nth(index).locator(`button[title="${title}"]`);

/** Two columns of two panes, every pane showing the same 400-block page. */
async function fourTextPanes(page) {
  await bootApp(page);
  await page.evaluate((line) => globalThis.__perfOpenBlockPage(400, line), LONG_LINE);
  await splitOf(page, 0, "Split right").click();
  await expect(panes(page)).toHaveCount(2);
  await splitOf(page, 1, "Split down").click();
  await expect(panes(page)).toHaveCount(3);
  await splitOf(page, 0, "Split down").click();
  await expect(panes(page)).toHaveCount(4);
  await expect(page.locator('[data-osio-pane] [aria-busy="true"]')).toHaveCount(0, { timeout: 30_000 });
  await expect(shown(page, "[data-osio-pane] .osionos-page")).toHaveCount(4, { timeout: 30_000 });
}

/** The Home dashboard over a long page, beside a database over a long file in the code editor.
 *  Caveat: this build serves no graph engine and offers no whiteboard, so the two canvas engines
 *  are not in this case; they are measured in the desktop build. */
async function fourHeavyPanes(page) {
  await bootApp(page);
  await splitOf(page, 0, "Split right").click();
  await expect(panes(page)).toHaveCount(2);
  await explorerRow(page, "Tasks database").click();
  await expect(panes(page).nth(1).locator('[role="gridcell"]').first()).toBeVisible({ timeout: 30_000 });
  await splitOf(page, 1, "Split down").click();
  await expect(panes(page)).toHaveCount(3);
  await page.evaluate(() => globalThis.__perfOpenCodePage("long.ts", Array.from({ length: 2_000 }, (_, line) => `export const value${line} = ${line}; // a line long enough to matter when the editor lays out`).join("\n")));
  await panes(page).first().locator("[data-tab-id]").first().click();
  await splitOf(page, 0, "Split down").click();
  await expect(panes(page)).toHaveCount(4);
  await page.evaluate((line) => globalThis.__perfOpenBlockPage(400, line), LONG_LINE);
  await expect(page.locator('[data-osio-pane] [aria-busy="true"]')).toHaveCount(0, { timeout: 30_000 });
  // The dashboard, the table and the editor finish loading on their own clocks: no one selector
  // says all four are at rest.
  await page.waitForTimeout(3_000);
  const titles = await panes(page).evaluateAll((list) => list.map((pane) => pane.querySelector("[data-tab-id][data-active]")?.textContent?.trim() ?? ""));
  console.log(`${SPEC}: heavy panes show ${JSON.stringify(titles)}`);
}

// In page: records every frame's interval and main-thread cost, and how many pane cells took a
// new size in it (a style change on an element that has a divider for a sibling).
function startRecording() {
  const record = { deltas: [], costs: [], cells: [], written: new Set(), on: true };
  const channel = new MessageChannel();
  let frameStart = 0;
  channel.port1.onmessage = () => {
    record.costs.push(performance.now() - frameStart);
    record.cells.push(record.written.size);
    record.written.clear();
  };
  let last = performance.now();
  const tick = (now) => {
    if (!record.on) return;
    record.deltas.push(now - last);
    last = now;
    frameStart = performance.now();
    channel.port2.postMessage(0);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  const isCell = (node) => node.parentElement?.querySelector(":scope > [data-pane-splitter]") != null;
  const observer = new MutationObserver((records) => {
    for (const entry of records) if (isCell(entry.target)) record.written.add(entry.target);
  });
  observer.observe(document.querySelector("[data-osio-pane-grid]"), { attributes: true, attributeFilter: ["style"], subtree: true });
  record.stop = () => { record.on = false; observer.disconnect(); };
  globalThis.__resizeRecord = record;
}

function stopRecording() {
  const record = globalThis.__resizeRecord;
  record.stop();
  const frames = Math.min(record.costs.length, record.deltas.length, record.cells.length);
  return { deltas: record.deltas.slice(1, frames), costs: record.costs.slice(1, frames), cells: record.cells.slice(1, frames) };
}

/** Holds the pointer at `from`, sweeps it there and back along (dx, dy), one move per frame. */
async function sweep(page, from, dx, dy) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.evaluate(startRecording);
  for (let index = 1; index <= MOVES; index += 1) {
    const phase = Math.sin((index / MOVES) * Math.PI * 2);
    await page.mouse.move(from.x + dx * phase, from.y + dy * phase);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  }
  const frames = await page.evaluate(stopRecording);
  await page.mouse.up();
  return frames;
}

async function centreOf(locator) {
  const box = await locator.boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** The middle of the 2×2: where the upright divider meets the flat ones. */
async function crossingOf(page) {
  const [bar, seam] = await Promise.all([centreOf(page.locator('[data-pane-splitter="row"]').first()), centreOf(page.locator('[data-pane-splitter="column"]').first())]);
  return { x: bar.x, y: seam.y };
}

/** `cellsPerWrite` is how many cells one frame of this drag writes: two for each divider moved. */
function report(caseName, frames, cellsPerWrite) {
  const writeCosts = frames.costs.filter((_, index) => frames.cells[index] > 0);
  const cost = summarize(writeCosts);
  const interval = summarize(frames.deltas);
  const dropped = frames.deltas.filter((ms) => ms > DROPPED_FRAME_MS).length;
  const torn = frames.cells.filter((count) => count > 0 && count !== cellsPerWrite).length;
  const data = { budgetMs: FRAME_BUDGET_MS, frames: frames.deltas.length, writeFrames: writeCosts.length, dropped, torn, cost, interval };
  writeReport(SPEC, caseName, data);
  console.log(`${SPEC} / ${caseName}: ${JSON.stringify(data)}`);
  expect(data.writeFrames, `${SPEC} / ${caseName}: frames that carried a new size`).toBeGreaterThan(MOVES / 4);
  expect(torn, `${SPEC} / ${caseName}: frames where only some of the dividers moved`).toBe(0);
  return data;
}

const columnsSweep = async (page) => {
  const bar = await centreOf(page.locator('[data-pane-splitter="row"]').first());
  return sweep(page, { x: bar.x, y: bar.y - 120 }, 160, 0);
};

test("the divider between two stacked panes", async ({ page }) => {
  test.setTimeout(240_000);
  await fourTextPanes(page);
  const data = report("stacked", await sweep(page, await centreOf(page.locator('[data-pane-splitter="column"]').first()), 0, 120), 2);
  expect(data.cost.p95, `${SPEC} / stacked: p95 cost of a frame that carried a new size`).toBeLessThanOrEqual(FRAME_BUDGET_MS);
});

test("the crossing of four panes of text costs no more than the divider between their columns", async ({ page }) => {
  test.setTimeout(240_000);
  await fourTextPanes(page);
  const columns = report("columns", await columnsSweep(page), 2);
  const crossing = report("crossing", await sweep(page, await crossingOf(page), 160, 110), 6);
  expect(columns.cost.p95, `${SPEC} / columns: p95 cost of a frame that carried a new size`).toBeLessThanOrEqual(FRAME_BUDGET_MS);
  expect(crossing.cost.p95, `${SPEC} / crossing: p95 cost of a frame that carried a new size`).toBeLessThanOrEqual(FRAME_BUDGET_MS);
  expect(crossing.dropped, `${SPEC} / crossing: dropped frames, against ${columns.dropped} for the columns`).toBeLessThanOrEqual(columns.dropped + NOISE_DROPS);
});

test("the crossing of the Home dashboard, a long page, a database and a long file in the code editor", async ({ page }) => {
  test.setTimeout(300_000);
  await fourHeavyPanes(page);
  const columns = report("heavy.columns", await columnsSweep(page), 2);
  const crossing = report("heavy.crossing", await sweep(page, await crossingOf(page), 160, 110), 6);
  const budget = Math.max(FRAME_BUDGET_MS, columns.cost.p95 * 1.25);
  expect(crossing.cost.p95, `${SPEC} / heavy.crossing: p95 against ${budget.toFixed(1)} ms (the columns divider on the same panes: ${columns.cost.p95.toFixed(1)} ms)`).toBeLessThanOrEqual(budget);
});
