// Scrolling a long page over a page background: under a photo the reading sheet carries a
// blurred copy of it, so a blur that repaints on every scroll frame would show up here as
// frame time.
// Probe: 300 frames, each moving the page scroller 40 px in a rAF, timed rAF to rAF.
//
// Caveat: headless Chromium, software compositing, rAF capped at the display rate; the numbers
// compare cases within one run, they are not what a GPU desktop sees. A main-thread scroll
// (scrollTop per frame) is the worse case of a compositor wheel scroll, not the same thing.
// The "photo" case is a multi-stop gradient set straight on the surface in image mode, not a
// decoded photo: it costs the same blur, not the same image decode.

import { expect, test } from "@playwright/test";

import { PERF_USE, bootApp, summarize, writeReport } from "./perfHarness.mjs";
import { openPageMenuPanel } from "../../browser/core/app.mjs";

test.use(PERF_USE);

const SPEC = "background-scroll";
const FRAMES = 300;

function scrollFrames(frames) {
  const scroller = [...document.querySelectorAll("#osio-main .osionos-page")].find((el) => el.checkVisibility());
  if (!scroller) throw new Error("no visible page scroller");
  return new Promise((resolve) => {
    const deltas = [];
    let last = performance.now();
    let step = 40;
    const tick = (now) => {
      deltas.push(now - last);
      last = now;
      if (scroller.scrollTop + scroller.clientHeight + step >= scroller.scrollHeight || scroller.scrollTop + step < 0) step = -step;
      scroller.scrollTop += step;
      if (deltas.length < frames) requestAnimationFrame(tick);
      else resolve({ deltas: deltas.slice(1), range: scroller.scrollHeight - scroller.clientHeight });
    };
    requestAnimationFrame(tick);
  });
}

const PHOTO_FILL = "radial-gradient(circle at 20% 30%, #e06c4a, transparent 40%), radial-gradient(circle at 80% 70%, #3a7bd5, transparent 45%), linear-gradient(135deg, #1f2d3d, #c9a227 50%, #2e8b57)";

for (const background of ["none", "Circuit Board pattern", "photo"]) {
  test(`background scroll, ${background}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await bootApp(page);
    await page.evaluate(() => globalThis.__perfSeed(200));
    const title = "Perf 200 blocks";
    // The seed files the page without opening it in the workbench.
    await page.getByText(title, { exact: true }).last().click();
    await expect(page.getByRole("button", { name: "Open page configuration" }).first()).toBeVisible();
    const surface = page.locator("#osio-main [data-osio-page-surface]:visible").first();
    if (background === "photo") {
      await surface.evaluate((el, fill) => {
        el.style.setProperty("--osio-bgx-page-fill", fill);
        el.dataset.osioBgPage = "image";
      }, PHOTO_FILL);
    } else if (background !== "none") {
      const picker = (await openPageMenuPanel(page, "background")).getByTestId("background-picker");
      await picker.getByRole("button", { name: background }).click();
      await page.keyboard.press("Escape");
      await expect(surface).toHaveAttribute("data-osio-bg-page", "pattern");
    }
    await page.waitForTimeout(500);
    await page.evaluate(scrollFrames, 60);
    const { deltas, range } = await page.evaluate(scrollFrames, FRAMES);
    expect(range).toBeGreaterThan(4000);
    if (background === "photo") await expect(surface).toHaveAttribute("data-osio-bg-page", "image");
    const stats = summarize(deltas);
    const total = deltas.reduce((sum, d) => sum + d, 0);
    const fps = (deltas.length * 1000) / total;
    console.log(`\n=== ${SPEC} / ${background}: ${fps.toFixed(1)} fps, frame median ${stats.median.toFixed(1)} ms, p95 ${stats.p95.toFixed(1)} ms, longest ${stats.max.toFixed(1)} ms`);
    writeReport(SPEC, background, { fps, ...stats });
  });
}
