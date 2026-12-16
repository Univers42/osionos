// Where pane dividers cross, one drag moves them all: the middle of a 2×2 resizes four panes.
// Driven with the real CDP pointer, so the pointer capture and the hit areas are the app's own.

import { expect, test } from "@playwright/test";

import { openFreshPage } from "../../browser/core/app.mjs";
import { launcherInput } from "../support/launcher.mjs";

const LAYOUT_KEY = "osionos.workspace.layout.v2";

const panes = (page) => page.locator("[data-osio-pane]");
const upright = (page) => page.locator('[data-pane-splitter="row"]');
const flat = (page) => page.locator('[data-pane-splitter="column"]');
const marked = (page) => page.locator("[data-pane-splitter][data-junction]");

/** Two columns of two panes; the panes come back in the order top-left, bottom-left, top-right, bottom-right. */
async function twoByTwo(page, baseURL) {
  await openFreshPage(page, baseURL);
  await page.locator('button[title="Split right"]').first().click();
  await expect(panes(page)).toHaveCount(2);
  await panes(page).nth(1).locator('button[title="Split down"]').click();
  await expect(panes(page)).toHaveCount(3);
  await panes(page).first().locator('button[title="Split down"]').click();
  await expect(panes(page)).toHaveCount(4);
}

// Layout sizes, not painted ones: a pane a split just made is still growing in (a scale).
const boxes = (page) => panes(page).evaluateAll((list) => list.map((el) => ({ width: el.offsetWidth, height: el.offsetHeight })));

/** The point where the upright divider meets the first flat one. */
async function crossing(page) {
  const [bar, seam] = await Promise.all([upright(page).first().boundingBox(), flat(page).first().boundingBox()]);
  return { x: bar.x + bar.width / 2, y: seam.y + seam.height / 2 };
}

async function drag(page, from, dx, dy) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 8 });
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.mouse.up();
}

/** Runs a launcher command with the keyboard alone, so it can run while the pointer is held. */
async function runByKeyboard(page, command) {
  await page.keyboard.press("Control+k");
  await expect(launcherInput(page)).toBeFocused();
  await page.keyboard.type(command);
  await expect(page.getByRole("listbox", { name: "Results" }).getByRole("option").first()).toContainText(command);
  await page.keyboard.press("Enter");
}

const visibleBeads = (page) => page.locator("[data-pane-splitter] > .osio-junction-bead").filter({ visible: true });

/** Every split saved in the layout has one size per child. */
const savedSizesAreValid = (page) => page.evaluate((prefix) => {
  const walk = (node) => node.type !== "split" || (node.sizes.length === node.children.length && node.children.every(walk));
  return Object.keys(localStorage).filter((key) => key.startsWith(prefix)).every((key) => walk(JSON.parse(localStorage.getItem(key)).root));
}, LAYOUT_KEY);

test.describe("the crossing of pane dividers", () => {
  test("pointing at the middle of a 2×2 marks every divider that meets there, with a four-way cursor", async ({ page, baseURL }) => {
    await twoByTwo(page, baseURL);
    const at = await crossing(page);
    await page.mouse.move(at.x, at.y - 200);
    await expect(marked(page)).toHaveCount(0);
    await page.mouse.move(at.x, at.y);
    await expect(marked(page)).toHaveCount(3);
    expect(await upright(page).first().evaluate((el) => getComputedStyle(el).cursor)).toBe("move");
    await expect(page.locator("[data-pane-splitter] > .osio-junction-bead").filter({ visible: true })).toHaveCount(1);
    await page.mouse.move(at.x + 200, at.y + 150);
    await expect(marked(page)).toHaveCount(0);
  });

  test("dragging the middle of a 2×2 resizes all four panes, and the sizes are kept", async ({ page, baseURL }) => {
    await twoByTwo(page, baseURL);
    const before = await boxes(page);
    await drag(page, await crossing(page), 90, 60);
    const after = await boxes(page);
    // Top-left grew both ways; bottom-right shrank both ways.
    expect(after[0].width - before[0].width).toBeGreaterThan(70);
    expect(after[0].height - before[0].height).toBeGreaterThan(45);
    expect(before[3].width - after[3].width).toBeGreaterThan(70);
    expect(before[3].height - after[3].height).toBeGreaterThan(45);
    // The two flat dividers moved together: both columns split at the same height.
    expect(Math.abs(after[0].height - after[2].height)).toBeLessThanOrEqual(1);
    await expect(page.locator("body[data-pane-resizing]")).toHaveCount(0);
    await expect(marked(page)).toHaveCount(0);
    await page.reload();
    await expect(panes(page)).toHaveCount(4);
    await expect.poll(() => boxes(page)).toEqual(after);
  });

  test("a divider dragged away from a crossing still moves alone", async ({ page, baseURL }) => {
    await twoByTwo(page, baseURL);
    const before = await boxes(page);
    const bar = await upright(page).first().boundingBox();
    await drag(page, { x: bar.x + bar.width / 2, y: bar.y + 40 }, 90, 60);
    const after = await boxes(page);
    expect(after[0].width - before[0].width).toBeGreaterThan(70);
    expect(after.map((box) => box.height)).toEqual(before.map((box) => box.height));
  });

  test("where only one flat divider meets the upright one, the far column keeps its heights", async ({ page, baseURL }) => {
    await twoByTwo(page, baseURL);
    // Move the left column's divider well away from the right column's.
    const seam = await flat(page).first().boundingBox();
    await drag(page, { x: seam.x + 60, y: seam.y + seam.height / 2 }, 0, 120);
    const before = await boxes(page);
    const at = await crossing(page);
    await page.mouse.move(at.x, at.y);
    await expect(marked(page)).toHaveCount(2);
    await drag(page, at, -80, -50);
    const after = await boxes(page);
    expect(before[0].width - after[0].width).toBeGreaterThan(60);
    expect(before[0].height - after[0].height).toBeGreaterThan(35);
    expect(after[2].height).toBe(before[2].height);
    expect(after[3].height).toBe(before[3].height);
  });

  // Caveat: the cancel is dispatched by hand (the CDP pointer cannot have its capture taken away),
  // so what is proven is the handler, not that the browser sends the event.
  test("a drag the system takes away ends cleanly: the resize flag and the cursor are released", async ({ page, baseURL }) => {
    await twoByTwo(page, baseURL);
    const at = await crossing(page);
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.mouse.move(at.x + 40, at.y + 30, { steps: 4 });
    await expect(page.locator("body[data-pane-resizing]")).toHaveCount(1);
    await upright(page).first().evaluate((el) => el.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, pointerId: 1 })));
    await expect(page.locator("body[data-pane-resizing]")).toHaveCount(0);
    expect(await page.evaluate(() => document.body.style.cursor)).toBe("");
    await page.mouse.up();
  });
  test("a second drag starts from where the first one ended", async ({ page, baseURL }) => {
    await twoByTwo(page, baseURL);
    const before = await boxes(page);
    await drag(page, await crossing(page), 90, 60);
    await drag(page, await crossing(page), 30, 20);
    const after = await boxes(page);
    expect(Math.abs(after[0].width - before[0].width - 120)).toBeLessThanOrEqual(3);
    expect(Math.abs(after[0].height - before[0].height - 80)).toBeLessThanOrEqual(3);
    expect(Math.abs(before[3].width - after[3].width - 120)).toBeLessThanOrEqual(3);
    expect(Math.abs(before[3].height - after[3].height - 80)).toBeLessThanOrEqual(3);
  });

  test("one drag of a crossing saves the layout once", async ({ page, baseURL }) => {
    await twoByTwo(page, baseURL);
    await page.evaluate((prefix) => {
      globalThis.__layoutSaves = 0;
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function count(key, value) {
        if (String(key).startsWith(prefix)) globalThis.__layoutSaves += 1;
        return setItem.call(this, key, value);
      };
    }, LAYOUT_KEY);
    await drag(page, await crossing(page), 90, 60);
    await expect.poll(() => page.evaluate(() => globalThis.__layoutSaves)).toBe(1);
  });

  test("a pane closed while its divider is held ends the drag: no flag, no cursor, no further size, a valid saved layout", async ({ page, baseURL }) => {
    await twoByTwo(page, baseURL);
    await panes(page).first().locator("[data-tab-id]").first().click();
    // Grab the left column's own divider by its end at the crossing, then close a pane of that column.
    const at = await crossing(page);
    await page.mouse.move(at.x - 5, at.y);
    await expect(marked(page)).toHaveCount(3);
    await page.mouse.down();
    await page.mouse.move(at.x + 35, at.y + 30, { steps: 4 });
    await expect(page.locator("body[data-pane-resizing]")).toHaveCount(1);
    await runByKeyboard(page, "Close pane");
    await expect(panes(page)).toHaveCount(3);
    await expect(page.locator("body[data-pane-resizing]")).toHaveCount(0);
    expect(await page.evaluate(() => document.body.style.cursor)).toBe("");
    await expect(marked(page)).toHaveCount(0);
    const writes = await page.evaluate(() => new Promise((resolve) => {
      let count = 0;
      const observer = new MutationObserver((records) => { count += records.length; });
      observer.observe(document.querySelector("[data-osio-pane-grid]"), { attributes: true, attributeFilter: ["style"], subtree: true });
      let frames = 0;
      const tick = () => {
        frames += 1;
        if (frames < 10) return requestAnimationFrame(tick);
        observer.disconnect();
        resolve(count);
      };
      requestAnimationFrame(tick);
    }));
    expect(writes).toBe(0);
    await page.mouse.up();
    expect(await savedSizesAreValid(page)).toBe(true);
  });

  test("no mark and no bead is left behind by a closed pane or by a tab that starts to be dragged", async ({ page, baseURL }) => {
    await twoByTwo(page, baseURL);
    const at = await crossing(page);
    await page.mouse.move(at.x, at.y);
    await expect(marked(page)).toHaveCount(3);
    await expect(visibleBeads(page)).toHaveCount(1);
    // Caveat: the dragstart is dispatched by hand, as in tabDragMotion.spec.mjs.
    await page.locator("[data-tab-id]").first().evaluate((tab) => {
      tab.dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: new DataTransfer() }));
    });
    await expect(marked(page)).toHaveCount(0);
    await expect(visibleBeads(page)).toHaveCount(0);
    await page.locator("[data-tab-id]").first().evaluate((tab) => {
      tab.dispatchEvent(new DragEvent("dragend", { bubbles: true, dataTransfer: new DataTransfer() }));
    });

    await page.mouse.move(at.x, at.y - 1);
    await expect(marked(page)).toHaveCount(3);
    await runByKeyboard(page, "Close pane");
    await expect(panes(page)).toHaveCount(3);
    await expect(marked(page)).toHaveCount(0);
    await expect(visibleBeads(page)).toHaveCount(0);
  });

  test("a pointer wiggling on a crossing looks the dividers up at most once a frame", async ({ page, baseURL }) => {
    await twoByTwo(page, baseURL);
    const at = await crossing(page);
    await page.mouse.move(at.x, at.y);
    await expect(marked(page)).toHaveCount(3);
    await page.evaluate(() => {
      const probe = { reads: 0, frames: 0, on: true };
      const read = Element.prototype.getBoundingClientRect;
      Element.prototype.getBoundingClientRect = function counted() {
        if (probe.on && this.matches?.("[data-pane-splitter]")) probe.reads += 1;
        return read.call(this);
      };
      const tick = () => { if (!probe.on) return; probe.frames += 1; requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
      globalThis.__lookupProbe = probe;
    });
    for (let index = 0; index < 240; index += 1) await page.mouse.move(at.x + (index % 3) - 1, at.y + (index % 2));
    const probe = await page.evaluate(() => { globalThis.__lookupProbe.on = false; return globalThis.__lookupProbe; });
    // One lookup reads the three dividers of the grid, then the three it marks.
    expect(probe.reads).toBeGreaterThan(0);
    expect(probe.reads).toBeLessThanOrEqual((probe.frames + 1) * 6);
  });
});
