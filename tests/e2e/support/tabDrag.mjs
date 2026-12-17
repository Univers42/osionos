// Drives a tab drag in a pane's strip with synthetic DragEvents sharing one DataTransfer.
// Caveat: Playwright's mouse cannot pause mid-drag to read the strip, so the browser's own drag
// image and its dragenter/dragleave ordering are not exercised — usePaneDnd and useTabStripDrop
// only read dragover/drop/dragend, which is what this drives.

import { expect } from "@playwright/test";

import { openFreshPage } from "../../browser/core/app.mjs";

/** Writes off every request but reads, and starts the visit on a light theme, Liquid Glass when
 *  `glass` (the look a fresh profile gets), the plain look otherwise. */
export async function seedDragVisit(page, { glass = true } = {}) {
  await page.route("**/*", (route) => (route.request().method() === "GET" ? route.fallback() : route.abort()));
  await page.addInitScript((glass) => {
    if (sessionStorage.getItem("drag-visit-seeded")) return;
    sessionStorage.setItem("drag-visit-seeded", "1");
    localStorage.setItem("osionos:theme-mode", "light");
    if (glass) localStorage.setItem("osionos:default-look", "liquid-glass");
  }, glass);
}

/** Opens the app and new pages until the first pane's strip holds `count` tabs; returns their ids. */
export async function openTabs(page, baseURL, count) {
  await openFreshPage(page, baseURL);
  while ((await stripTabIds(page)).length < count) {
    const before = (await stripTabIds(page)).length;
    await page.getByRole("button", { name: /New page/i }).first().click();
    await expect.poll(async () => (await stripTabIds(page)).length).toBe(before + 1);
  }
  return stripTabIds(page);
}

export const strip = (page) => page.locator("[data-osio-pane] [data-drop-list]").first();

export const stripTabIds = (page) => strip(page).evaluate((list) => [...list.querySelectorAll(":scope > [data-drop-item]")].map((tab) => tab.dataset.tabId));

export function startDrag(page, tabId) {
  return page.evaluate(async ({ id }) => {
    const source = document.querySelector(`[data-tab-id="${CSS.escape(id)}"]`);
    window.__drag = { id, data: new DataTransfer() };
    const box = source.getBoundingClientRect();
    source.dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: window.__drag.data, clientX: box.left + 4, clientY: box.top + 4 }));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, { id: tabId });
}

/** Dispatches a dragover or drop on whatever is under (x, y), the way the browser would. */
export function dragEventAt(page, type, x, y) {
  return page.evaluate(async ({ type, x, y }) => {
    document.elementFromPoint(x, y).dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: window.__drag.data, clientX: x, clientY: y }));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, { type, x, y });
}

export function endDrag(page) {
  return page.evaluate(async () => {
    const source = document.querySelector(`[data-tab-id="${CSS.escape(window.__drag.id)}"]`);
    source?.dispatchEvent(new DragEvent("dragend", { bubbles: true, dataTransfer: window.__drag.data }));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

/** A viewport point a fraction of the way across the strip's index-th tab, at its resting box. */
export function restingPoint(page, index, fraction) {
  return strip(page).evaluate((list, { index, fraction }) => {
    const tab = list.querySelectorAll(":scope > [data-drop-item]")[index];
    const box = list.getBoundingClientRect();
    return { x: box.left - list.scrollLeft + tab.offsetLeft + tab.offsetWidth * fraction, y: box.top + box.height / 2 };
  }, { index, fraction });
}
