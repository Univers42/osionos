// Frame time while the 3D bot stage animates on the empty workspace (H7, HC56): the p95 interval
// between animation frames over three seconds, against the same page with the stage replaced by
// the 2D portraits (reduced motion) as the floor.
//
// Caveat: headless Chromium renders WebGL in software (SwiftShader), so these are an upper bound
// on a GPU run, and the rAF interval is pinned to the headless 60 Hz tick: a frame that fits in
// 16.7 ms reads as 16.7 ms, so the number shows dropped frames, not spare headroom.

import { expect, test } from "@playwright/test";

import { closeAllTabs } from "../../browser/core/app.mjs";
import { PERF_USE, assertBudget, bootApp, summarize, writeReport } from "./perfHarness.mjs";

test.use(PERF_USE);

const SPEC = "botStage";
const SAMPLE_MS = 3000;
const BUDGET = { target: 33.4, budget: 50 };

async function openEmptyWorkspace(page) {
  await bootApp(page);
  // bootApp returns at domcontentloaded; Home opens after, and would reopen over an early close.
  await page.locator("[data-tab-id]").first().waitFor();
  await closeAllTabs(page);
  await expect(page.getByTestId("empty-workspace")).toBeVisible();
}

function frameIntervals(page) {
  return page.evaluate(
    (duration) =>
      new Promise((resolve) => {
        const intervals = [];
        let last = performance.now();
        const start = last;
        const tick = (now) => {
          intervals.push(now - last);
          last = now;
          if (now - start < duration) requestAnimationFrame(tick);
          else resolve(intervals.slice(1));
        };
        requestAnimationFrame(tick);
      }),
    SAMPLE_MS,
  );
}

test("frame time while the robot animates", async ({ page }) => {
  test.setTimeout(180_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openEmptyWorkspace(page);
  await expect(page.getByTestId("bot-stage-3d")).toHaveCount(0);
  const floor = summarize(await frameIntervals(page));

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(page.getByTestId("bot-stage-3d").locator("canvas")).toHaveAttribute("data-running", "true", { timeout: 20_000 });
  await frameIntervals(page);
  const stats = summarize(await frameIntervals(page));
  writeReport(SPEC, "floor", { stats: floor });
  assertBudget(SPEC, "animating", stats, BUDGET, { floor });
});
