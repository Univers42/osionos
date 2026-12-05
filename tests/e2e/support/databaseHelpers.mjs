/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   databaseHelpers.mjs                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/07/07 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/07/07 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Shared harness for inline-database specs: insert a /database block and add
// properties through the real UI (robust to the rename-panel auto-open).

import { expect } from "@playwright/test";

import {
  activateFirstEditor,
  openFreshPage,
  openSlashMenuFromEditor,
  slashCommandEntry,
} from "../../browser/core/app.mjs";

/** The first visible inline database: the kept Home tab can hold a hidden sys:my-tasks block first. */
export const liveInlineDatabase = (page) => page.locator(".osionos-database-block--inline").filter({ visible: true }).first();

export async function insertInlineDatabase(page) {
  await openFreshPage(page, "/");
  const editor = await activateFirstEditor(page);
  await openSlashMenuFromEditor(editor, "/database");
  await slashCommandEntry(page, "Database - Inline").click();
  const block = liveInlineDatabase(page);
  await block.waitFor({ timeout: 15_000 });
  return block;
}

/** Adds a property of the given type-picker label, named `name`. Adding
 *  auto-opens the property config panel to rename (Notion parity) — type the
 *  name, commit, close the panel. */
export async function addPropertyOfType(block, page, typeLabel, name) {
  await block.locator('[aria-label="Add property"]').click();
  await page.getByText(typeLabel, { exact: true }).click();
  const nameBox = page.getByRole("textbox", { name: "Property name" });
  await nameBox.waitFor({ timeout: 5_000 });
  await nameBox.fill(name);
  await nameBox.press("Enter");
  await page.keyboard.press("Escape");
  const panel = page.getByTestId("property-config-panel");
  if ((await panel.count()) > 0) {
    await page.keyboard.press("Escape");
  }
  if ((await panel.count()) > 0) {
    await page.mouse.click(10, 10);
  }
  if ((await panel.count()) > 0) {
    await page.getByRole("textbox", { name: "Page title" }).click();
  }
  await expect(panel).toHaveCount(0);
  await expect(block.locator("th", { hasText: name }).first()).toBeVisible();
}

/** Close the View settings popover (also the Automations screen) from any of its screens. */
export async function closeViewSettings(page) {
  await page.keyboard.press("Escape");
  await expect(page.locator('dialog[aria-label="View settings"]')).toHaveCount(0);
}

/** Spreadsheet edit: click selects, Enter opens the inline editor. */
export async function fillCell(page, block, row, col, value) {
  const cell = block.locator("tbody tr").nth(row).locator("td").nth(col);
  await cell.click();
  await page.keyboard.press("Enter");
  const editor = cell.locator("input, textarea").first();
  await editor.waitFor({ state: "visible", timeout: 10_000 });
  await editor.fill(value);
  await page.keyboard.press("Enter");
}

/** An inline table whose rows carry `names` in the Name column, at 1440 wide. */
export async function insertNamedTable(page, names) {
  await page.setViewportSize({ width: 1440, height: 900 });
  const block = await insertInlineDatabase(page);
  await expect(block.getByText("Untitled Database").first()).toBeVisible({ timeout: 15_000 });
  for (let i = 1; i < names.length; i++) await block.getByRole("button", { name: "New", exact: true }).last().click();
  for (const [row, name] of names.entries()) await fillCell(page, block, row, 0, name);
  return block;
}

/** The table's data rows: every body row but the trailing "New" row. */
export const dataRows = (block) =>
  block.locator("tbody tr").filter({ has: block.page().locator("td") }).filter({ hasNotText: /^\s*New\s*$/ });

/** Whether the element paints a focus frame (an outline or a ring shadow). */
export function hasFrame(locator) {
  return locator.evaluate((node) => {
    const cs = getComputedStyle(node);
    return (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== "none";
  });
}

export async function addTextProperty(block, page, name = "Notes") {
  await addPropertyOfType(block, page, "Text", name);
}

/** Create a new view of the given type via the portaled "Add a new view" panel
 *  (it renders outside the block, so it must be targeted on `page`). */
export async function addView(block, page, typeLabel) {
  await block.locator('[aria-label="Add view"]').click();
  const panel = page.getByTestId("add-view-panel");
  await panel.waitFor({ timeout: 10_000 });
  await panel.getByRole("button", { name: typeLabel, exact: true }).click();
  await waitForViewSettled(block);
}

/** A view switch slides for ~300 ms with both views in the DOM; a locator
 *  resolved mid-slide can land on the leaving view and detach under it. */
export async function waitForViewSettled(block) {
  await expect(block.locator("[data-view-sliding]")).toHaveCount(0);
}
