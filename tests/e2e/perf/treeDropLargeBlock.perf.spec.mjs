// A file dropped from the folder tree becomes one code block of up to 64 KiB (groot ADR 0121, U-T5).
// A page holding one must take typing and open inside the budgets a plain block page has
// (interactions.spec.mjs: Enter 37 ms, long page open 100 ms). The cap was 256 KiB until this measured
// the open at p95 92-102 ms there (median / p95, n=30, 2026-12-16: none 28.2 / 28.7, 64 KiB 29.9 / 36.4,
// 128 KiB 51.1 / 61.4, 256 KiB 84 / 92). Raising DROP_TEXT_LIMIT means raising KIB here and passing.
// Caveat: wall-clock numbers on software rendering; a loaded machine reads slower (run alone to decide).

import { expect, test } from "@playwright/test";

import { explorerRow, shown } from "../../browser/core/app.mjs";
import { PERF_USE, assertBudget, bootApp, measureFloor, measureToPaint } from "./perfHarness.mjs";

test.use(PERF_USE);

const SPEC = "tree-drop-large-block";
const LINE = "const value = compute(input, options); // one ordinary line of code\n";
const KIB = 64;
const CODE = LINE.repeat(Math.floor((KIB * 1024) / LINE.length));
const START = "Getting Started";

test("a page holding the largest dropped file types and opens like a plain page", async ({ page }) => {
  test.setTimeout(300_000);
  await bootApp(page);
  await explorerRow(page, START).waitFor({ state: "visible", timeout: 30_000 });
  const floor = await measureFloor(page);
  const dropped = { id: "dropped-file", type: "code", content: CODE, fileName: "large.ts", language: "typescript" };
  const pageId = await page.evaluate((extra) => globalThis.__perfOpenBlockPage(12, "with some text", [extra]), dropped);
  await expect(shown(page, '[data-block-id="dropped-file"]')).toBeVisible({ timeout: 60_000 });

  const first = shown(page, `[data-block-id="${pageId}-b0"] [role="textbox"]`);
  await first.click();
  await page.keyboard.press("End");
  const typing = await measureToPaint(page, () => page.keyboard.press("a"));
  assertBudget(SPEC, "typing", typing, { target: 16, budget: 37 }, { floor });

  const open = await measureToPaint(page, () => explorerRow(page, "Blocks 12").click(), {
    startEvent: "click", runs: 20, warmups: 3,
    before: async () => {
      await explorerRow(page, START).click();
      await expect(shown(page, '[data-block-id="dropped-file"]')).toHaveCount(0);
    },
    until: { selector: '[data-block-id="dropped-file"]' },
  });
  assertBudget(SPEC, "open", open, { target: 100, budget: 100 }, { floor });
});
