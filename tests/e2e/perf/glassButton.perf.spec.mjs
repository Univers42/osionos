// The glass Button against the CSS Button it replaces, at the load the app's busiest screens
// carry: 16 layers mounted, 5 of them on screen (ruling "glass kit 2", 2026-12-14, G2-1, G2-12,
// G2-13). The thresholds below were written before the first measurement:
//
//   click          glass p95 no more than 20 ms over the CSS p95 (each click held 80 ms, so the
//                  press is drawn: the run fails if the draw counter saw nothing under glass)
//   sweep          the script's share of a 2 s pointer sweep no more than 5 points over the CSS share
//   rest           after 2 s at rest: no animation frame the CSS Buttons do not ask for, no GL draw
//   away           the pointer moving 1 s, nowhere near a Button, after 2 s at rest: no GL draw
//   contexts       at most 2 WebGL2 contexts on the page
//   <html> style   no write to <html style> at rest, in the sweep or in a click: each one would
//                  make the engine redraw every layer (engine.ts, the observer on <html>)
//
// Every figure is the median of RUNS runs; within a run the two looks alternate, so a busy
// neighbour slows both alike.
//
// Caveat: headless Chromium renders WebGL2 in software (SwiftShader), the slow case for every
// glass figure; a GPU run is measured apart (the look harness, recorded in the ruling's ADR).
// The script share is Chromium's own ScriptDuration over wall time, so it counts the app's
// script too, in both looks alike. A frame's length is not judged: at 60 Hz it reads 16.7 ms
// whatever the page does.

import { expect, test } from "@playwright/test";

import { PERF_USE, bootApp, measureToPaint, percentile, writeReport } from "./perfHarness.mjs";

test.use({ ...PERF_USE, viewport: { width: 1440, height: 900 } });

const SPEC = "glassButton";
const RUNS = 5;
const CLICKS = 12;
// A hand holds a button about this long; a press let go within one frame draws nothing at all.
const HOLD_MS = 80;
// The glass springs back for about 0.9 s after a press is let go (41 draws, measured). The sweep is
// timed once that is over, so it counts what moving the pointer costs; the press is the click's.
const SETTLE_MS = 1500;
const LOOKS = ["css", "glass"];
const ROW = "[data-perf-buttons]";
const CLICK_HEADROOM_MS = 20;
const SWEEP_SHARE_HEADROOM = 0.05;
const MAX_CONTEXTS = 2;

/** Counts, from page start: animation frames, GL draws, live WebGL2 contexts and writes to <html style>. */
const COUNT_WORK = () => {
  const work = { frames: 0, draws: 0, contexts: [], htmlStyleWrites: 0 };
  globalThis.__work = work;
  const raf = globalThis.requestAnimationFrame.bind(globalThis);
  globalThis.requestAnimationFrame = (callback) =>
    raf((now) => {
      work.frames += 1;
      callback(now);
    });
  for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) {
    const draw = WebGL2RenderingContext.prototype[name];
    WebGL2RenderingContext.prototype[name] = function countedDraw(...args) {
      work.draws += 1;
      return draw.apply(this, args);
    };
  }
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function countedContext(kind, ...rest) {
    const context = getContext.call(this, kind, ...rest);
    if (kind === "webgl2" && context && !work.contexts.includes(context)) work.contexts.push(context);
    return context;
  };
  document.addEventListener("DOMContentLoaded", () => {
    new MutationObserver((records) => { work.htmlStyleWrites += records.length; }).observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
  });
};
const work = (page) => page.evaluate(() => ({ frames: globalThis.__work.frames, draws: globalThis.__work.draws, htmlStyleWrites: globalThis.__work.htmlStyleWrites, contexts: globalThis.__work.contexts.filter((context) => !context.isContextLost()).length }));
const since = (after, before) => ({ frames: after.frames - before.frames, draws: after.draws - before.draws, htmlStyleWrites: after.htmlStyleWrites - before.htmlStyleWrites });
const median = (values) => percentile(values, 50);

/** Wears the look and waits until the on-screen Buttons show it. */
async function wear(page, look) {
  await page.evaluate((glass) => {
    if (glass) document.documentElement.dataset.glassControls = "refracting";
    else delete document.documentElement.dataset.glassControls;
  }, look === "glass");
  if (look === "glass") await expect(page.locator(`${ROW} > [data-osio-button]:nth-child(-n+5)[data-glass-ready]`)).toHaveCount(5);
  else await expect(page.locator(`${ROW} [data-glass-host]`)).toHaveCount(0);
  await page.waitForTimeout(400);
}

async function scriptSeconds(cdp) {
  const { metrics } = await cdp.send("Performance.getMetrics");
  return metrics.find((metric) => metric.name === "ScriptDuration").value;
}

test("16 glass Buttons, 5 on screen: a click, a sweep, rest, the pointer away, and what they cost", async ({ page }) => {
  test.setTimeout(600_000);
  await page.addInitScript(COUNT_WORK);
  await bootApp(page);
  await page.evaluate(() => { document.documentElement.dataset.material = "liquid-glass"; });
  expect(await page.evaluate(() => Boolean(document.createElement("canvas").getContext("webgl2"))), "this run needs WebGL2").toBe(true);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  const unmount = await page.evaluateHandle(() => globalThis.__perfMountButtons(5, 11));
  await expect(page.locator(`${ROW} [data-osio-button]`)).toHaveCount(16);
  // The press lights the glass only under a label darker than its fill (vendor/kit P6), and a held
  // press that is not lit draws nothing. The perf boot is dark, where every tone's label is the
  // lighter one, so the Button clicked is given a light fill and a dark label: then the draw
  // count below proves the counter sees the engine.
  const first = page.locator(`${ROW} > [data-osio-button]`).first();
  await first.evaluate((button) => Object.assign(button.style, { backgroundColor: "rgb(214, 222, 236)", color: "rgb(10, 10, 10)" }));
  const row = await page.locator(ROW).boundingBox();
  const runs = { css: [], glass: [] };

  for (let run = 0; run < RUNS; run += 1) {
    for (const look of LOOKS) {
      await wear(page, look);
      if (look === "glass") expect(await page.locator(`${ROW} [data-glass-host] > canvas`).count(), "every near Button holds a layer").toBe(16);
      const figures = {};

      let mark = await work(page);
      const clicks = [];
      for (let click = 0; click < CLICKS; click += 1) clicks.push((await measureToPaint(page, () => first.click({ delay: HOLD_MS }), { runs: 1, warmups: 0, startEvent: "click" })).median);
      figures.clickP95 = percentile(clicks, 95);
      figures.clickMedian = median(clicks);
      const clicked = since(await work(page), mark);
      figures.clickHtmlStyleWrites = clicked.htmlStyleWrites;
      await page.waitForTimeout(SETTLE_MS);
      figures.clickDraws = since(await work(page), mark).draws;

      mark = await work(page);
      const [scriptBefore, wallBefore] = [await scriptSeconds(cdp), Date.now()];
      while (Date.now() - wallBefore < 2000) {
        const step = Math.floor((Date.now() - wallBefore) / 8);
        await page.mouse.move(row.x + ((step * 7) % row.width), row.y + 14 + ((step * 5) % 28));
      }
      figures.sweepScriptShare = (await scriptSeconds(cdp) - scriptBefore) / ((Date.now() - wallBefore) / 1000);
      const swept = since(await work(page), mark);
      figures.sweepDraws = swept.draws;
      figures.sweepHtmlStyleWrites = swept.htmlStyleWrites;

      await page.mouse.move(300, 200);
      await page.waitForTimeout(2000);
      mark = await work(page);
      await page.waitForTimeout(1000);
      const rest = since(await work(page), mark);
      Object.assign(figures, { restFrames: rest.frames, restDraws: rest.draws, restHtmlStyleWrites: rest.htmlStyleWrites });

      mark = await work(page);
      const awayFrom = Date.now();
      while (Date.now() - awayFrom < 1000) await page.mouse.move(200 + ((Date.now() - awayFrom) % 600), 150 + ((Date.now() - awayFrom) % 200));
      figures.awayDraws = since(await work(page), mark).draws;
      figures.contexts = (await work(page)).contexts;
      runs[look].push(figures);
    }
  }
  await unmount.evaluate((stop) => stop());

  const medians = Object.fromEntries(LOOKS.map((look) => [look, Object.fromEntries(Object.keys(runs[look][0]).map((key) => [key, median(runs[look].map((figures) => figures[key]))]))]));
  const worst = Object.fromEntries(LOOKS.map((look) => [look, Object.fromEntries(Object.keys(runs[look][0]).map((key) => [key, Math.max(...runs[look].map((figures) => figures[key]))]))]));
  writeReport(SPEC, "censusLoad", { runs: RUNS, medians, worst, every: runs });
  const { css, glass } = medians;
  console.log(`\n=== ${SPEC} / censusLoad, medians of ${RUNS} runs (css | glass): click p95 ${css.clickP95.toFixed(1)} | ${glass.clickP95.toFixed(1)} ms; click GL draws ${css.clickDraws} | ${glass.clickDraws}; sweep script share ${(css.sweepScriptShare * 100).toFixed(1)} | ${(glass.sweepScriptShare * 100).toFixed(1)} %; sweep GL draws ${css.sweepDraws} | ${glass.sweepDraws}; rest frames ${css.restFrames} | ${glass.restFrames}, rest draws ${glass.restDraws}; away draws ${glass.awayDraws} (worst ${worst.glass.awayDraws}); contexts ${glass.contexts}; <html style> writes click ${glass.clickHtmlStyleWrites}, sweep ${glass.sweepHtmlStyleWrites}, rest ${glass.restHtmlStyleWrites}`);

  expect(glass.clickP95, `click: glass p95 against css p95 + ${CLICK_HEADROOM_MS}`).toBeLessThanOrEqual(css.clickP95 + CLICK_HEADROOM_MS);
  expect(glass.sweepScriptShare - css.sweepScriptShare, "sweep: script share over the CSS Buttons'").toBeLessThanOrEqual(SWEEP_SHARE_HEADROOM);
  expect(glass.restFrames, "rest: no frame the CSS Buttons do not ask for").toBeLessThanOrEqual(css.restFrames);
  expect(glass.clickDraws, "the draw counter sees the engine: a held press draws").toBeGreaterThan(0);
  expect(worst.css.clickDraws, "and the CSS Buttons draw nothing").toBe(0);
  expect(worst.glass.restDraws, "rest: no GL draw, in any run").toBe(0);
  expect(worst.glass.awayDraws, "pointer away: no GL draw, in any run").toBe(0);
  expect(worst.glass.contexts, "WebGL2 contexts").toBeLessThanOrEqual(MAX_CONTEXTS);
  for (const key of ["clickHtmlStyleWrites", "sweepHtmlStyleWrites", "restHtmlStyleWrites"]) expect(worst.glass[key], `${key}, in any run`).toBe(0);
});
