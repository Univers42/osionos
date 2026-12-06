/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   pageTitle.spec.mjs                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/13 15:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/13 15:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The page title is a <textarea> that grows with its text. Two things went wrong
// with it: it measured itself only when its text changed, so a narrower window
// wrapped it onto more lines and the extra ones were clipped; and a click into
// it painted the keyboard-focus box, because a text field always matches
// :focus-visible. Its caret is its focus indicator, like the blocks'.

import { expect, test } from "@playwright/test";

import { clearAndTypePageTitle, getEditors, openFreshPage, pageTitleEditor, shown } from "../../browser/core/app.mjs";
import { launcherTrigger } from "../support/launcher.mjs";

const LONG_TITLE = "A long page title that keeps going well past the first line of a phone screen";

const clipped = (title) => title.evaluate((el) => el.scrollHeight - el.clientHeight);

test.describe("page title", () => {
  test("a window resized narrower re-measures the title, so no line is clipped", async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openFreshPage(page, baseURL);
    await clearAndTypePageTitle(page, LONG_TITLE);
    const title = pageTitleEditor(page);
    expect(await clipped(title)).toBe(0);
    const wide = (await title.boundingBox()).height;

    await page.setViewportSize({ width: 390, height: 844 });
    // Across the phone breakpoint the title can briefly have no box (null seen at :43, pass 2); poll on.
    await expect.poll(async () => (await title.boundingBox())?.height).toBeGreaterThan(wide);
    expect(await clipped(title)).toBe(0);

    await page.setViewportSize({ width: 1440, height: 900 });
    await expect.poll(async () => (await title.boundingBox())?.height).toBeLessThanOrEqual(wide + 1);
    expect(await clipped(title)).toBe(0);
  });

  // The wave-2 fix re-measures on a width change only; a font-size change keeps
  // the textarea's box, so the observer never fires and the text was clipped.
  test("toggling Small text off re-measures the title, so no line is clipped", async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openFreshPage(page, baseURL);
    await page.getByRole("button", { name: "Open page configuration" }).click();
    await page.getByTestId("page-menu-appearance").click();
    await page.getByRole("button", { name: /Small text/ }).click();
    await shown(page, ".osionos-page--small-text").waitFor();
    await clearAndTypePageTitle(page, LONG_TITLE.repeat(2));
    const title = pageTitleEditor(page);
    expect(await clipped(title)).toBe(0);
    const small = (await title.boundingBox()).height;

    await page.getByRole("button", { name: "Open page configuration" }).click();
    await page.getByTestId("page-menu-appearance").click();
    await page.getByRole("button", { name: /Small text/ }).click();
    await shown(page, ".osionos-page--small-text").waitFor({ state: "detached" });
    await expect.poll(async () => (await title.boundingBox())?.height).toBeGreaterThan(small);
    expect(await clipped(title)).toBe(0);
  });

  // The toolbar's four buttons wrap on a phone; a fixed height left the second
  // row painted over the first line of the title.
  test("on a phone the header controls never overlap the title", async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openFreshPage(page, baseURL);
    await clearAndTypePageTitle(page, LONG_TITLE);
    await page.setViewportSize({ width: 390, height: 844 });
    const title = pageTitleEditor(page);
    await title.hover();
    const controls = shown(page, ".osionos-page-toolbar-btn");
    expect(await controls.count()).toBeGreaterThan(2);
    await expect(controls.first()).toBeVisible();
    const titleBox = await title.boundingBox();
    for (const control of await controls.all()) {
      const box = await control.boundingBox();
      const overlaps = box.x < titleBox.x + titleBox.width && box.x + box.width > titleBox.x && box.y < titleBox.y + titleBox.height && box.y + box.height > titleBox.y;
      expect(overlaps, `${await control.innerText()} overlaps the title`).toBe(false);
    }
  });

  // #162: a long title wanted a second line, and every Enter left the title.
  test("Shift+Enter adds a line to the title, and Enter still moves to the page", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    await clearAndTypePageTitle(page, "First line");
    const title = pageTitleEditor(page);
    await page.keyboard.press("Shift+Enter");
    await page.keyboard.type("second line");
    await expect(title).toHaveValue("First line\nsecond line");
    await expect(title).toBeFocused();
    expect(await clipped(title)).toBe(0);
    await title.screenshot({ path: test.info().outputPath("title-two-lines.png"), animations: "disabled" });

    await page.keyboard.press("Enter");
    await expect(title).not.toBeFocused();
    await expect(title).toHaveValue("First line\nsecond line");
  });

  // A key typed right after Enter reaches the body in order: on an empty page the body is
  // created by the handoff itself, and the first key used to land before the caret was placed
  // (launcherViews "Preview": body "q preview body lineZ").
  test("keys typed straight after Enter in the title land in the body, in order", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    await clearAndTypePageTitle(page, "Zq handoff");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Zq handoff body line");
    await expect(pageTitleEditor(page)).toHaveValue("Zq handoff");
    await expect(getEditors(page).first()).toHaveText("Zq handoff body line");
  });

  test("clicking into the title paints no focus box, and a regular input keeps its ring", async ({ page, baseURL }) => {
    await openFreshPage(page, baseURL);
    const title = pageTitleEditor(page);
    await title.click();
    await expect(title).toBeFocused();
    expect(await title.evaluate((el) => ({ shadow: getComputedStyle(el).boxShadow, outline: getComputedStyle(el).outlineStyle }))).toEqual({
      shadow: "none",
      outline: "none",
    });

    // The top-bar field became the launcher trigger in L1; its combobox carries aria-activedescendant,
    // which global.css exempts by design (the active option shows focus), so the trigger is checked.
    const search = launcherTrigger(page);
    await page.keyboard.press("Tab");
    await search.focus();
    const ring = await search.evaluate((el) => ({ shadow: getComputedStyle(el).boxShadow, outline: getComputedStyle(el).outlineStyle }));
    expect(ring.shadow !== "none" || ring.outline !== "none").toBe(true);
  });
});
