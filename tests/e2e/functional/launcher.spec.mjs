/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher.spec.mjs                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The L1 launcher (launcher ruling LC2, LC4, LC5, LC6, LC8, LC10): the top-bar field grown in
// place (ADR 0012) on the kit Modal whose input exists before its list chunk does. The a11y half of LC5
// (axe, light and dark) lives in a11yAudit.spec.mjs; the zen chord (LC3) in its own specs.

import { expect, test } from "@playwright/test";

import { activateFirstEditor, clearAndTypePageTitle, editorText, openFreshPage } from "../../browser/core/app.mjs";
import { launcherInput, launcherTrigger, openLauncher } from "../support/launcher.mjs";
import { untilAnimationsSettle } from "../support/layoutProbe.mjs";
import { setAttrs } from "../support/surfaceProbes.mjs";

const dialog = (page) => page.getByRole("dialog", { name: "Search" });
const options = (page) => page.getByRole("listbox", { name: "Results" }).getByRole("option");

/** A fresh page whose body holds "hello" with the caret after "hel". */
async function editorWithCaret(page, baseURL) {
  await openFreshPage(page, baseURL);
  const editor = await activateFirstEditor(page);
  await page.keyboard.type("hello");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  return editor;
}

test.describe("launcher overlay", () => {
  test("LC2: keys typed while the list chunk loads go into the query, not the page", async ({ page, baseURL }) => {
    let release;
    const held = new Promise((resolve) => { release = resolve; });
    // Holds the list chunk (dev module or built asset) until 500 ms after Control+k.
    await page.route("**/LauncherResults*", async (route) => { await held; await route.fallback(); });
    const editor = await editorWithCaret(page, baseURL);
    await page.keyboard.press("Control+k");
    await page.keyboard.type("drk");
    await expect(page.getByRole("listbox", { name: "Results" })).toHaveCount(0);
    setTimeout(release, 500);
    await expect(launcherInput(page)).toHaveValue("drk");
    expect(await editorText(editor)).toBe("hello");
    await expect(page.getByRole("listbox", { name: "Results" })).toBeVisible();
  });

  test("LC2: Enter pressed before the list chunk mounts runs the first row once it does", async ({ page, baseURL }) => {
    await page.route("**/LauncherResults*", async (route) => { await new Promise((resolve) => setTimeout(resolve, 500)); await route.fallback(); });
    await openFreshPage(page, baseURL);
    await page.keyboard.press("Control+k");
    await page.keyboard.type(":");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("listbox", { name: "Results" })).toBeVisible();
    await expect(launcherInput(page)).toHaveValue(":Theme ");
    await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
  });

  test("LC4: the input stays put with 0, 1 and many results", async ({ page, baseURL }) => {
    // 600 px tall: 60vh is 360 px, so the command list (">") overflows its cap on any build.
    await page.setViewportSize({ width: 1280, height: 600 });
    await openFreshPage(page, baseURL);
    await clearAndTypePageTitle(page, "Quokkaland");
    const input = await openLauncher(page);
    const yWith = async (query, count) => {
      await input.fill(query);
      await count(options(page));
      return (await input.boundingBox()).y;
    };
    // Since L5 typed text always ends with the fallback rows, so "none" is no ranked row
    // (Ask Binocle leads) and "one" is the page row leading them.
    const none = await yWith("zzqqxxvv", (rows) => expect(rows.first()).toHaveAccessibleName(/^Ask Binocle/));
    const one = await yWith("Quokkaland", (rows) => expect(rows.first()).toHaveAccessibleName(/^Quokkaland/));
    const overflows = (list) => list.evaluate((element) => element.scrollHeight > element.clientHeight);
    const many = await yWith(">", () => expect.poll(() => overflows(page.getByRole("listbox", { name: "Results" }))).toBe(true));
    expect(one).toBeCloseTo(none, 0);
    expect(many).toBeCloseTo(none, 0);
  });

  test("LC5: one named combobox in a labelled dialog; the trigger declares its popup and key", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    await expect(launcherTrigger(page)).toHaveAttribute("aria-haspopup", "dialog");
    await expect(launcherTrigger(page)).toHaveAttribute("aria-keyshortcuts", /Control\+K/);
    await openLauncher(page);
    await page.keyboard.type("p");
    await expect(dialog(page)).toHaveAttribute("aria-modal", "true");
    await expect(launcherInput(page)).toHaveAttribute("aria-label", "Search");
    await expect(page.getByRole("combobox", { name: "Search pages or run a command" })).toHaveCount(1);
    await expect(dialog(page).getByRole("combobox")).toHaveCount(1);
  });

  test("LC5: section headers are not options and option ids are keyed by result id", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    await openLauncher(page);
    // Whitespace expands the bar and still ranks the fresh page as Recent.
    await page.keyboard.press("Space");
    await expect(page.getByRole("listbox", { name: "Results" }).getByText("Recent", { exact: true })).toBeVisible();
    await expect(options(page).filter({ hasText: /^Recent$/ })).toHaveCount(0);
    await expect(options(page).first()).toHaveAttribute("id", /^osio-topbar-option-/);
  });

  test("LC5: closing returns focus and caret to the editor that had them", async ({ page, baseURL }) => {
    const editor = await editorWithCaret(page, baseURL);
    await page.keyboard.press("Control+k");
    await expect(launcherInput(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await page.keyboard.type("X");
    await expect.poll(() => editorText(editor)).toBe("helXlo");
  });

  test("LC6: Escape closes and so does a backdrop click", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    await openLauncher(page);
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await openLauncher(page);
    await page.keyboard.type("p");
    await expect(page.getByRole("listbox", { name: "Results" })).toBeVisible();
    const { height } = page.viewportSize();
    await page.mouse.click(8, height - 8);
    await expect(dialog(page)).toBeHidden();
  });

  test("LC10: the field grows in place and shrinks back instantly under reduced motion", async ({ page, baseURL }) => {
    const props = (selector) => page.evaluate((sel) => document.querySelector(sel)?.getAnimations()
      .flatMap((a) => a.effect.getKeyframes().flatMap((frame) => Object.keys(frame))) ?? [], selector);
    const shell = page.locator(".osio-launcher-shell");
    await openFreshPage(page, baseURL);
    // ADR 0012's clip and shell are Painted's; Refracting grows the launcher in the glass (glassLauncher.spec).
    await setAttrs(page, { glassControls: "plain" });
    // Slowed 20x: the grow is still running when it is read (at full speed a slow CI
    // runner reached the read after it finished and saw no animation at all), and the
    // close is still running when the reopen interrupts it (CI is Chromium-only).
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Animation.enable");
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.05 });
    await openLauncher(page);
    await page.keyboard.type(">");
    expect(await props(".osio-launcher-panel")).toContain("clipPath");
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
    await untilAnimationsSettle(page);
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.05 });
    await page.keyboard.press("Escape");
    await expect(shell).toHaveAttribute("aria-hidden", "true");
    expect(await shell.evaluate((node) => node.inert)).toBe(true);
    await openLauncher(page);
    await page.keyboard.type(">");
    await expect(shell).toHaveCount(0);
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
    await page.keyboard.press("Escape");
    await expect(shell).toHaveCount(0);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.05 });
    await openLauncher(page);
    await page.keyboard.type(">");
    await expect(page.getByRole("listbox", { name: "Results" })).toBeVisible();
    expect(await props(".osio-launcher-panel")).toEqual([]);
    expect(await props("[data-launcher-list]")).not.toContain("opacity");
    await page.keyboard.press("Escape");
    await expect(shell).toHaveCount(0);
  });
});

test.describe("launcher on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("LC8: the Search tab shows the list inline, with no modal and no body lock", async ({ page, baseURL }) => {
    await page.goto(baseURL, { waitUntil: "domcontentloaded" });
    await page.getByRole("navigation", { name: "Primary" }).getByRole("button", { name: "Search" }).tap();
    await launcherInput(page).tap();
    await expect(page.getByRole("listbox", { name: "Results" })).toBeVisible();
    await expect(page.locator('[aria-modal="true"]')).toHaveCount(0);
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe("hidden");
  });
});
