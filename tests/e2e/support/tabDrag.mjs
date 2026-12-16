// Drives a tab drag in a pane's strip with synthetic DragEvents sharing one DataTransfer.
// Caveat: Playwright's mouse cannot pause mid-drag to read the strip, so the browser's own drag
// image and its dragenter/dragleave ordering are not exercised — usePaneDnd and useTabStripDrop
// only read dragover/drop/dragend, which is what this drives.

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
