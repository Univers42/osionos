// Glass kit 4, K4-1b, G4-18 as re-ruled (G4-18a-g, devil 2026-12-15): the header with the
// launcher open in the glass. Thresholds, fixed before the run:
//   open          G4-18i-1 (devil 2026-12-15): a tripwire on software GL, the cold first open
//                 included: median of the runs' p95 <= 126 ms, every run's p95 <= 180 ms. The gate is
//                 the owner's Mac, css + 20 ms (G4-29), in the same release pass. Each run logs how the
//                 open's frames split between the pill, the panel and the page snapshot (G4-18i-4)
//   layers        glass - css <= 6, page with the launcher open (G4-18a)
//   contexts      <= 2 live WebGL2
//   rest          0 GL draws over 1 s from 5 s and over 1 s from 10 s after the open; the jolt's
//                 draws in 0-5 s logged and capped at JOLT_CAP (G4-18d)
//   reduced       data-motion=reduce: 0 GL draws over 1 s from 2 s after the open (G4-18e)
//   after close   0 GL draws over 1 s, 3 s after a pointer close
//   typing        G4-18h-3: a 10-key burst's draws capped at measured + 20 %; 0 draws 5 s after the
//                 last key; key-to-echo p95, median of the runs <= css + 5 ms and every run <= 50 ms here
//                 (G4-18i-2), 50 ms on the owner's Mac
//
// Caveat: software GL is not a GPU; these open times are an upper bound on the owner's Mac.
// Layers are counted from CDP LayerTree's last snapshot, sent on change, so a layer made and
// dropped between two snapshots is not seen.

import { cpus, loadavg } from "node:os";

import { expect, test } from "@playwright/test";

import { PERF_USE, bootApp, measureToPaint, percentile, writeReport } from "./perfHarness.mjs";

test.use(PERF_USE);

const SPEC = "glassLauncher";
const RUNS = 5;
const OPENS = 8;
const LOOKS = ["css", "glass"];
const MAX_OPEN_MEDIAN_MS = 126;
const MAX_OPEN_RUN_MS = 180;
const MAX_ECHO_EXTRA_MS = 5;
const MAX_ECHO_RUN_MS = 50;
const MAX_EXTRA_LAYERS = 6;
// G4-18h (devil 2026-12-15): the launcher swells out like the library's Select ("stretch"); its jolt
// cap is the worst of 5 runs + 20 %. Provisional 83 = 69 (3 runs) + 20 %, until the 5-run number.
const JOLT_CAP = 83;
// G4-18h-3: a 10-key burst replays the motion (keys: 'play'); worst of 3 calibration runs 14, + 20 %.
const TYPE_CAP = 17;
const TYPED = "projectroa";
// G4-18h-1: a run that starts with the load above half the cores does not count; it waits for quiet.
const QUIET_LOAD = cpus().length / 2;
const MAX_CONTEXTS = 1;

const COUNT_WORK = () => {
  const work = { draws: 0, contexts: [], split: null };
  globalThis.__work = work;
  // G4-18i-4: the GL canvas is never in the page; a copy from it bills the software GL pass that drew it.
  const copy = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function timedCopy(source, ...args) {
    if (!work.split || !(source instanceof HTMLCanvasElement) || source.isConnected) return copy.call(this, source, ...args);
    const at = performance.now();
    const result = copy.call(this, source, ...args);
    const into = this.canvas;
    const part = into.closest?.('[data-testid="launcher-trigger"]') ? "pill" : into.closest?.(".osio-launcher-panel") ? "panel" : into.isConnected ? "other" : "snapshot";
    work.split[part] += performance.now() - at;
    return result;
  };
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
};
const work = (page) => page.evaluate(() => ({ draws: globalThis.__work.draws, contexts: globalThis.__work.contexts.filter((context) => !context.isContextLost()).length }));
const median = (values) => percentile(values, 50);
const pill = (page) => page.getByTestId("launcher-trigger");
const dialog = (page) => page.locator('.osio-launcher-panel[role="dialog"]');

async function wear(page, look) {
  await page.evaluate((glass) => {
    document.documentElement.dataset.glassControls = glass ? "refracting" : "plain";
  }, look === "glass");
  await page.waitForTimeout(600);
}

async function closeByPointer(page) {
  await page.mouse.click(700, 640);
  await expect(dialog(page)).toHaveCount(0, { timeout: 2000 });
}

test("the header with the launcher open in the glass: open time, layers, contexts, rest", async ({ page }) => {
  test.setTimeout(600_000);
  await page.addInitScript(COUNT_WORK);
  await bootApp(page);
  await page.evaluate(() => { document.documentElement.dataset.material = "liquid-glass"; });
  await expect(pill(page)).toBeVisible();
  const cdp = await page.context().newCDPSession(page);
  let layers = 0;
  cdp.on("LayerTree.layerTreeDidChange", ({ layers: tree }) => { layers = tree?.length ?? layers; });
  await cdp.send("LayerTree.enable");
  const runs = { css: [], glass: [] };

  for (let run = 0; run < RUNS; run += 1) {
    for (let waited = 0; loadavg()[0] > QUIET_LOAD && waited < 120; waited += 5) await page.waitForTimeout(5000);
    console.log(`run ${run}: load ${loadavg()[0].toFixed(1)} of ${cpus().length} cores`);
    for (const look of LOOKS) {
      await wear(page, look);
      const figures = {};
      const opens = [];
      const splits = [];
      for (let open = 0; open < OPENS; open += 1) {
        await pill(page).click();
        await page.evaluate(() => { globalThis.__work.split = { pill: 0, panel: 0, snapshot: 0, other: 0 }; });
        opens.push((await measureToPaint(page, () => page.keyboard.type("p"), { runs: 1, warmups: 0, startEvent: "keydown", until: { selector: '.osio-launcher-panel[role="dialog"]:not([data-collapsed])' } })).median);
        splits.push(await page.evaluate(() => { const split = globalThis.__work.split; globalThis.__work.split = null; return split; }));
        await closeByPointer(page);
        await page.waitForTimeout(300);
      }
      figures.openP95 = percentile(opens, 95);
      for (const part of ["pill", "panel", "snapshot", "other"]) figures[`${part}Ms`] = median(splits.map((split) => split[part]));
      if (look === "glass") console.log(`run ${run} open frames, median ms: pill ${figures.pillMs.toFixed(1)}, panel ${figures.panelMs.toFixed(1)}, snapshot ${figures.snapshotMs.toFixed(1)}, other ${figures.otherMs.toFixed(1)}; open p95 ${figures.openP95.toFixed(1)}`);

      await pill(page).click();
      await page.keyboard.type("p");
      await expect(dialog(page)).toBeVisible();
      if (look === "glass") await expect(dialog(page)).toHaveAttribute("data-glass-popup", "");
      await page.mouse.move(700, 640);
      const opened = await work(page);
      await page.waitForTimeout(5000);
      let mark = await work(page);
      figures.joltDraws = mark.draws - opened.draws;
      await page.waitForTimeout(1000);
      figures.openRestDraws = (await work(page)).draws - mark.draws;
      await page.waitForTimeout(3000);
      mark = await work(page);
      await page.waitForTimeout(1000);
      figures.openRest10Draws = (await work(page)).draws - mark.draws;

      // Key to echo: from a keydown to the frame after its input event.
      await page.evaluate(() => {
        const input = document.querySelector('.osio-launcher-panel input[name="search-pages-or-run"]');
        globalThis.__echo = [];
        input.addEventListener("keydown", () => {
          const at = performance.now();
          input.addEventListener("input", () => requestAnimationFrame(() => globalThis.__echo.push(performance.now() - at)), { once: true });
        });
      });
      const typedFrom = await work(page);
      await page.keyboard.type(TYPED, { delay: 60 });
      await page.waitForTimeout(5000);
      mark = await work(page);
      figures.typeDraws = mark.draws - typedFrom.draws;
      await page.waitForTimeout(1000);
      figures.typeRestDraws = (await work(page)).draws - mark.draws;
      figures.echoP95 = percentile(await page.evaluate(() => globalThis.__echo), 95);
      figures.layers = layers;
      figures.contexts = (await work(page)).contexts;

      await closeByPointer(page);
      await page.waitForTimeout(3000);
      mark = await work(page);
      await page.waitForTimeout(1000);
      figures.closedRestDraws = (await work(page)).draws - mark.draws;

      await page.evaluate(() => { document.documentElement.dataset.motion = "reduce"; });
      await pill(page).click();
      await page.keyboard.type("p");
      await expect(dialog(page)).toBeVisible();
      await page.mouse.move(700, 640);
      await page.waitForTimeout(2000);
      mark = await work(page);
      await page.waitForTimeout(1000);
      figures.reducedRestDraws = (await work(page)).draws - mark.draws;
      await closeByPointer(page);
      await page.evaluate(() => { delete document.documentElement.dataset.motion; });
      runs[look].push(figures);
    }
  }

  const medians = Object.fromEntries(LOOKS.map((look) => [look, Object.fromEntries(Object.keys(runs[look][0]).map((key) => [key, median(runs[look].map((figures) => figures[key]))]))]));
  const worst = Object.fromEntries(LOOKS.map((look) => [look, Object.fromEntries(Object.keys(runs[look][0]).map((key) => [key, Math.max(...runs[look].map((figures) => figures[key]))]))]));
  writeReport(SPEC, "headerOpen", { runs: RUNS, medians, worst, every: runs });
  const { css, glass } = medians;
  console.log(`\n=== ${SPEC} / headerOpen, medians of ${RUNS} runs (css | glass): open p95 ${css.openP95.toFixed(1)} | ${glass.openP95.toFixed(1)} ms (worst ${worst.glass.openP95.toFixed(1)}); layers ${css.layers} | ${glass.layers} (worst extra ${Math.max(...runs.glass.map((g, i) => g.layers - runs.css[i].layers))}); contexts ${glass.contexts}; jolt draws ${glass.joltDraws} (worst ${worst.glass.joltDraws}); rest draws at 5 s ${worst.glass.openRestDraws}, at 10 s ${worst.glass.openRest10Draws}; reduced ${worst.glass.reducedRestDraws}; closed ${worst.glass.closedRestDraws}; ${TYPED.length}-key burst draws ${glass.typeDraws} (worst ${worst.glass.typeDraws}), rest after it ${worst.glass.typeRestDraws}, key echo p95 ${glass.echoP95.toFixed(1)} | css ${css.echoP95.toFixed(1)} ms`);
  expect(glass.openP95, "median of the runs' open p95 on software GL (tripwire)").toBeLessThanOrEqual(MAX_OPEN_MEDIAN_MS);
  expect(worst.glass.openP95, "every run's open p95 on software GL (tripwire)").toBeLessThanOrEqual(MAX_OPEN_RUN_MS);
  // G4-18i-2 compares the looks' medians: one run's p95 of 10 keys is its slowest key, and the CSS
  // look alone ranged 9-15 ms run to run. A key stuck behind a glass frame (140 ms before P11) is
  // caught per run by the Mac's own 50 ms gate (G4-29).
  expect(glass.echoP95 - css.echoP95, "key echo the glass adds, median of the runs").toBeLessThanOrEqual(MAX_ECHO_EXTRA_MS);
  expect(worst.glass.echoP95, "every run's key echo p95").toBeLessThanOrEqual(MAX_ECHO_RUN_MS);
  for (const [index, figures] of runs.glass.entries()) expect(figures.layers - runs.css[index].layers, `run ${index}: layers the glass adds`).toBeLessThanOrEqual(MAX_EXTRA_LAYERS);
  expect(worst.glass.contexts, "live WebGL2 contexts").toBeLessThanOrEqual(MAX_CONTEXTS);
  expect(worst.glass.joltDraws, "GL draws in the jolt after an open").toBeLessThanOrEqual(JOLT_CAP);
  expect(worst.glass.openRestDraws, "GL draws at rest, from 5 s").toBe(0);
  expect(worst.glass.openRest10Draws, "GL draws at rest, from 10 s").toBe(0);
  expect(worst.glass.reducedRestDraws, "GL draws with reduced motion, from 2 s").toBe(0);
  expect(worst.glass.closedRestDraws, "GL draws 3 s after a close").toBe(0);
  expect(worst.glass.typeDraws, "GL draws in a typing burst and its settle").toBeLessThanOrEqual(TYPE_CAP);
  expect(worst.glass.typeRestDraws, "GL draws 5 s after the last key").toBe(0);
});
