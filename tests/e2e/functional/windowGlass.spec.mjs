// The see-through window, as far as a browser shows it (ruling "glass kit 2", 2026-12-14, part
// C): the switch exists only where the desktop app offers it and shows what main answered
// (G2-25, G2-31); with the mark on, the page and the shell let the window through, and each
// plain-surface preference makes them opaque again (G2-26, G2-28); a files frame keeps taking
// edits (G2-29); and no text is left straight on the see-through ground.
//
// Caveat: Chromium on the web build with a stand-in for the desktop bridge. The window itself
// (its vibrancy, the desktop behind it) is macOS only and is never seen here. The text probe
// reads the home screen with one page open, not every screen of the app.

import { expect, test } from "@playwright/test";

import { openFreshPage } from "../../browser/core/app.mjs";
import { placeFrames, reports } from "../support/filesFrames.mjs";
import { cdp } from "../support/glassButton.mjs";
import { openSettings, region } from "../support/settingsHelpers.mjs";
import { clearAttrs, html, parseColor, setAttrs } from "../support/surfaceProbes.mjs";

const ROW = "See-through window";
const PLAIN = [["prefers-reduced-transparency", "reduce"], ["prefers-contrast", "more"], ["forced-colors", "active"]];

/** The desktop bridge as the preload hands it over: main keeps the mode and its answer alone moves <html>'s mark. */
const DESKTOP = (start) => {
  const main = { mode: start, refuses: false, asked: [] };
  const mark = () => (main.mode === "thin" ? document.documentElement.setAttribute("data-window-glass", "thin") : document.documentElement.removeAttribute("data-window-glass"));
  globalThis.__main = main;
  globalThis.osionosDesktop = {
    nativeWindowButtons: true,
    minimize: async () => {},
    toggleMaximize: async () => {},
    close: async () => {},
    windowGlass: {
      supported: true,
      get: async () => main.mode,
      set: async (mode) => {
        main.asked.push(mode);
        if (main.refuses) return { ok: false, mode: main.mode };
        main.mode = mode;
        mark();
        return { ok: true, mode };
      },
    },
  };
  document.addEventListener("DOMContentLoaded", mark);
};

const alphaOf = (locator) => locator.evaluate((el) => getComputedStyle(el).backgroundColor).then((colour) => parseColor(colour).a);
const grounds = async (page) => ({ html: await alphaOf(html(page)), body: await alphaOf(page.locator("body")), shell: await alphaOf(page.locator("[data-osio-shell]")) });

test("on the web there is no see-through window to offer", async ({ page, baseURL }) => {
  await openFreshPage(page, baseURL);
  await openSettings(page, "Appearance");
  await expect(region(page).getByRole("group", { name: "Glass buttons" })).toBeVisible();
  await expect(region(page).getByRole("switch", { name: ROW })).toHaveCount(0);
});

test("in the desktop app the switch shows main's mode, asks main, and keeps main's answer when it refuses (G2-25)", async ({ page, baseURL }) => {
  await page.addInitScript(DESKTOP, "thin");
  await openFreshPage(page, baseURL);
  await openSettings(page, "Appearance");
  const toggle = region(page).getByRole("switch", { name: ROW });
  await expect(toggle, "what main answered at launch").toBeChecked();
  await expect(html(page)).toHaveAttribute("data-window-glass", "thin");

  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await expect(html(page)).not.toHaveAttribute("data-window-glass");
  expect(await page.evaluate(() => globalThis.__main.asked)).toEqual(["off"]);

  await page.evaluate(() => { globalThis.__main.refuses = true; });
  await toggle.click();
  await expect(page.getByText("The window did not change")).toBeVisible();
  await expect(toggle, "main refused: the switch stays where main is").not.toBeChecked();
  await expect(html(page)).not.toHaveAttribute("data-window-glass");
  expect(await page.evaluate(() => globalThis.__main.asked)).toEqual(["off", "thin"]);
});

for (const [look, dress] of [["under Liquid Glass", async () => {}], ["without a material", (page) => clearAttrs(page, ["material"])]]) {
  test(`${look}, the mark opens the page and thins the shell, and each plain-surface preference closes them (G2-26, G2-28)`, async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    await dress(page);
    expect(await grounds(page), "no mark: an opaque page").toEqual({ html: 1, body: 1, shell: 1 });

    await setAttrs(page, { windowGlass: "thin" });
    expect(await grounds(page)).toEqual({ html: 0, body: 0, shell: 0.88 });

    // One session: an override set in one CDP session is not lifted from another.
    const session = await cdp(page);
    for (const [feature, value] of PLAIN) {
      await session.send("Emulation.setEmulatedMedia", { features: [{ name: feature, value }] });
      expect(await grounds(page), feature).toEqual({ html: 1, body: 1, shell: 1 });
      await session.send("Emulation.setEmulatedMedia", { features: [] });
    }
    expect(await grounds(page), "the preferences lifted").toEqual({ html: 0, body: 0, shell: 0.88 });

    await clearAttrs(page, ["windowGlass"]);
    expect(await grounds(page), "the mark gone").toEqual({ html: 1, body: 1, shell: 1 });
  });
}

test("with the window see-through a files frame still takes edits (G2-29)", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openFreshPage(page, baseURL);
  await setAttrs(page, { windowGlass: "thin" });
  const unobscured = await placeFrames(page);
  expect(Object.keys(unobscured).length, "frames placed").toBeGreaterThan(0);
  await expect.poll(() => reports(page), { timeout: 10_000 }).toEqual(unobscured);
});

test("no text is left straight on the see-through ground", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openFreshPage(page, baseURL);
  await setAttrs(page, { windowGlass: "thin" });
  // Caveat: an ancestor counts as a ground of its own when it has any fill, picture or backdrop
  // filter; how opaque that ground is, the contrast model checks (tests/canvas/window-glass.test.ts).
  const bare = await page.evaluate(() => {
    const shell = document.querySelector("[data-osio-shell]");
    const paints = (el) => {
      const style = getComputedStyle(el);
      const alpha = Number((/[,/]\s*([\d.]+)\)$/.exec(style.backgroundColor) ?? [])[1] ?? (style.backgroundColor === "transparent" ? 0 : 1));
      return alpha > 0 || style.backgroundImage !== "none" || style.backdropFilter !== "none";
    };
    const found = [];
    const walker = document.createTreeWalker(shell, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const owner = node.parentElement;
      // A skip link waits off screen, clipped to a pixel, until it is focused.
      const box = owner.getBoundingClientRect();
      if (!node.data.trim() || box.width <= 1 || box.height <= 1 || !owner.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      let ground = owner;
      while (ground !== shell && !paints(ground)) ground = ground.parentElement;
      if (ground === shell) found.push(node.data.trim().slice(0, 40));
    }
    return found;
  });
  expect(bare).toEqual([]);
});
