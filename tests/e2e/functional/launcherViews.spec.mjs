/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcherViews.spec.mjs                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// L4: views pushed inside the launcher (ruling LC6, LC18).

import { expect, test } from "@playwright/test";

import { clearAndTypePageTitle, openFreshPage, pageTitleEditor } from "../../browser/core/app.mjs";
import { launcherInput, openLauncher } from "../support/launcher.mjs";

const results = (page) => page.getByRole("listbox", { name: "Results" });
const actionList = (page, title) => page.getByRole("listbox", { name: `Actions for ${title}` });
const dialog = (page) => page.getByRole("dialog").filter({ has: page.getByRole("button", { name: "Back" }) });
const liveRegion = (page, text) => page.locator('[aria-live="polite"]', { hasText: text });

/** Opens the launcher on `title`'s row and its action panel. */
async function openActions(page, title) {
  const input = await openLauncher(page);
  await input.fill(title);
  await expect(results(page).getByRole("option").first()).toHaveAccessibleName(new RegExp(`^${title}`));
  await input.press("Control+k");
  await expect(actionList(page, title)).toBeVisible();
}

/** Runs the launcher command matching `text` (the first row). */
async function runCommand(page, text) {
  const input = await openLauncher(page);
  await input.fill(text);
  await expect(results(page).getByRole("option").first()).toContainText(text);
  await input.press("Enter");
}

test("a refine push keeps each view's query; Backspace pops only from an empty caret-0 input", async ({ page, baseURL }) => {
  await openFreshPage(page, baseURL);
  const input = await openLauncher(page);
  await input.fill(":");
  await expect(results(page).getByRole("option").first()).toContainText("Theme");
  await input.press("Enter");
  await expect(input).toHaveValue(":Theme ");
  await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
  await expect(liveRegion(page, "Theme")).toBeAttached();
  await input.fill("x");
  await input.press("Backspace");
  await expect(input).toHaveValue("");
  await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
  await input.press("Backspace");
  await expect(page.getByRole("button", { name: "Back" })).toBeHidden();
  await expect(input).toHaveValue(":");
  await expect(liveRegion(page, "Back to Search")).toBeAttached();
});

test("LC6: Escape closes the panel, then pops the view, then closes the launcher", async ({ page, baseURL }) => {
  await openFreshPage(page, baseURL);
  const input = await openLauncher(page);
  await input.fill(":");
  await input.press("Enter");
  await expect(input).toHaveValue(":Theme ");
  await input.fill(":Theme dark");
  await expect(results(page).getByRole("option").first()).toContainText("Dark");
  await input.press("Control+k");
  const panel = page.getByRole("listbox", { name: /^Actions for/ });
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Back" })).toBeHidden();
  await expect(input).toHaveValue(":");
  await page.keyboard.press("Escape");
  await expect(launcherInput(page)).toBeHidden();
});

test("Rename opens as a pushed view, announced, and renames the page", async ({ page, baseURL }) => {
  const title = "Zq view rename";
  await openFreshPage(page, baseURL);
  await clearAndTypePageTitle(page, title);
  await openActions(page, title);
  await page.keyboard.type("rename");
  await page.keyboard.press("Enter");
  const name = page.getByRole("textbox", { name: "New page name" });
  await expect(name).toBeFocused();
  await expect(liveRegion(page, `Rename ${title}`)).toBeAttached();
  await page.keyboard.press("Escape");
  await expect(name).toBeHidden();
  await expect(launcherInput(page)).toHaveValue(title);
  await openActions(page, title);
  await page.keyboard.type("rename");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Zq view renamed");
  await page.keyboard.press("Enter");
  await expect(launcherInput(page)).toBeHidden();
  await expect(pageTitleEditor(page)).toHaveValue("Zq view renamed");
});

test("Create page… creates a page under the chosen location and opens it", async ({ page, baseURL }) => {
  const parent = "Zq view parent";
  await openFreshPage(page, baseURL);
  await clearAndTypePageTitle(page, parent);
  await runCommand(page, "Create page…");
  const field = dialog(page).getByRole("textbox", { name: "Page title" });
  await expect(field).toBeFocused();
  await field.fill("Zq view child");
  await dialog(page).getByRole("combobox", { name: "Location" }).selectOption({ label: parent });
  await dialog(page).getByRole("button", { name: "Create" }).click();
  await expect(launcherInput(page)).toBeHidden();
  await expect(pageTitleEditor(page)).toHaveValue("Zq view child");
  await expect.poll(() => page.evaluate(([parentTitle, childTitle]) => {
    const pages = Object.keys(localStorage).filter((key) => key.startsWith("osio:pages:"))
      .flatMap((key) => JSON.parse(localStorage.getItem(key) ?? "[]"));
    const parentPage = pages.find((entry) => entry.title === parentTitle);
    const child = pages.find((entry) => entry.title === childTitle);
    return Boolean(parentPage && child && child.parentPageId === parentPage._id);
  }, [parent, "Zq view child"])).toBe(true);
});

test("Quick capture runs in the bar with its form, not a second modal", async ({ page, baseURL }) => {
  await openFreshPage(page, baseURL);
  await runCommand(page, "Quick capture");
  const note = page.getByPlaceholder("What's on your mind?");
  await expect(note).toBeFocused();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await expect(page.getByRole("dialog").getByRole("button", { name: "Back" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(launcherInput(page)).toBeHidden();
});

test("Preview shows the first blocks read-only and writes nothing", async ({ page, baseURL }) => {
  const title = "Zq view preview";
  await openFreshPage(page, baseURL);
  await clearAndTypePageTitle(page, title);
  await page.keyboard.press("Enter");
  await page.keyboard.type("Zq preview body line");
  await openActions(page, title);
  const writes = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/") && request.method() !== "GET") writes.push(`${request.method()} ${request.url()}`);
  });
  await page.keyboard.type("preview");
  await page.keyboard.press("Enter");
  const region = page.getByRole("region", { name: `Preview of ${title}` });
  await expect(region).toBeFocused();
  await expect(region).toContainText("Zq preview body line");
  await expect(dialog(page).locator("[contenteditable]")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(region).toBeHidden();
  expect(writes).toEqual([]);
});
