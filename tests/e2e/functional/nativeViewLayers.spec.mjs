/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   nativeViewLayers.spec.mjs                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */
// The native terminal view draws over the page wherever its rect is (groot ADR 0097). On the
// owner's Mac (0.6.81) a real mouse click on a panel overlapping the slot went to the terminal
// while keys reached the page: the nine sample points missed the overlap. Here a fake slot,
// watched by the real watcher, must report null while a dropdown covers only its corner (2 px,
// inside the 4 px sample inset, so every sample point is still the slot's), and its rect again
// once the dropdown closes.
//
// Caveat: the web build, where the watcher's module is served by vite and the slot is a stand-in;
// the native view itself is desktop-only and never seen here. The /src import means this spec
// cannot run against a production build (the perf runner), like narrowBlockWrap.spec.mjs.

import { expect, test } from "@playwright/test";

import { openFreshPage } from "../../browser/core/app.mjs";

const SLOT_RECT = { x: 600, y: 400, width: 400, height: 300 };

test("a dropdown over a corner of the slot hides the native view; closing it brings the view back", async ({ page, baseURL }) => {
  await openFreshPage(page, baseURL);
  await page.evaluate(async (rect) => {
    const { watchNativeViewSlot } = await import("/src/shared/lib/dom/nativeViewSlot.ts");
    const slot = document.createElement("div");
    slot.setAttribute("data-testid", "fake-native-slot");
    Object.assign(slot.style, { position: "fixed", left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px`, zIndex: "2147483647", background: "#123456" });
    document.body.append(slot);
    window.__slotReports = [];
    window.__stopSlot = watchNativeViewSlot(slot, (place) => window.__slotReports.push(place));
  }, SLOT_RECT);
  const lastReport = () => page.evaluate(() => window.__slotReports.at(-1));
  await expect.poll(lastReport, { timeout: 10_000 }).toEqual(SLOT_RECT);

  await page.evaluate((rect) => {
    const menu = document.createElement("div");
    menu.setAttribute("role", "menu");
    menu.setAttribute("data-testid", "corner-dropdown");
    // 2 px into the slot's bottom-right corner: the corner sample sits 4 px in and stays the slot's.
    Object.assign(menu.style, { position: "fixed", left: `${rect.x + rect.width - 2}px`, top: `${rect.y + rect.height - 2}px`, width: "60px", height: "60px", zIndex: "2147483647", background: "#654321" });
    document.body.append(menu);
  }, SLOT_RECT);
  await expect.poll(lastReport, { timeout: 10_000 }).toBeNull();

  await page.evaluate(() => document.querySelector('[data-testid="corner-dropdown"]').remove());
  await expect.poll(lastReport, { timeout: 10_000 }).toEqual(SLOT_RECT);

  await page.evaluate(() => {
    window.__stopSlot();
    document.querySelector('[data-testid="fake-native-slot"]').remove();
  });
});

// PP7(d) in a real engine: a program pane (strict) hides for a dialog that does not touch it, and a
// secret field taking the focus hides it in the same task, before any frame can let a key through.
test("a program pane hides for a dialog away from it and for a secret field taking the focus", async ({ page, baseURL }) => {
  await openFreshPage(page, baseURL);
  await page.evaluate(async (rect) => {
    const { watchNativeViewSlot } = await import("/src/shared/lib/dom/nativeViewSlot.ts");
    const slot = document.createElement("div");
    slot.setAttribute("data-testid", "fake-program-slot");
    Object.assign(slot.style, { position: "fixed", left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px`, zIndex: "2147483647", background: "#123456" });
    document.body.append(slot);
    window.__slotReports = [];
    window.__stopSlot = watchNativeViewSlot(slot, (place) => window.__slotReports.push(place), undefined, { strict: true });
  }, SLOT_RECT);
  const lastReport = () => page.evaluate(() => window.__slotReports.at(-1));
  await expect.poll(lastReport, { timeout: 10_000 }).toEqual(SLOT_RECT);

  await page.evaluate(() => {
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("data-testid", "far-dialog");
    Object.assign(dialog.style, { position: "fixed", left: "10px", top: "10px", width: "120px", height: "80px", zIndex: "2147483647", background: "#654321" });
    document.body.append(dialog);
  });
  await expect.poll(lastReport, { timeout: 10_000 }).toBeNull();
  await page.evaluate(() => document.querySelector('[data-testid="far-dialog"]').remove());
  await expect.poll(lastReport, { timeout: 10_000 }).toEqual(SLOT_RECT);

  const hiddenInSameTask = await page.evaluate(() => {
    const secret = document.createElement("input");
    secret.type = "password";
    secret.setAttribute("data-testid", "secret-field");
    Object.assign(secret.style, { position: "fixed", left: "10px", top: "10px" });
    document.body.append(secret);
    secret.focus();
    return window.__slotReports.at(-1);
  });
  expect(hiddenInSameTask).toBeNull();
  await page.evaluate(() => document.querySelector('[data-testid="secret-field"]').remove());
  await expect.poll(lastReport, { timeout: 10_000 }).toEqual(SLOT_RECT);

  await page.evaluate(() => {
    window.__stopSlot();
    document.querySelector('[data-testid="fake-program-slot"]').remove();
  });
});
