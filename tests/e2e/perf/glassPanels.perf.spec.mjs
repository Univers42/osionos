// Glass panels — fast to appear (owner report 2026-12-15). From the click on a trigger to the
// panel's row being visible AND clickable (the topmost element at its centre), for a menu, a
// dropdown and a popover, in the glass and in plain CSS. The glass opening must not gate
// interaction: the row is clickable from the first frame it is laid out, not once the spring settles.
//
// Caveat: software GL is not a GPU; these are an upper bound on the owner's Mac. "Clickable" is
// elementFromPoint at the row's centre resolving to the row, so a clip or an overlay that eats the
// pointer reads as not-yet-clickable. The board is the glassPanelsInteract one.

import { expect, test } from "@playwright/test";

import { PERF_USE, bootApp, percentile, writeReport } from "./perfHarness.mjs";

test.use(PERF_USE);

const SPEC = "glassPanels";
const RUNS = 3;
const OPENS = 6;
const LOOKS = ["css", "glass"];
// One spring's settle (MENU.open 0.94 s settles ~0.59 s) plus a frame of slack: the row must be
// clickable well inside it, from the first frame, not at the end of the motion.
const MAX_CLICKABLE_MEDIAN_MS = 220;
const MAX_CLICKABLE_RUN_MS = 400;

const board = (page) => page.locator("[data-panels-board]");
const triggerOf = {
  menu: (page) => page.getByRole("button", { name: "Panel menu", exact: true }),
  dropdown: (page) => page.getByRole("combobox", { name: "Panel dropdown" }),
  popover: (page) => page.locator('[data-panel-trigger="popover"]'),
};
// The row only exists while its panel is open, so the probe locates it by selector + text on each
// frame after the click instead of marking it ahead of time.
const rowOf = {
  menu: { selector: '[role="menuitem"]', text: "Run menu action" },
  dropdown: { selector: '[role="option"]', text: "Express" },
  popover: { selector: "[data-pop-action]", text: "" },
};
const panelOf = {
  menu: (page) => board(page).locator('[role="menu"]'),
  dropdown: (page) => page.getByRole("listbox"),
  popover: (page) => page.locator("[data-osio-popover]"),
};

async function mount(page) {
  const unmount = await page.evaluateHandle(() => globalThis.__perfMountPanels());
  await page.evaluate((handle) => { globalThis.__unmountPanels = handle; }, unmount);
}

async function wear(page, look) {
  await page.evaluate((glass) => {
    document.documentElement.dataset.glassControls = glass ? "refracting" : "plain";
  }, look === "glass");
  await page.waitForTimeout(400);
}

/** In page: from the first `click` (capture), the ms to the first frame where the row is laid out
 *  and is the topmost element at its centre (clickable), and separately to merely visible. */
function armClickable({ selector, text }) {
  const probe = {};
  probe.done = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("no click within 10 s")), 10_000);
    globalThis.addEventListener("click", () => {
      const startedAt = performance.now();
      clearTimeout(timer);
      let visible = null;
      let frames = 0;
      const findRow = () => [...document.querySelectorAll(selector)].find((node) => !text || node.textContent.includes(text));
      const tick = () => {
        frames += 1;
        const el = findRow();
        if (el) {
          const box = el.getBoundingClientRect();
          // "Visible" counts the reveal: an ancestor list at opacity 0 (the glass has not revealed
          // it yet) hides the row even though its box is laid out.
          if (box.width > 0 && box.height > 0 && visible === null && el.checkVisibility({ opacityProperty: true })) visible = performance.now() - startedAt;
          const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
          if (top && (top === el || el.contains(top) || top.contains(el))) {
            resolve({ clickable: performance.now() - startedAt, visible: visible ?? performance.now() - startedAt });
            return;
          }
        }
        if (frames > 600) reject(new Error(`${selector} not clickable within 600 frames`));
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, { capture: true, once: true });
  });
  globalThis.__panelProbe = probe;
}

async function closePanel(page, kind) {
  await page.keyboard.press("Escape");
  await expect(panelOf[kind](page)).toHaveCount(0, { timeout: 2000 });
  await page.waitForTimeout(150);
}

test("a menu, a dropdown and a popover are clickable from the first frame, glass and css", async ({ page }) => {
  test.setTimeout(600_000);
  await bootApp(page);
  await page.evaluate(() => { document.documentElement.dataset.material = "liquid-glass"; });
  await mount(page);
  const runs = { css: [], glass: [] };

  for (let run = 0; run < RUNS; run += 1) {
    for (const look of LOOKS) {
      await wear(page, look);
      const figures = {};
      for (const kind of ["menu", "dropdown", "popover"]) {
        const clickable = [];
        const visible = [];
        for (let open = 0; open < OPENS; open += 1) {
          await page.evaluate(armClickable, rowOf[kind]);
          await triggerOf[kind](page).click();
          const sample = await page.evaluate(() => globalThis.__panelProbe.done);
          clickable.push(sample.clickable);
          visible.push(sample.visible);
          await closePanel(page, kind);
        }
        figures[`${kind}ClickableP95`] = percentile(clickable, 95);
        figures[`${kind}ClickableMedian`] = percentile(clickable, 50);
        figures[`${kind}VisibleP95`] = percentile(visible, 95);
      }
      runs[look].push(figures);
    }
  }

  const medians = Object.fromEntries(LOOKS.map((look) => [look, Object.fromEntries(Object.keys(runs[look][0]).map((key) => [key, percentile(runs[look].map((f) => f[key]), 50)]))]));
  const worst = Object.fromEntries(LOOKS.map((look) => [look, Object.fromEntries(Object.keys(runs[look][0]).map((key) => [key, Math.max(...runs[look].map((f) => f[key]))]))]));
  writeReport(SPEC, "panelOpen", { runs: RUNS, medians, worst, every: runs });
  const { css, glass } = medians;
  console.log(`\n=== ${SPEC} / panelOpen, medians of ${RUNS} runs (css | glass), clickable p95 ms: menu ${css.menuClickableP95.toFixed(1)} | ${glass.menuClickableP95.toFixed(1)}, dropdown ${css.dropdownClickableP95.toFixed(1)} | ${glass.dropdownClickableP95.toFixed(1)}, popover ${css.popoverClickableP95.toFixed(1)} | ${glass.popoverClickableP95.toFixed(1)}`);
  console.log(`=== ${SPEC} / panelOpen, visible p95 ms (css | glass): menu ${css.menuVisibleP95.toFixed(1)} | ${glass.menuVisibleP95.toFixed(1)}, dropdown ${css.dropdownVisibleP95.toFixed(1)} | ${glass.dropdownVisibleP95.toFixed(1)}, popover ${css.popoverVisibleP95.toFixed(1)} | ${glass.popoverVisibleP95.toFixed(1)}`);
  for (const kind of ["menu", "dropdown", "popover"]) {
    expect(glass[`${kind}ClickableMedian`], `${kind}: median clickable on software GL`).toBeLessThanOrEqual(MAX_CLICKABLE_MEDIAN_MS);
    expect(worst.glass[`${kind}ClickableP95`], `${kind}: every run's clickable p95`).toBeLessThanOrEqual(MAX_CLICKABLE_RUN_MS);
  }
});
