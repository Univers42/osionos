// Glass kit 5 (devil 2026-12-16), K5-10 and the clock of P16: how long the launcher's morph takes
// on the wall, on software GL. Thresholds, fixed before the run:
//   open    key to the results fully in (--glass-out 1.000): median of the runs <= 700 ms. With
//           upstream's 1/30 s step cap the same page read 2282 ms (dev build, 6 opens, 2026-12-16):
//           the springs ran in slow motion on frames of 55-80 ms.
//   close   data-ending-style to the panel leaving: every one of 10 closes < 583 ms, one frame
//           under the 600 ms at which the panel is taken away whatever the glass has done
//           (packages/osionos-ui/src/atoms/glassPopupSlot.ts). At the ceiling, the timer ended
//           the close and the glass was cut.
//
// Caveat: software GL is not a GPU; these times are an upper bound on the owner's machines, where
// a frame is under 33 ms and the clock change does nothing. A machine busier than half its cores
// is waited out before each run, and a run that still starts busy is counted all the same.

import { cpus, loadavg } from "node:os";

import { expect, test } from "@playwright/test";

import { PERF_USE, bootApp, percentile, writeReport } from "./perfHarness.mjs";

test.use(PERF_USE);

const SPEC = "launcherMorph";
const OPENS = 10;
const MAX_OPEN_MEDIAN_MS = 700;
const SETTLE_CEILING_MS = 600;
const FRAME_MS = 17;
const QUIET_LOAD = cpus().length / 2;
const pill = (page) => page.getByTestId("launcher-trigger");
const dialog = (page) => page.locator('.osio-launcher-panel[role="dialog"]');

/** In the page: ms until the results are fully in ("open"), or from the first closing frame to the panel leaving ("close"); -1 after 20 s. */
const UNTIL = (which) => new Promise((resolve) => {
  const started = performance.now();
  let ending = 0;
  const tick = () => {
    const now = performance.now();
    const panel = document.querySelector(".osio-launcher-panel");
    if (which === "open" && panel?.style.getPropertyValue("--glass-out") === "1.000") return resolve(now - started);
    if (which === "close") {
      if (!ending && panel?.hasAttribute("data-ending-style")) ending = now;
      if (ending && !panel) return resolve(now - ending);
    }
    if (now - started > 20_000) return resolve(-1);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});

test("the launcher's morph keeps time on software GL: results in, and a close that ends on the glass", async ({ page }) => {
  test.setTimeout(300_000);
  await bootApp(page);
  await page.evaluate(() => {
    document.documentElement.dataset.material = "liquid-glass";
    document.documentElement.dataset.glassControls = "refracting";
  });
  await expect(pill(page)).toBeVisible();
  await page.waitForTimeout(1500);
  const opens = [];
  const closes = [];
  // The first open of a page fetches the popup chunk and starts the engine: warmed, not counted.
  for (let run = -1; run < OPENS; run += 1) {
    for (let waited = 0; loadavg()[0] > QUIET_LOAD && waited < 60; waited += 5) await page.waitForTimeout(5000);
    await pill(page).click();
    await page.waitForTimeout(400);
    const opening = page.evaluate(UNTIL, "open");
    await page.keyboard.type("p");
    const opened = await opening;
    await expect(dialog(page)).toHaveAttribute("data-glass-popup", "");
    await page.waitForTimeout(1200);
    const closing = page.evaluate(UNTIL, "close");
    await page.mouse.click(700, 700);
    const closed = await closing;
    await expect(dialog(page)).toHaveCount(0, { timeout: 5000 });
    if (run >= 0) {
      opens.push(opened);
      closes.push(closed);
    }
    await page.waitForTimeout(400);
  }
  const figures = { openMedian: percentile(opens, 50), openWorst: Math.max(...opens), closeMedian: percentile(closes, 50), closeWorst: Math.max(...closes) };
  writeReport(SPEC, "times", { opens, closes, ...figures });
  console.log(`\n=== ${SPEC} / times, ${OPENS} opens: results fully in, median ${figures.openMedian.toFixed(0)} ms (worst ${figures.openWorst.toFixed(0)}; all ${opens.map((ms) => ms.toFixed(0)).join(" ")}); close, median ${figures.closeMedian.toFixed(0)} ms (worst ${figures.closeWorst.toFixed(0)}; all ${closes.map((ms) => ms.toFixed(0)).join(" ")})`);
  for (const [run, ms] of [...opens, ...closes].entries()) expect(ms, `run ${run}: seen to its end`).toBeGreaterThan(0);
  expect(figures.openMedian, "key to the results fully in, median").toBeLessThanOrEqual(MAX_OPEN_MEDIAN_MS);
  for (const [run, ms] of closes.entries()) expect(ms, `close ${run}: ended by the glass, under the panel's ceiling`).toBeLessThan(SETTLE_CEILING_MS - FRAME_MS);
});
