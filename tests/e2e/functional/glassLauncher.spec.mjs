// Glass kit 4, K4-1b (devil 2026-12-14; ADR 0013 as amended 2026-12-15): the launcher is the
// library's Select: the input lies on the header pill and the list swells out under it. G4-13: the dialog stops being
// modal and gives focus back as the close starts; a key moves it as a pointer does (P10). G4-14: ⌘K while it closes keeps the same
// dialog (no remount) and the first key typed. G4-15: at the pill's centre, nothing of a backdrop.
//
// Caveat: headless Chromium draws WebGL2 in software; "drawn" is a surface canvas with a size.

import { expect, test } from "@playwright/test";

import { openLiquidGlass } from "../support/glassButton.mjs";
import { launcherInput, launcherTrigger } from "../support/launcher.mjs";

const dialog = (page) => page.locator('.osio-launcher-panel[role="dialog"]');

test("the launcher swells out of the pill's glass, closes into it, and a chord while closing keeps it (G4-13..G4-15)", async ({ page, baseURL }) => {
  await openLiquidGlass(page, baseURL);
  await expect(page.locator("html")).toHaveAttribute("data-glass-controls", "refracting");
  await launcherTrigger(page).click();
  await expect(launcherInput(page)).toBeFocused();
  await expect(launcherTrigger(page)).not.toHaveAttribute("data-glass-anchor", "");
  await expect(dialog(page)).not.toHaveAttribute("data-glass-popup", "");
  await page.keyboard.type("p");
  for (const at of [60, 140, 260]) {
    await page.waitForTimeout(at === 60 ? 60 : at === 140 ? 80 : 120);
    await page.screenshot({ path: `test-results/glass-launcher-${at}ms.png`, clip: { x: 300, y: 0, width: 840, height: 320 } });
  }
  await expect(launcherInput(page)).toBeFocused();
  await expect(dialog(page)).toHaveAttribute("data-glass-popup", "");
  await expect(dialog(page)).toHaveAttribute("data-open", "");
  await expect(dialog(page).locator("[data-glass-list]")).toHaveAttribute("data-glass-still", "");
  await expect(launcherTrigger(page)).toHaveAttribute("data-glass-anchor", "");
  await expect.poll(() => dialog(page).evaluate((node) => [...node.querySelectorAll(":scope > canvas")].some((canvas) => canvas.width > 0))).toBe(true);
  const pill = await launcherTrigger(page).boundingBox();
  const atPill = await page.evaluate(({ x, y }) => {
    const hit = document.elementFromPoint(x, y);
    return hit?.closest('[role="dialog"], [data-testid="launcher-trigger"]') ? "launcher" : hit?.tagName ?? "none";
  }, { x: pill.x + pill.width / 2, y: pill.y + pill.height / 2 });
  expect(atPill, "the pill's centre is the launcher, not a backdrop").toBe("launcher");
  await page.waitForTimeout(700);
  await page.screenshot({ path: "test-results/glass-launcher-open.png", clip: { x: 300, y: 0, width: 840, height: 480 } });

  await dialog(page).evaluate((node) => {
    globalThis.__launcherNode = node;
    globalThis.__closing = { hidden: false, modal: true, at: 0, gone: 0 };
    const seen = new MutationObserver(() => {
      const state = globalThis.__closing;
      if (node.getAttribute("aria-hidden") === "true" && !state.hidden) {
        Object.assign(state, { hidden: true, modal: node.hasAttribute("aria-modal"), at: performance.now() });
        // The chord lands in the first frame of the close. Pressed from the test it could arrive
        // only after the close: software GL holds the main thread ~55 ms a frame while the glass moves.
        document.querySelector('[data-testid="launcher-trigger"]').dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }));
      }
      if (!node.isConnected && !state.gone) state.gone = performance.now();
    });
    seen.observe(document.body, { subtree: true, childList: true, attributes: true });
  });
  await page.mouse.click(700, 640);
  await expect.poll(() => page.evaluate(() => globalThis.__closing.hidden)).toBe(true);
  const closing = await page.evaluate(() => globalThis.__closing);
  expect(closing.modal, "not modal from the first frame of the close").toBe(false);
  await page.keyboard.type("n");
  await expect(launcherInput(page)).toBeFocused();
  await expect(launcherInput(page)).toHaveValue("n");
  expect(await dialog(page).evaluate((node) => node === globalThis.__launcherNode), "the same dialog, not a remount").toBe(true);

  // The first Escape clears the query (LC6), the second closes.
  // Watched, not polled: under software GL the whole close can end between two polls.
  await dialog(page).evaluate((node) => {
    globalThis.__keyClose = { ending: false, gone: false };
    const seen = new MutationObserver(() => {
      if (node.hasAttribute("data-ending-style")) globalThis.__keyClose.ending = true;
      if (!node.isConnected) { globalThis.__keyClose.gone = true; seen.disconnect(); }
    });
    seen.observe(document.body, { subtree: true, childList: true, attributes: true });
  });
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => globalThis.__keyClose.gone)).toBe(true);
  expect(await page.evaluate(() => globalThis.__keyClose.ending), "Escape plays the glass back into the pill (P10)").toBe(true);
});
