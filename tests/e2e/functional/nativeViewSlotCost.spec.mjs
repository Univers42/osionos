/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   nativeViewSlotCost.spec.mjs                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/17 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/17 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */
// What a program pane's strict watcher (PP9) costs the page per frame, measured in a real engine
// (review F5): each strict slot re-measures every frame, querying the floating layers, walking
// every element under a body-level portal and sampling nine points. A focusin on the window runs
// every strict watcher's measure synchronously (its PP7d focus path), so timing a burst of them
// times one frame's added work for all mounted panes, without the 100 us clamp a single read has.
//
// Caveat: synthetic slots on the dev server (vite, the /src import, like nativeViewLayers.spec.mjs);
// the native view is desktop-only. The burst runs with layout already clean, so a frame whose
// DOM changed pays its layout inside the first getBoundingClientRect instead of later in the same
// frame: moved, not added, and not counted here. The event dispatch is counted (over-reports).

import { expect, test } from "@playwright/test";

import { openFreshPage } from "../../browser/core/app.mjs";
import { openLauncher } from "../support/launcher.mjs";

const BURST = 20;
const BURSTS = 150;
// A frame at 60 Hz is 16.7 ms; four panes and a 500-element portal staying under a tenth of it
// leaves the page its frame. The gate runs on a loaded docker host, hence the headroom.
const FRAME_BUDGET_MS = 1.7;

async function mountSlots(page, count) {
  await page.evaluate(async (count) => {
    const { watchNativeViewSlot } = await import("/src/shared/lib/dom/nativeViewSlot.ts");
    window.__stops = [];
    for (let i = 0; i < count; i += 1) {
      const slot = document.createElement("div");
      slot.setAttribute("data-testid", "cost-slot");
      Object.assign(slot.style, { position: "fixed", left: `${40 + i * 340}px`, top: "560px", width: "300px", height: "300px", zIndex: "2147483647", background: "#123456" });
      // Under #root, where ProgramPane renders its slot: a body-level slot is itself a portal.
      document.getElementById("root").append(slot);
      window.__stops.push(watchNativeViewSlot(slot, () => undefined, undefined, { strict: true }));
    }
  }, count);
}

async function unmountSlots(page) {
  await page.evaluate(() => {
    for (const stop of window.__stops) stop();
    for (const slot of document.querySelectorAll('[data-testid="cost-slot"]')) slot.remove();
  });
}

/** p50/p95 of one frame's strict-watcher work (every mounted slot), in ms. */
async function frameCost(page) {
  return page.evaluate(({ burst, bursts }) => {
    const fire = () => window.dispatchEvent(new FocusEvent("focusin"));
    for (let i = 0; i < 50; i += 1) fire();
    const costs = [];
    for (let b = 0; b < bursts; b += 1) {
      const start = performance.now();
      for (let i = 0; i < burst; i += 1) fire();
      costs.push((performance.now() - start) / burst);
    }
    costs.sort((a, b) => a - b);
    const at = (q) => Number(costs[Math.min(costs.length - 1, Math.floor(q * costs.length))].toFixed(4));
    return { p50: at(0.5), p95: at(0.95) };
  }, { burst: BURST, bursts: BURSTS });
}

test("a frame's strict-watcher work stays under a tenth of a frame with four panes and a large portal", async ({ page, baseURL }, testInfo) => {
  test.setTimeout(120_000);
  await openFreshPage(page, baseURL);
  const results = {};

  await mountSlots(page, 1);
  results.oneIdle = await frameCost(page);
  await unmountSlots(page);

  await mountSlots(page, 4);
  results.fourIdle = await frameCost(page);
  // A 500-element menu away from the panes: the panes stay shown, so all nine samples run too.
  await page.evaluate(() => {
    const menu = document.createElement("div");
    menu.setAttribute("role", "menu");
    menu.setAttribute("data-testid", "cost-portal");
    Object.assign(menu.style, { position: "fixed", left: "10px", top: "10px", width: "250px", height: "200px", display: "grid", gridTemplateColumns: "repeat(25, 10px)", zIndex: "2147483647" });
    for (let i = 0; i < 500; i += 1) menu.append(Object.assign(document.createElement("div"), { style: "width:10px;height:8px" }));
    document.body.append(menu);
  });
  results.fourLargePortal = await frameCost(page);
  await page.evaluate(() => document.querySelector('[data-testid="cost-portal"]').remove());
  await openLauncher(page);
  results.fourLauncherOpen = await frameCost(page);
  await unmountSlots(page);

  const line = `strict slot frame cost (ms, p50/p95): ${Object.entries(results).map(([name, { p50, p95 }]) => `${name} ${p50}/${p95}`).join(", ")}`;
  console.log(line);
  testInfo.annotations.push({ type: "measurement", description: line });
  for (const { p95 } of Object.values(results)) expect(p95).toBeLessThan(FRAME_BUDGET_MS);
});
