/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   blockCreation.mjs                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/04/20 21:29:38 by rstancu           #+#    #+#             */
/*   Updated: 2026/05/05 15:08:41 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { expect } from "@playwright/test";

import {
  activateFirstEditor,
  blockLocatorForEditor,
  editorText,
  getCodeTextareas,
  openFreshPage,
  openSlashMenuFromEditor,
  selectSlashMenuEntry,
  slashCommandEntry,
  slashMenu,
  shown,
} from "../core/app.mjs";
import { defineScenario } from "../core/scenario.mjs";

async function expectSlashMenuOpen(page) {
  await expect(slashMenu(page)).toBeVisible();
  await expect(slashMenu(page).getByTestId("slash-command-entry").first()).toBeVisible();
}

export const blockCreationScenarios = [
  defineScenario(
    "1. Block Creation & Type Selection",
    "Slash menu",
    "typing / in an empty paragraph opens the slash menu",
    async ({ page, appUrl }) => {
      await openFreshPage(page, appUrl);
      const editor = await activateFirstEditor(page);
      await openSlashMenuFromEditor(editor, "/");
      await expectSlashMenuOpen(page);
    },
  ),
  defineScenario(
    "1. Block Creation & Type Selection",
    "Slash menu",
    "typing /hea filters the slash menu down to heading options",
    async ({ page, appUrl }) => {
      await openFreshPage(page, appUrl);
      const editor = await activateFirstEditor(page);
      await openSlashMenuFromEditor(editor, "/hea");
      await expectSlashMenuOpen(page);
      await expect(slashMenu(page)).toContainText("Heading 1");
      await expect(slashCommandEntry(page, "Quote")).toHaveCount(0);
    },
  ),
  defineScenario(
    "1. Block Creation & Type Selection",
    "Slash menu",
    "pressing Enter on /quote converts the block without leaving extra slash text behind",
    async ({ page, appUrl }) => {
      await openFreshPage(page, appUrl);
      const editor = await activateFirstEditor(page);
      await openSlashMenuFromEditor(editor, "/quote");
      await page.keyboard.press("Enter");
      await expect(blockLocatorForEditor(editor)).toHaveAttribute("data-block-type", "quote");
      await expect(editor).toHaveText("");
      await expect(shown(page, '[role="textbox"][aria-multiline="true"]')).toHaveCount(1);
    },
  ),
  defineScenario(
    "1. Block Creation & Type Selection",
    "Slash menu",
    "clicking Bulleted List converts the current block and cleans the slash text",
    async ({ page, appUrl }) => {
      await openFreshPage(page, appUrl);
      const editor = await activateFirstEditor(page);
      await openSlashMenuFromEditor(editor, "/");
      await selectSlashMenuEntry(page, "^Bulleted List$");
      await expect(blockLocatorForEditor(editor)).toHaveAttribute("data-block-type", "bulleted_list");
      await expect(editor).toHaveText("");
    },
  ),
  defineScenario(
    "1. Block Creation & Type Selection",
    "Slash menu",
    "backspacing past the slash trigger closes the slash menu",
    async ({ page, appUrl }) => {
      await openFreshPage(page, appUrl);
      const editor = await activateFirstEditor(page);
      await openSlashMenuFromEditor(editor, "/he");
      await expectSlashMenuOpen(page);
      await page.keyboard.press("Backspace");
      await page.keyboard.press("Backspace");
      await page.keyboard.press("Backspace");
      await expect(slashMenu(page)).toHaveCount(0);
      await expect(editor).toHaveText("");
    },
  ),
  defineScenario(
    "1. Block Creation & Type Selection",
    "Slash menu",
    "pressing Escape closes the slash menu and keeps the typed slash text",
    async ({ page, appUrl }) => {
      await openFreshPage(page, appUrl);
      const editor = await activateFirstEditor(page);
      await openSlashMenuFromEditor(editor, "/");
      await expectSlashMenuOpen(page);
      await page.keyboard.press("Escape");
      await expect(slashMenu(page)).toHaveCount(0);
      expect(await editorText(editor)).toBe("/");
    },
  ),
  defineScenario(
    "1. Block Creation & Type Selection",
    "Slash menu",
    "the slash menu can be reopened normally after a previous cancelled use",
    async ({ page, appUrl }) => {
      await openFreshPage(page, appUrl);
      const editor = await activateFirstEditor(page);
      await openSlashMenuFromEditor(editor, "/");
      await expectSlashMenuOpen(page);
      await page.keyboard.press("Escape");
      await page.keyboard.press("Backspace");
      await openSlashMenuFromEditor(editor, "/");
      await expectSlashMenuOpen(page);
    },
  ),
  defineScenario(
    "1. Block Creation & Type Selection",
    "Markdown shortcuts",
    "typing # and a space turns the paragraph into a heading",
    async ({ page, appUrl }) => {
      await openFreshPage(page, appUrl);
      const editor = await activateFirstEditor(page);
      await openSlashMenuFromEditor(editor, "# ");
      await page.keyboard.type("Heading");
      await expect(blockLocatorForEditor(editor)).toHaveAttribute("data-block-type", "heading_1");
      await expect(editor).toHaveText("Heading");
    },
  ),
  defineScenario(
    "1. Block Creation & Type Selection",
    "Markdown shortcuts",
    "typing - and a space turns the paragraph into a bulleted list item",
    async ({ page, appUrl }) => {
      await openFreshPage(page, appUrl);
      const editor = await activateFirstEditor(page);
      await openSlashMenuFromEditor(editor, "- ");
      await page.keyboard.type("Bullet item");
      await expect(blockLocatorForEditor(editor)).toHaveAttribute("data-block-type", "bulleted_list");
      expect(await editorText(editor)).not.toBe("- Bullet item");
    },
  ),
  defineScenario(
    "1. Block Creation & Type Selection",
    "Markdown shortcuts",
    "typing [] and a space turns the paragraph into a to-do item",
    async ({ page, appUrl }) => {
      await openFreshPage(page, appUrl);
      const editor = await activateFirstEditor(page);
      await openSlashMenuFromEditor(editor, "[] ");
      await expect(blockLocatorForEditor(editor)).toHaveAttribute("data-block-type", "to_do");
      await editor.click();
      await page.keyboard.type("Todo item");
      await expect(blockLocatorForEditor(editor)).toHaveAttribute("data-block-type", "to_do");
      await expect(blockLocatorForEditor(editor).getByTestId("todo-checkbox")).toHaveCount(1);
      await expect(editor).toHaveText("Todo item");
    },
  ),
  defineScenario(
    "1. Block Creation & Type Selection",
    "Markdown shortcuts",
    "typing [ ] and a space also turns the paragraph into a to-do item",
    async ({ page, appUrl }) => {
      await openFreshPage(page, appUrl);
      const editor = await activateFirstEditor(page);
      await openSlashMenuFromEditor(editor, "[ ] ");
      await expect(blockLocatorForEditor(editor)).toHaveAttribute("data-block-type", "to_do");
      await editor.click();
      await page.keyboard.type("Todo item");
      await expect(blockLocatorForEditor(editor)).toHaveAttribute("data-block-type", "to_do");
      await expect(blockLocatorForEditor(editor).getByTestId("todo-checkbox")).toHaveCount(1);
      await expect(editor).toHaveText("Todo item");
    },
  ),
  defineScenario(
    "1. Block Creation & Type Selection",
    "Markdown shortcuts",
    "typing 1. and a space turns the paragraph into a numbered list item",
    async ({ page, appUrl }) => {
      await openFreshPage(page, appUrl);
      const editor = await activateFirstEditor(page);
      await openSlashMenuFromEditor(editor, "1. ");
      await page.keyboard.type("Numbered item");
      await expect(blockLocatorForEditor(editor)).toHaveAttribute("data-block-type", "numbered_list");
      expect(await editorText(editor)).not.toBe("1. Numbered item");
    },
  ),
  defineScenario(
    "1. Block Creation & Type Selection",
    "Markdown shortcuts",
    "typing --- converts the paragraph into a divider",
    async ({ page, appUrl }) => {
      await openFreshPage(page, appUrl);
      const editor = await activateFirstEditor(page);
      await openSlashMenuFromEditor(editor, "---");
      // The divider block is a `role="separator"` div, not a button — the old 1px
      // <button> (~1px hit area, never revealed the drag handle on hover) was
      // redesigned to a comfortable hover target selected/deleted via the shell's
      // drag handle (src/features/block-editor/ui/BlockEditor.tsx:924-938).
      const dividerBlock = page.getByRole("separator", { name: /Divider block/i });
      await expect(dividerBlock).toBeVisible();
      await expect(dividerBlock.locator("hr")).toHaveCount(1);
    },
  ),
  defineScenario(
    "1. Block Creation & Type Selection",
    "Markdown shortcuts",
    "typing a fenced code marker turns the paragraph into a code block",
    async ({ page, appUrl }) => {
      await openFreshPage(page, appUrl);
      const editor = await activateFirstEditor(page);
      await openSlashMenuFromEditor(editor, "```typescript ");
      await expect(getCodeTextareas(page)).toHaveCount(1);
    },
  ),
  defineScenario(
    "1. Block Creation & Type Selection",
    "Markdown shortcuts",
    "markdown shortcuts remove the typed prefix instead of keeping it in the final content",
    async ({ page, appUrl }) => {
      await openFreshPage(page, appUrl);
      const editor = await activateFirstEditor(page);
      await openSlashMenuFromEditor(editor, "# ");
      await page.keyboard.type("Clean heading");
      await expect(editor).toHaveText("Clean heading");
      expect(await editorText(editor)).not.toContain("# ");
    },
  ),
];
