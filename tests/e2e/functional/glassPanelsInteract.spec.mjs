// Glass panels — selectable, fast, never overlapping, closed by any outside click (owner report
// 2026-12-15, installed 0.6.75, liquid-glass on). A board with a menu, a dropdown, a popover and a
// dialog, each in the library's popup glass and in plain CSS: every row takes a click on the first
// try and runs its action; a pointer-down anywhere outside closes the panel and Escape returns
// focus to the trigger; opening one panel of the layer closes the other.
//
// Caveat: headless Chromium draws WebGL2 in software; "drawn" is a surface canvas with a size.

import { expect, test } from "@playwright/test";

import { openLiquidGlass } from "../support/glassButton.mjs";
import { setAttrs } from "../support/surfaceProbes.mjs";

const board = (page) => page.locator("[data-panels-board]");
const trigger = (page, kind) => {
  if (kind === "dropdown") return page.getByRole("combobox", { name: "Panel dropdown" });
  if (kind === "menu") return page.getByRole("button", { name: "Panel menu", exact: true });
  return page.locator(`[data-panel-trigger="${kind}"]`);
};
const menuPanel = (page) => board(page).locator('[role="menu"]');
const dropdownList = (page) => page.getByRole("listbox");
const popoverPanel = (page) => page.locator("[data-osio-popover]");
const dialogPanel = (page) => page.getByRole("dialog", { name: "Panel dialog" });
const panelOf = { menu: menuPanel, dropdown: dropdownList, popover: popoverPanel, dialog: dialogPanel };
const rowOf = {
  menu: (page) => page.getByRole("menuitem", { name: "Run menu action" }),
  dropdown: (page) => page.getByRole("option", { name: "Express" }),
  popover: (page) => page.locator("[data-pop-action]"),
  dialog: (page) => page.locator("[data-dialog-action]"),
};
const count = (page, kind) => board(page).getAttribute(`data-${kind}-count`).then((value) => Number(value ?? "0"));

async function mount(page) {
  const module = await page.evaluateHandle(() => import("/tests/e2e/support/mountGlassPanels.tsx"));
  await module.evaluate((loaded) => {
    globalThis.__unmountPanels?.();
    globalThis.__unmountPanels = loaded.mountGlassPanels();
  });
}

async function wear(page, look) {
  await setAttrs(page, { glassControls: look === "glass" ? "refracting" : "plain" });
  await page.waitForTimeout(200);
}

/** Opens a panel by a real pointer click on its trigger. */
async function open(page, kind) {
  await trigger(page, kind).click();
  await expect(panelOf[kind](page)).toBeVisible();
}

/** A pointer-down on empty page body, far from every panel and trigger. */
const clickOutside = (page) => page.mouse.click(1280, 820);

for (const look of ["glass", "css"]) {
  test.describe(`panels in ${look}`, () => {
    test.beforeEach(async ({ page, baseURL }) => {
      await openLiquidGlass(page, baseURL);
      await wear(page, look);
      await mount(page);
    });

    test("every row takes a click on the first try and runs its action", async ({ page }) => {
      for (const kind of ["menu", "dropdown", "popover", "dialog"]) {
        await open(page, kind);
        const before = await count(page, kind);
        // No settle wait: the row must take the click while the glass is still opening.
        await rowOf[kind](page).click({ timeout: 3000 });
        await expect.poll(() => count(page, kind), { timeout: 3000 }).toBe(before + 1);
        await expect(panelOf[kind](page)).toHaveCount(0, { timeout: 2000 });
      }
    });

    test("a pointer-down outside closes the panel; Escape closes it and returns focus", async ({ page }) => {
      for (const kind of ["menu", "dropdown", "popover", "dialog"]) {
        await open(page, kind);
        await clickOutside(page);
        await expect(panelOf[kind](page)).toHaveCount(0, { timeout: 2000 });

        await open(page, kind);
        await page.keyboard.press("Escape");
        await expect(panelOf[kind](page)).toHaveCount(0, { timeout: 2000 });
        if (kind !== "dialog") await expect(trigger(page, kind)).toBeFocused();
      }
    });

    test("a pointer-down on page content that stops propagation still closes the panel", async ({ page }) => {
      // Blocks and the canvas stop pointerdown propagation (pointerBlockDrag, useCanvasPointer);
      // an outside-click handler that listens on the bubble never hears those presses.
      await page.evaluate(() => {
        const target = document.createElement("div");
        target.dataset.paneContent = "";
        target.style.cssText = "position:fixed;left:1200px;top:700px;width:140px;height:90px;z-index:5;background:var(--osio-bg-surface)";
        target.addEventListener("pointerdown", (event) => event.stopPropagation());
        document.body.append(target);
      });
      for (const kind of ["menu", "dropdown", "popover"]) {
        await open(page, kind);
        await page.locator("[data-pane-content]").click();
        await expect(panelOf[kind](page)).toHaveCount(0, { timeout: 2000 });
      }
    });

    test("opening one panel of the layer closes the other (no overlap)", async ({ page }) => {
      await open(page, "menu");
      await expect(menuPanel(page)).toHaveCount(1);
      await trigger(page, "popover").click();
      await expect(popoverPanel(page)).toBeVisible();
      await expect(menuPanel(page)).toHaveCount(0, { timeout: 2000 });
      await expect(page.locator("[data-glass-popup][data-open]")).toHaveCount(look === "glass" ? 1 : 0);
    });
  });
}
