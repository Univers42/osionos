// Glass kit 4, K4-1b, G4-18 (devil 2026-12-14): the header with the launcher open in the glass.
// Thresholds, fixed before the first run:
//   open          glass p95 no more than 20 ms over the CSS p95 (pill click to the painted frame)
//   open, at rest compositing layers <= 24, live WebGL2 contexts <= 2, 0 GL draws over 1 s
//                 ("at rest" starts 5 s after the open: the jolt after an open lasts ~4.4 s, P8)
//   after close   0 GL draws over 1 s, 3 s after a pointer close
//
// Caveat: layers are counted from CDP LayerTree's last snapshot, which Chromium sends on change;
// a layer made and dropped between two snapshots is not seen. Headless GL is software, so the
// open times are an upper bound on a GPU machine's.

import { expect, test } from "@playwright/test";

import { PERF_USE, bootApp, measureToPaint, percentile, writeReport } from "./perfHarness.mjs";

test.use(PERF_USE);

const SPEC = "glassLauncher";
const RUNS = 5;
const OPENS = 8;
const LOOKS = ["css", "glass"];
const OPEN_HEADROOM_MS = 20;
const MAX_LAYERS = 24;
const MAX_CONTEXTS = 2;

const COUNT_WORK = () => {
  const work = { draws: 0, contexts: [] };
  globalThis.__work = work;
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
    for (const look of LOOKS) {
      await wear(page, look);
      const figures = {};
      const opens = [];
      // One untimed open first: the glass chunk and the engine's first upload are not an open.
      await pill(page).click();
      await closeByPointer(page);
      await page.waitForTimeout(300);
      for (let open = 0; open < OPENS; open += 1) {
        opens.push((await measureToPaint(page, () => pill(page).click(), { runs: 1, warmups: 0, startEvent: "click", until: { selector: '.osio-launcher-panel[role="dialog"]' } })).median);
        await closeByPointer(page);
        await page.waitForTimeout(300);
      }
      figures.openP95 = percentile(opens, 95);

      await pill(page).click();
      await expect(dialog(page)).toBeVisible();
      if (look === "glass") await expect(dialog(page)).toHaveAttribute("data-glass-popup", "");
      await page.mouse.move(700, 640);
      await page.waitForTimeout(5000);
      let mark = await work(page);
      await page.waitForTimeout(1000);
      figures.openRestDraws = (await work(page)).draws - mark.draws;
      figures.layers = layers;
      figures.contexts = (await work(page)).contexts;

      await closeByPointer(page);
      await page.waitForTimeout(3000);
      mark = await work(page);
      await page.waitForTimeout(1000);
      figures.closedRestDraws = (await work(page)).draws - mark.draws;
      runs[look].push(figures);
    }
  }

  const medians = Object.fromEntries(LOOKS.map((look) => [look, Object.fromEntries(Object.keys(runs[look][0]).map((key) => [key, median(runs[look].map((figures) => figures[key]))]))]));
  const worst = Object.fromEntries(LOOKS.map((look) => [look, Object.fromEntries(Object.keys(runs[look][0]).map((key) => [key, Math.max(...runs[look].map((figures) => figures[key]))]))]));
  writeReport(SPEC, "headerOpen", { runs: RUNS, medians, worst, every: runs });
  const { css, glass } = medians;
  console.log(`\n=== ${SPEC} / headerOpen, medians of ${RUNS} runs (css | glass): open p95 ${css.openP95.toFixed(1)} | ${glass.openP95.toFixed(1)} ms; layers ${css.layers} | ${glass.layers} (worst ${worst.glass.layers}); contexts ${glass.contexts}; open rest draws ${glass.openRestDraws} (worst ${worst.glass.openRestDraws}); closed rest draws ${glass.closedRestDraws} (worst ${worst.glass.closedRestDraws})`);
  expect(glass.openP95, `open: glass p95 against css p95 + ${OPEN_HEADROOM_MS}`).toBeLessThanOrEqual(css.openP95 + OPEN_HEADROOM_MS);
  expect(worst.glass.layers, "compositing layers with the launcher open").toBeLessThanOrEqual(MAX_LAYERS);
  expect(worst.glass.contexts, "live WebGL2 contexts").toBeLessThanOrEqual(MAX_CONTEXTS);
  expect(worst.glass.openRestDraws, "GL draws with the launcher open, at rest").toBe(0);
  expect(worst.glass.closedRestDraws, "GL draws 3 s after a close").toBe(0);
});
