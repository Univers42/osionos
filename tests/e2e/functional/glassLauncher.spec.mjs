// Glass kit 4, K4-1b (devil 2026-12-14): the launcher is one glass body with the header pill:
// the pill's glass grows into the dialog and goes back into it. G4-13: the dialog stops being
// modal and gives focus back as the close starts; a key moves it as a pointer does (P10). G4-14: ⌘K while it closes keeps the same
// dialog (no remount) and the first key typed. G4-15: at the pill's centre, nothing of a backdrop.
//
// Caveat: headless Chromium draws WebGL2 in software; "drawn" is a surface canvas with a size.

import { expect, test } from "@playwright/test";

import { openLiquidGlass } from "../support/glassButton.mjs";
import { launcherInput, launcherTrigger } from "../support/launcher.mjs";

const dialog = (page) => page.locator('.osio-launcher-panel[role="dialog"]');

test("the launcher grows out of the pill's glass, closes into it, and a chord while closing keeps it (G4-13..G4-15)", async ({ page, baseURL }) => {
  await openLiquidGlass(page, baseURL);
  await expect(page.locator("html")).toHaveAttribute("data-glass-controls", "refracting");
  await launcherTrigger(page).click();
  for (const at of [60, 140, 260]) {
    await page.waitForTimeout(at === 60 ? 60 : at === 140 ? 80 : 120);
    await page.screenshot({ path: `test-results/glass-launcher-${at}ms.png`, clip: { x: 300, y: 0, width: 840, height: 320 } });
  }
  await expect(launcherInput(page)).toBeFocused();
  await expect(dialog(page)).toHaveAttribute("data-glass-popup", "");
  await expect(dialog(page)).toHaveAttribute("data-open", "");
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
      }
      if (!node.isConnected && !state.gone) state.gone = performance.now();
    });
    seen.observe(document.body, { subtree: true, childList: true, attributes: true });
  });
  await page.mouse.click(700, 640);
  await expect.poll(() => page.evaluate(() => globalThis.__closing.hidden)).toBe(true);
  const closing = await page.evaluate(() => globalThis.__closing);
  expect(closing.modal, "not modal from the first frame of the close").toBe(false);
  await page.keyboard.press("ControlOrMeta+k");
  await page.keyboard.type("n");
  await expect(launcherInput(page)).toBeFocused();
  await expect(launcherInput(page)).toHaveValue("n");
  expect(await dialog(page).evaluate((node) => node === globalThis.__launcherNode), "the same dialog, not a remount").toBe(true);

  // The first Escape clears the query (LC6), the second closes.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(dialog(page), "Escape plays the glass back into the pill (P10)").toHaveAttribute("data-ending-style", "");
  await expect(dialog(page)).toHaveCount(0, { timeout: 1000 });
});
