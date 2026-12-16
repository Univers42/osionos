// ************************************************************************** //
//                                                                            //
//                                                        :::      ::::::::   //
//   fileIconScroll.perf.spec.mjs                         :+:      :+:    :+:   //
//                                                    +:+ +:+         +:+     //
//   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        //
//                                                +#+#+#+#+#+   +#+           //
//   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             //
//   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       //
//                                                                            //
// ************************************************************************** //

// FI-20 (file-icons ruling 2026-12-15): on a 10 000-file explorer, the scroll-frame p95
// with the Modern pack stays within +3 % of the Classic lucide baseline. The tree is
// virtualised, so a scroll frame mounts only the rows entering view; the icon work per
// row is one resolver hit and one <img> (or lucide svg) in a fixed 22 px box.
//
// Caveat: headless Chromium, software compositing, rAF capped at the display rate; a
// main-thread scrollTop scroll is the worse case of a compositor wheel scroll. Both
// cases run in one pass on the same box, so the comparison is like-for-like; the perf
// gate holds every slot while it measures.

import { expect, test } from "@playwright/test";

import { PERF_USE, bootApp, summarize, writeReport } from "./perfHarness.mjs";
import { explorerRow } from "../../browser/core/app.mjs";

import { seedPages } from "../support/embedSeed.mjs";

test.use(PERF_USE);

const SPEC = "file-icon-scroll";
const CHILDREN = 10_000;
const FRAMES = 300;


// In page: move the Explorer's own scroller 40 px per rAF, turning round at either end,
// and return the rAF-to-rAF intervals (the first dropped) with the scroll range.
function scrollExplorer(frames) {
  const scroller = document.querySelector('[data-sidebar-panel="files"] nav[aria-label="Pages"]');
  if (!scroller) throw new Error("no explorer scroller");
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

async function measureCase(page, pack) {
  await page.evaluate((p) => {
    localStorage.setItem("osionos:theme-mode", "light");
    localStorage.setItem("osionos:appearance", JSON.stringify({ fileIcons: { pack: p, variant: "colour" } }));
  }, pack);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("treeitem").first().waitFor({ timeout: 60_000 });

  const folder = explorerRow(page, "perf-folder");
  if (await folder.getAttribute("aria-expanded") !== "true") await folder.click();
  const first = explorerRow(page, "file-0000.ts");
  await expect(first).toBeVisible({ timeout: 60_000 });
  // Let the pack's icons settle before timing: Modern's lazy chunk and first asset fetch.
  if (pack === "modern") await expect(first.locator("img").first()).toBeVisible({ timeout: 60_000 });
  else await expect(first.locator("svg").first()).toBeVisible();

  await page.evaluate(scrollExplorer, 60); // warm-up
  const { deltas, range } = await page.evaluate(scrollExplorer, FRAMES);
  expect(range).toBeGreaterThan(4000);
  const stats = summarize(deltas);
  writeReport(SPEC, pack, { children: CHILDREN, frames: FRAMES, ...stats });
  console.log(`\n=== ${SPEC} / ${pack}: frame median ${stats.median.toFixed(1)} ms, p95 ${stats.p95.toFixed(1)} ms, max ${stats.max.toFixed(1)} ms`);
  return stats;
}

test("explorer scroll: Modern within +3% of the Classic baseline (10 000 files)", async ({ page }) => {
  test.setTimeout(600_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await seedPages(page, [
    { _id: "folder", title: "perf-folder", content: [] },
    ...Array.from({ length: CHILDREN }, (_, i) => {
      const title = `file-${String(i).padStart(4, "0")}.ts`;
      return { _id: title, title, parentPageId: "folder", surface: "code",
        content: [{ id: title, type: "code", fileName: title, content: "" }] };
    }),
  ]);
  await bootApp(page);
  const classic = await measureCase(page, "classic");
  const modern = await measureCase(page, "modern");
  const ceiling = classic.p95 * 1.03;
  writeReport(SPEC, "comparison", { classicP95: classic.p95, modernP95: modern.p95, ceiling, verdict: modern.p95 <= ceiling ? "PASS" : "FINDING" });
  expect(modern.p95, `Modern p95 ${modern.p95.toFixed(1)} ms vs Classic ${classic.p95.toFixed(1)} ms (+3% = ${ceiling.toFixed(1)} ms)`).toBeLessThanOrEqual(ceiling);
});
