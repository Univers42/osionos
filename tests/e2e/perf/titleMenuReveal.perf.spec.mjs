// Title menus — readable at once (owner report 2026-12-15: "the panels are slow to appear").
// From the click on a title to its rows being READABLE: the first and the last enabled row at
// 90 % of their resting opacity, counting every ancestor's opacity up to the popup. "Laid out" and
// "clickable" pass long before that: on the owner's Mac (0.6.83, liquid glass) the first row of
// View was readable 505 ms after the click and the last one at 993 ms, because the gooey list
// waited for the panel to be 85 % open and then queued its rows 60 ms apart.
//
// Caveat: software GL is not a GPU, and the reveal is clocked by the engine's own frame time, so a
// run that drops frames reads slower than the Mac; the budgets below carry that slack. A disabled
// row rests at 40 % and is left out: it never reaches the bar.
// Caveat: the gate holds every gate slot, not the whole machine. With a load average of 29 on 20
// cores (other sessions' desktop copies on software GL) the same build read 345/585 ms for File
// against 116/216 ms unloaded, 2026-12-16: a red run on a loaded machine is re-run, not tuned.

import { expect, test } from "@playwright/test";

import { PERF_USE, bootApp, percentile, writeReport } from "./perfHarness.mjs";

test.use(PERF_USE);

const SPEC = "titleMenuReveal";
const OPENS = 8;
const TITLES = ["File", "View"];
// The target on the Mac is a first row readable within 150 ms and the last within 250 ms. Software
// GL ran 1.5x the Mac's times on the same build (View's first row: 760 ms here, 505 ms there), so
// the budgets are those targets x 1.5.
const MAX_FIRST_ROW_MEDIAN_MS = 225;
const MAX_LAST_ROW_MEDIAN_MS = 375;
// The session's first menu, after the app is idle (owner report 2026-12-16: "the writing appears
// before the glass"). It pays the glass's first-use work, which the medians below leave out.
// Software GL: 209 ms with the loaded pair rendered directly, 478 ms through the lazy boundary
// (two runs each, 2026-12-16).
const MAX_FIRST_OPEN_FIRST_ROW_MS = 300;

/** In page: from the first `click`, the ms to the first frame where the first, and then the
 *  last, enabled row of the open menu is at 90 % of full opacity. */
function armReadable() {
  const shownOpacity = (row) => {
    let opacity = 1;
    for (let node = row; node && node instanceof Element; node = node.parentElement) {
      opacity *= Number(getComputedStyle(node).opacity);
      if (node.hasAttribute("data-glass-popup")) break;
    }
    return opacity;
  };
  const probe = {};
  probe.done = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("no click within 10 s")), 10_000);
    globalThis.addEventListener("click", () => {
      const startedAt = performance.now();
      clearTimeout(timer);
      let first = null;
      let frames = 0;
      const tick = () => {
        frames += 1;
        const rows = [...document.querySelectorAll('[role="menu"] :is([role="menuitem"], [role="menuitemcheckbox"])')]
          .filter((row) => !row.matches('[aria-disabled="true"], :disabled, [data-disabled]'));
        if (rows.length > 0) {
          const elapsed = performance.now() - startedAt;
          if (first === null && shownOpacity(rows[0]) >= 0.9) first = elapsed;
          if (first !== null && shownOpacity(rows.at(-1)) >= 0.9) {
            resolve({ first, last: elapsed, rows: rows.length });
            return;
          }
        }
        if (frames > 600) reject(new Error("the menu's rows were not readable within 600 frames"));
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, { capture: true, once: true });
  });
  globalThis.__menuProbe = probe;
}

test("the session's first title menu is readable at once, in the glass", async ({ page }) => {
  test.setTimeout(120_000);
  await bootApp(page);
  await page.evaluate(() => {
    document.documentElement.dataset.material = "liquid-glass";
    document.documentElement.dataset.glassControls = "refracting";
  });
  // The popup's chunk is fetched when the app is idle (requestIdleCallback, 2 s at most).
  await page.waitForTimeout(2500);
  await page.evaluate(armReadable);
  await page.locator("[data-menu-trigger]", { hasText: /^File$/ }).click();
  const sample = await page.evaluate(() => globalThis.__menuProbe.done);
  writeReport(SPEC, "firstOpen", { firstRow: sample.first, lastRow: sample.last });
  console.log(`\n=== ${SPEC} / firstOpen, ms after the click: first row ${sample.first.toFixed(0)}, last row ${sample.last.toFixed(0)}`);
  expect(sample.first, "the session's first menu: first row readable").toBeLessThanOrEqual(MAX_FIRST_OPEN_FIRST_ROW_MS);
});

test("a title menu's rows are readable at once, in the glass", async ({ page }) => {
  test.setTimeout(300_000);
  await bootApp(page);
  await page.evaluate(() => {
    document.documentElement.dataset.material = "liquid-glass";
    document.documentElement.dataset.glassControls = "refracting";
  });
  await page.waitForTimeout(600);
  const figures = {};

  for (const title of TITLES) {
    const trigger = page.locator("[data-menu-trigger]", { hasText: new RegExp(`^${title}$`) });
    const first = [];
    const last = [];
    // One untimed open takes the glass's first-use work (its canvas, its shader) out of the figures.
    for (let open = -1; open < OPENS; open += 1) {
      await page.evaluate(armReadable);
      await trigger.click();
      const sample = await page.evaluate(() => globalThis.__menuProbe.done);
      if (open >= 0) {
        first.push(sample.first);
        last.push(sample.last);
      }
      figures[`${title}Rows`] = sample.rows;
      await page.keyboard.press("Escape");
      await expect(page.locator('[role="menu"]')).toHaveCount(0, { timeout: 3000 });
      await page.waitForTimeout(200);
    }
    figures[`${title}FirstMedian`] = percentile(first, 50);
    figures[`${title}FirstP95`] = percentile(first, 95);
    figures[`${title}LastMedian`] = percentile(last, 50);
    figures[`${title}LastP95`] = percentile(last, 95);
  }

  writeReport(SPEC, "rowsReadable", figures);
  console.log(`\n=== ${SPEC} / rowsReadable, ms after the click (first row median/p95 | last row median/p95): ${TITLES.map((title) => `${title} (${figures[`${title}Rows`]} rows) ${figures[`${title}FirstMedian`].toFixed(0)}/${figures[`${title}FirstP95`].toFixed(0)} | ${figures[`${title}LastMedian`].toFixed(0)}/${figures[`${title}LastP95`].toFixed(0)}`).join(", ")}`);
  for (const title of TITLES) {
    expect(figures[`${title}FirstMedian`], `${title}: first row readable (median)`).toBeLessThanOrEqual(MAX_FIRST_ROW_MEDIAN_MS);
    expect(figures[`${title}LastMedian`], `${title}: last row readable (median)`).toBeLessThanOrEqual(MAX_LAST_ROW_MEDIAN_MS);
  }
});
