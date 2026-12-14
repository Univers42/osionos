// Liquid Glass against the looks it sits beside, at device pixel ratios 1 and 2 (groot ADR 0103
// LG15, ADR 0107): scrolling a long page on a CPU slowed four times may cost at most a tenth
// more than the solid look, and opening a menu at most a tenth more than the Frosted surface's
// plain blur. The menu case runs at full CPU: slowed four times, Playwright's own stability
// checks around each click took longer than the open itself (two runs timed out at 5 minutes).
// A scroll frame lasts a whole number of display frames (16.7 ms), so its p95 moves in
// steps of 16.7 ms: at 66.7 ms one step is +25 %, and two runs of the same build swapped
// which look got the extra step. The scroll is therefore judged on its mean frame time at
// 1.10x, and its p95 may sit at most one display frame above the solid look's.
//
// Caveat: headless Chromium with software compositing, so every figure is an upper bound on a
// GPU run and only the ratios inside one test mean anything. The scroll is a main-thread scroll
// (scrollTop per frame). Each look is warmed up, then measured twice, alternating, and judged on
// its better run: a run disturbed by a busy neighbour or a collection reads slower, never faster,
// so the better run is the closer one to the look's own cost. The looks are set by attribute on
// the first-visit theme (`data-surface`, `data-material`), not picked in Settings: this times
// the material's CSS, not the theme switch.

import { expect, test } from "@playwright/test";

import { PERF_USE, bootApp, measureToPaint, scrollFrames, summarize, writeReport } from "./perfHarness.mjs";

test.use(PERF_USE);

const SPEC = "liquidGlass";
const FRAMES = 300;
const ALLOWED = 1.1;
const LOOKS = { solid: {}, frosted: { surface: "frosted" }, glass: { surface: "liquid", material: "liquid-glass" } };

const wear = (page, look) =>
  page.evaluate(({ surface, material }) => {
    const { dataset } = document.documentElement;
    for (const [key, value] of Object.entries({ surface, material })) {
      if (value) dataset[key] = value;
      else delete dataset[key];
    }
  }, LOOKS[look]);
const slowCpu = (page) => page.context().newCDPSession(page).then((cdp) => cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 }));
const least = (runs, key) => Math.min(...runs.map((run) => run[key]));
const FRAME_MS = 1000 / 60;
const meanOf = (deltas) => deltas.reduce((sum, delta) => sum + delta, 0) / deltas.length;

/** The seed files its page without opening it in the workbench: open it from the sidebar. */
async function openSeeded(page, title) {
  const seeded = page.getByText(title, { exact: true }).last();
  await expect(seeded).toBeVisible({ timeout: 30_000 });
  await seeded.click();
  await expect(page.getByRole("button", { name: "Open page configuration" }).first()).toBeVisible();
}

/** Warms every look up, measures each twice, alternating, and returns each look's better run with both runs. */
async function alternate(page, looks, measure, warmUp) {
  const runs = Object.fromEntries(looks.map((look) => [look, []]));
  for (const [index, look] of [...looks, ...looks].entries()) {
    await wear(page, look);
    await page.waitForTimeout(300);
    if (index < looks.length) await warmUp();
    runs[look].push(await measure(look));
  }
  return Object.fromEntries(looks.map((look) => [look, { median: least(runs[look], "median"), p95: least(runs[look], "p95"), mean: least(runs[look], "mean"), runs: runs[look] }]));
}

/**
 * Writes the run and fails when glass costs more than the allowed share over `base`;
 * `slack` is what p95 may add on top (one display frame for the vsync-bound scroll).
 */
function judge(name, figures, base, { keys = ["median", "p95"], slack = 0 } = {}) {
  writeReport(SPEC, name, { ...figures, allowed: ALLOWED, base });
  const runs = (f) => f.runs.map((run) => [run.mean, run.median, run.p95].filter((value) => value !== undefined).map((value) => value.toFixed(1)).join("/")).join(" ");
  console.log(`\n=== ${SPEC} / ${name}: ${Object.entries(figures).map(([look, f]) => `${look} median ${f.median.toFixed(1)} p95 ${f.p95.toFixed(1)} ms (runs ${runs(f)})`).join(", ")}`);
  for (const key of keys) {
    const limit = figures[base][key] * ALLOWED + (key === "p95" ? slack : 0);
    expect(figures.glass[key], `${name}: glass ${key} ${figures.glass[key].toFixed(1)} ms vs ${base} ${figures[base][key].toFixed(1)} ms`).toBeLessThanOrEqual(limit);
  }
}

for (const ratio of [1, 2]) {
  test.describe(`liquid glass at device pixel ratio ${ratio}`, () => {
    test.use({ deviceScaleFactor: ratio, viewport: { width: 1440, height: 900 } });

    test("scrolling a long page, CPU four times slower, costs at most a tenth more than the solid look", async ({ page }) => {
      test.setTimeout(300_000);
      await bootApp(page);
      await page.evaluate(() => globalThis.__perfSeed(200));
      await openSeeded(page, "Perf 200 blocks");
      await slowCpu(page);
      const scroll = (frames) => page.evaluate(scrollFrames, frames);
      const figures = await alternate(page, ["solid", "glass"], async () => {
        const { deltas } = await scroll(FRAMES);
        return { ...summarize(deltas), mean: meanOf(deltas) };
      }, () => scroll(60));
      expect(await page.locator("[data-osio-sidebar-card]").evaluate((card) => getComputedStyle(card).backgroundColor), "the last look measured is the see-through one").toMatch(/\/ 0\.\d+\)$/);
      judge(`scroll@${ratio}x`, figures, "solid", { keys: ["mean", "p95"], slack: FRAME_MS });
    });

    test("opening a menu costs at most a tenth more than the Frosted surface's blur", async ({ page }) => {
      test.setTimeout(300_000);
      await bootApp(page);
      await page.evaluate(() => globalThis.__perfSeed(60));
      await openSeeded(page, "Perf 60 blocks");
      const open = page.getByRole("button", { name: "Open page configuration" }).first();
      const opens = (runs) => measureToPaint(page, () => open.click(), {
        runs, warmups: 0, startEvent: "click", until: { selector: '[data-testid="page-config-menu"]' },
        before: () => page.keyboard.press("Escape"),
      });
      const blurs = {};
      const figures = await alternate(page, ["frosted", "glass"], async (look) => {
        const stats = await opens(20);
        blurs[look] = await page.locator('[data-testid="page-config-menu"]').evaluate((menu) => {
          for (let node = menu; node; node = node.parentElement) if (getComputedStyle(node).backdropFilter !== "none") return getComputedStyle(node).backdropFilter;
          return "none";
        });
        return stats;
      }, () => opens(3));
      expect(blurs.frosted).toContain("blur(20px)");
      expect(blurs.glass).toContain("blur(28px)");
      judge(`menu@${ratio}x`, figures, "frosted");
    });
  });
}
