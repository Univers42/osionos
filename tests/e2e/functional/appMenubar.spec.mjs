/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   appMenubar.spec.mjs                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The app menubar works like a real one, in css and in the liquid glass: every
// row of File, Edit, Selection, View, Go, Terminal and Help runs (or is disabled
// WITH a reason). Edit and Selection act on the editable that held focus BEFORE
// the menu opened — the page editor or a text field — and Go Back/Forward follow
// the navigation history. Alt/F10 focus the bar; the chords the rows print work.
//
// Caveat: external links (Documentation, the legal pages) are recorded through a
// window.open stub, never loaded: the runner is offline. Split Terminal's second
// pane is drawn inside the terminal frame on the web build, so the dock staying on
// Terminal is the observable proof, not a pane count.

import { expect, test } from "@playwright/test";
import {
  createParagraphs, editorText, focusEditorEnd, getEditors, openFreshPage, pageTitleEditor, selectText, shown,
} from "../../browser/core/app.mjs";
import { visitedBefore } from "../support/look.mjs";
import { region } from "../support/settingsHelpers.mjs";
import { html } from "../support/surfaceProbes.mjs";

const bar = (page) => page.getByTestId("app-topbar");
const trigger = (page, name) => bar(page).getByRole("button", { name, exact: true });
const item = (page, id) => page.locator(`[data-menu-id="${id}"]`);
const tabs = (page) => page.locator("[data-osio-tabstrip] [data-tab-id]");
const activeTabTitle = (page) => page.locator("[data-osio-tabstrip] [data-tab-id][data-active]").first();
const panes = (page) => page.locator("[data-osio-pane]");
const dock = (page) => page.getByTestId("workbench-dock");
const launcherInput = (page) => page.getByRole("combobox", { name: "Search pages or run a command" });
const blocks = (page) => shown(page, '[data-testid="draggable-block"]');
const selectedBlocks = (page) => shown(page, '[data-testid="draggable-block"][data-selected="true"]');
const toast = (page, text) => page.getByRole("status").filter({ hasText: text });
const clipboard = (page) => page.evaluate(() => navigator.clipboard.readText());
const opened = (page) => page.evaluate(() => globalThis.__opened);
// The side bar's real state, read from its toggle's pressed flag: a hidden side
// bar still PEEKS open under a pointer resting on the left edge (where a menu
// row click leaves it), so the panel's visibility is not the state to assert.
const sidebarToggle = (page) => bar(page).getByRole("button", { name: "Primary side bar" });
// A row of the OPEN menu only: a panel leaving in the glass keeps its rows in the DOM (inert,
// role removed), so a global data-menu-id query could match the one on its way out.
const openItem = (page, id) => page.locator(`[role="menu"] [data-menu-id="${id}"]`);
const bgOf = (locator) => locator.evaluate((el) => getComputedStyle(el).backgroundColor);
const wearsFocusRing = (locator) => locator.evaluate((el) => el.matches(":focus-visible"));
const TRANSPARENT = "rgba(0, 0, 0, 0)";

// Press on a title, drag into the panel, release on a row: the macOS menu drag-select. The
// release's click lands on the common ancestor, so the app runs the row from the pointerup.
async function dragSelect(page, menu, id) {
  const box = await trigger(page, menu).boundingBox();
  const centreX = box.x + box.width / 2;
  await page.mouse.move(centreX, box.y + box.height / 2);
  await page.mouse.down();
  // A drag opens the menu on its first move: nudge past the threshold, then aim at the row.
  await page.mouse.move(centreX, box.y + box.height + 8, { steps: 2 });
  const row = openItem(page, id);
  await row.waitFor();
  const target = await row.boundingBox();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 8 });
  await page.mouse.up();
}

async function openMenu(page, name) {
  // A resting pointer can hover a menu open, so the click may land on an
  // already-open trigger and toggle it shut; click once more in that case.
  // No Escape here: it would clear a marquee block selection a row acts on.
  const target = trigger(page, name);
  await target.click();
  if (await target.getAttribute("aria-expanded") !== "true") await target.click();
  await expect(target).toHaveAttribute("aria-expanded", "true");
}

async function runItem(page, menu, id) {
  await openMenu(page, menu);
  await item(page, id).click();
}

async function openAppearance(page) {
  // Rest the pointer away from the left-edge triggers so a hover never opens or
  // toggles a menu on the way to the click.
  await page.mouse.move(720, 450);
  await openMenu(page, "View");
  await item(page, "view.appearance").hover();
  await expect(item(page, "view.fullscreen")).toBeVisible();
}

async function expectDisabledWithReason(page, id, reason) {
  const row = item(page, id);
  await expect(row).toHaveAttribute("aria-disabled", "true");
  await expect(row).toHaveAttribute("title", reason);
}

async function marqueeSelectTwoBlocks(page) {
  const first = await blocks(page).nth(0).boundingBox();
  const last = await blocks(page).nth(1).boundingBox();
  await page.mouse.move(first.x - 24, last.y + last.height + 6);
  await page.mouse.down();
  await page.mouse.move(first.x - 24, first.y + 2, { steps: 8 });
  await page.mouse.move(first.x + first.width / 2, first.y - 2, { steps: 8 });
  await page.mouse.up();
  await expect(selectedBlocks(page)).toHaveCount(2);
}

const LOOKS = [
  { name: "css", prepare: visitedBefore, material: null },
  { name: "glass", prepare: () => {}, material: "liquid-glass" },
];

for (const look of LOOKS) {
  test.describe(`app menubar (${look.name})`, () => {
    test.beforeEach(async ({ page, baseURL, context }) => {
      await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
      await page.addInitScript(() => {
        globalThis.__opened = [];
        globalThis.open = (url, target, features) => { globalThis.__opened.push({ url, target, features }); return null; };
      });
      await look.prepare(page);
      await page.setViewportSize({ width: 1440, height: 900 });
      await openFreshPage(page, baseURL);
      if (look.material) await expect(html(page)).toHaveAttribute("data-material", look.material);
      else await expect(html(page)).not.toHaveAttribute("data-material", /./);
    });

    test("File: every row runs; Close pane is disabled with a reason on the only pane", async ({ page }) => {
      const before = await tabs(page).count();
      await runItem(page, "File", "file.new-page");
      await expect(tabs(page)).toHaveCount(before + 1);
      await runItem(page, "File", "file.new-folder");
      await expect(toast(page, "Folder created")).toBeVisible();
      await runItem(page, "File", "file.capture");
      await expect(page.getByRole("dialog", { name: "Quick capture" })).toBeVisible();
      await page.keyboard.press("Escape");
      await runItem(page, "File", "file.open-folder");
      await expect(page.locator('[data-sidebar-panel="files"]:not([hidden])')).toBeVisible();
      await runItem(page, "File", "file.search");
      await expect(launcherInput(page)).toBeFocused();
      await page.keyboard.press("Escape");
      const withPage = await tabs(page).count();
      await runItem(page, "File", "file.close-tab");
      await expect(tabs(page)).toHaveCount(withPage - 1);
      await openMenu(page, "File");
      await expectDisabledWithReason(page, "file.close-pane", "The only pane stays open");
      await item(page, "file.preferences").hover();
      await item(page, "file.settings").click();
      await expect(region(page)).toBeVisible();
      for (const [id, heading] of [["file.appearance", "Appearance"], ["file.shortcuts", "Keyboard shortcuts"], ["file.ai", "Binocle"]]) {
        await openMenu(page, "File");
        await item(page, "file.preferences").hover();
        await item(page, id).click();
        await expect(page.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible();
      }
    });

    test("Edit: Copy, Cut, Paste and Delete act on the text selection the editor held before the menu opened", async ({ page }) => {
      await createParagraphs(page, ["hello world"]);
      const editor = getEditors(page).nth(0);
      await selectText(editor, "world");
      await openMenu(page, "Edit");
      await expect(item(page, "edit.copy")).not.toHaveAttribute("aria-disabled", "true");
      await expect(item(page, "edit.cut")).not.toHaveAttribute("aria-disabled", "true");
      await item(page, "edit.copy").click();
      await expect.poll(() => clipboard(page)).toBe("world");
      await selectText(editor, "hello");
      await runItem(page, "Edit", "edit.cut");
      await expect.poll(() => editorText(editor)).toBe(" world");
      await page.evaluate(() => navigator.clipboard.writeText("XY"));
      await focusEditorEnd(editor);
      await runItem(page, "Edit", "edit.paste");
      await expect.poll(() => editorText(editor)).toBe(" worldXY");
      await selectText(editor, "world");
      await runItem(page, "Edit", "edit.delete");
      await expect.poll(() => editorText(editor)).toBe(" XY");
      await page.evaluate(() => navigator.clipboard.writeText("plain"));
      await focusEditorEnd(editor);
      await runItem(page, "Edit", "edit.paste-plain");
      await expect.poll(() => editorText(editor)).toBe(" XYplain");
    });

    test("Edit: Undo and Redo follow the editor's history; a caret alone enables them, not Cut/Copy", async ({ page }) => {
      await createParagraphs(page, ["one", "two"]);
      await getEditors(page).nth(0).click();
      await openMenu(page, "Edit");
      await expect(item(page, "edit.undo")).not.toHaveAttribute("aria-disabled", "true");
      await expect(item(page, "edit.paste")).not.toHaveAttribute("aria-disabled", "true");
      await expectDisabledWithReason(page, "edit.copy", "Select text or blocks first");
      await expectDisabledWithReason(page, "edit.cut", "Select text or blocks first");
      await expectDisabledWithReason(page, "edit.delete", "Select text or blocks first");
      await page.keyboard.press("Escape");
      await runItem(page, "Selection", "sel.move-down");
      await expect.poll(async () => editorText(getEditors(page).nth(0))).toBe("two");
      await runItem(page, "Edit", "edit.undo");
      await expect.poll(async () => editorText(getEditors(page).nth(0))).toBe("one");
      await runItem(page, "Edit", "edit.redo");
      await expect.poll(async () => editorText(getEditors(page).nth(0))).toBe("two");
      // Native text undo (no structural history to prefer) is covered on the title field below.
    });

    test("Edit: Copy, Cut, Paste, Undo and Select all act on the page title field that had focus", async ({ page }) => {
      const title = pageTitleEditor(page);
      await title.fill("My title");
      await title.press("Home");
      await page.keyboard.press("Shift+ArrowRight");
      await page.keyboard.press("Shift+ArrowRight");
      await runItem(page, "Edit", "edit.copy");
      await expect.poll(() => clipboard(page)).toBe("My");
      await title.press("Home");
      await page.keyboard.press("Shift+ArrowRight");
      await page.keyboard.press("Shift+ArrowRight");
      await runItem(page, "Edit", "edit.cut");
      await expect(title).toHaveValue(" title");
      await page.evaluate(() => navigator.clipboard.writeText("AB"));
      await title.click();
      await title.press("End");
      await runItem(page, "Edit", "edit.paste");
      await expect(title).toHaveValue(" titleAB");
      await runItem(page, "Edit", "edit.undo");
      await expect(title).toHaveValue(" title");
      await title.click();
      await runItem(page, "Selection", "sel.select-all");
      const selection = await title.evaluate((node) => [node.selectionStart, node.selectionEnd, node.value.length]);
      expect(selection[0]).toBe(0);
      expect(selection[1]).toBe(selection[2]);
      expect(selection[2]).toBeGreaterThan(0);
    });

    test("Edit: the block paths still work — marquee Duplicate and Delete, Duplicate on the caret's block", async ({ page }) => {
      await createParagraphs(page, ["one", "two"]);
      await marqueeSelectTwoBlocks(page);
      await runItem(page, "Edit", "edit.duplicate");
      await expect(blocks(page)).toHaveCount(4);
      await expect(selectedBlocks(page)).toHaveCount(2);
      await runItem(page, "Edit", "edit.delete");
      await expect(blocks(page)).toHaveCount(2);
      // With no marquee, Duplicate takes the block the caret sits in.
      await getEditors(page).nth(0).click();
      await runItem(page, "Edit", "edit.duplicate");
      await expect(blocks(page)).toHaveCount(3);
    });

    test("Selection: Move block works from the caret, is disabled with a reason at the ends; Select all takes the blocks", async ({ page }) => {
      await createParagraphs(page, ["one", "two", "three"]);
      await getEditors(page).nth(1).click();
      await runItem(page, "Selection", "sel.move-up");
      await expect.poll(async () => editorText(getEditors(page).nth(0))).toBe("two");
      await getEditors(page).nth(0).click();
      await openMenu(page, "Selection");
      await expectDisabledWithReason(page, "sel.move-up", "Select one block with a neighbour, or place the caret in a block");
      await page.keyboard.press("Escape");
      await getEditors(page).nth(2).click();
      await openMenu(page, "Selection");
      await expectDisabledWithReason(page, "sel.move-down", "Select one block with a neighbour, or place the caret in a block");
      await page.keyboard.press("Escape");
      await getEditors(page).nth(1).click();
      await runItem(page, "Selection", "sel.select-all");
      await expect(selectedBlocks(page)).toHaveCount(3);
    });

    test("View: Appearance rows are checkboxes that really toggle", async ({ page }) => {
      await openAppearance(page);
      const panel = item(page, "view.panel");
      await expect(panel).toHaveAttribute("aria-checked", "false");
      await panel.click();
      await expect(dock(page)).toBeVisible();
      await openAppearance(page);
      await expect(item(page, "view.panel")).toHaveAttribute("aria-checked", "true");
      await item(page, "view.panel-maximize").click();
      await openAppearance(page);
      await expect(item(page, "view.panel-maximize")).toHaveAttribute("aria-checked", "true");
      await item(page, "view.panel-maximize").click();
      await openAppearance(page);
      const status = item(page, "view.statusbar");
      await expect(status).toHaveAttribute("aria-checked", "true");
      await status.click();
      await expect(page.getByTestId("workbench-statusbar")).toHaveCount(0);
      await openAppearance(page);
      await expect(item(page, "view.sidebar")).toHaveAttribute("aria-checked", "true");
      await item(page, "view.sidebar").click();
      await expect(sidebarToggle(page)).toHaveAttribute("aria-pressed", "false");
      await openAppearance(page);
      await item(page, "view.sidebar-side").click();
      await openAppearance(page);
      await expect(item(page, "view.sidebar-side")).toHaveText(/Move primary side bar left/);
      await openAppearance(page);
      await item(page, "view.fullscreen").click();
      await expect.poll(async () => {
        const full = await page.evaluate(() => document.fullscreenElement !== null);
        return full || toast(page, "Full screen is not available here").isVisible();
      }).toBe(true);
      await openAppearance(page);
      await item(page, "view.zen").click();
      await expect(page.locator('[data-zen="1"]')).toHaveCount(1);
      // Zen hides the menubar itself: the way back is its chord, not a menu row.
      // The chord's first step also opens Search; Escape puts it away.
      await page.keyboard.press("Control+k");
      await page.keyboard.press("Control+z");
      await expect(page.locator('[data-zen="1"]')).toHaveCount(0);
      await page.keyboard.press("Escape");
      await openAppearance(page);
      await item(page, "view.topbar-autohide").click();
      await expect(page.locator("[data-topbar-autohide]")).toHaveCount(1);
    });

    test("View: Editor layout splits and Single, Toggle theme, the panels and the dock tabs", async ({ page }) => {
      await runItem(page, "View", "view.palette");
      await expect(launcherInput(page)).toHaveValue(">");
      await page.keyboard.press("Escape");
      // Explorer is the VS Code view key: it hides the side bar when its panel is the one showing.
      const pressedBefore = await sidebarToggle(page).getAttribute("aria-pressed");
      await runItem(page, "View", "view.explorer");
      await expect(sidebarToggle(page)).toHaveAttribute("aria-pressed", pressedBefore === "true" ? "false" : "true");
      for (const [id, panel] of [["view.search-panel", "search"], ["view.scm", "scm"]]) {
        await runItem(page, "View", id);
        await expect(page.locator(`[data-sidebar-panel="${panel}"]:not([hidden])`)).toBeVisible();
      }
      for (const id of ["layout.split-right", "layout.split-down", "layout.split-up", "layout.split-left"]) {
        await openMenu(page, "View");
        await item(page, "view.editor-layout").hover();
        await item(page, id).click();
        await expect(panes(page)).toHaveCount(2);
        await openMenu(page, "View");
        await item(page, "view.editor-layout").hover();
        await item(page, "layout.single").click();
        await expect(panes(page)).toHaveCount(1);
      }
      await openMenu(page, "View");
      await item(page, "view.editor-layout").hover();
      await expectDisabledWithReason(page, "layout.single", "Only one pane is open");
      await page.keyboard.press("Escape");
      const themeBefore = await html(page).getAttribute("data-theme");
      await runItem(page, "View", "view.theme");
      await expect(html(page)).not.toHaveAttribute("data-theme", themeBefore);
      await runItem(page, "View", "view.problems");
      await expect(page.locator('[data-dock-tab="problems"]')).toHaveAttribute("aria-selected", "true");
      await runItem(page, "View", "view.ports");
      await expect(page.locator('[data-dock-tab="ports"]')).toHaveAttribute("aria-selected", "true");
      for (const [id, title] of [["view.home", "Home"], ["view.trash", "Trash"], ["view.console", "BaaS Console"]]) {
        await runItem(page, "View", id);
        await expect(page.locator(`[data-osio-tabstrip] [data-tab-id][title="${title}"]`)).toHaveCount(1);
      }
      const whiteboardUrl = await page.evaluate(async () => (await import("/src/shared/config/appUrls.ts")).whiteboardAppUrl());
      await openMenu(page, "View");
      await expect(item(page, "view.whiteboard")).toHaveCount(whiteboardUrl === "" ? 0 : 1);
    });

    test("Go: Back and Forward follow the navigation history; groups, tabs and the top-level tabs work", async ({ page }) => {
      await openMenu(page, "Go");
      await expectDisabledWithReason(page, "go.forward", "No later page in this window's history");
      await expect(item(page, "go.back")).not.toHaveAttribute("aria-disabled", "true");
      await item(page, "go.back").click();
      await expect(activeTabTitle(page)).toHaveAttribute("title", "Home");
      await runItem(page, "Go", "go.forward");
      await expect(activeTabTitle(page)).not.toHaveAttribute("title", "Home");
      await runItem(page, "Go", "go.library");
      await expect(activeTabTitle(page)).toHaveAttribute("title", "Library");
      await runItem(page, "Go", "go.back");
      await expect(activeTabTitle(page)).not.toHaveAttribute("title", "Library");
      await runItem(page, "Go", "go.page");
      await expect(launcherInput(page)).toBeFocused();
      await page.keyboard.press("Escape");
      await openMenu(page, "Go");
      await item(page, "go.groups").hover();
      await expectDisabledWithReason(page, "go.group-2", "Editor group 2 is not open — split the editor first");
      await page.keyboard.press("Escape");
      await runItem(page, "Selection", "sel.split-right");
      await expect(panes(page)).toHaveCount(2);
      await openMenu(page, "Go");
      await item(page, "go.groups").hover();
      await item(page, "go.group-2").click();
      await expect(panes(page).nth(1)).toHaveAttribute("data-osio-pane-active", "");
      // The split's new pane holds one tab; cycling needs the first group's several.
      await openMenu(page, "Go");
      await item(page, "go.groups").hover();
      await item(page, "go.group-1").click();
      await expect(panes(page).nth(0)).toHaveAttribute("data-osio-pane-active", "");
      await runItem(page, "Go", "go.next-tab");
      const cycled = await activeTabTitle(page).getAttribute("title");
      await runItem(page, "Go", "go.prev-tab");
      await expect(activeTabTitle(page)).not.toHaveAttribute("title", cycled);
      for (const [id, title] of [["go.home", "Home"], ["go.messages", "Messages"], ["go.assistant", "Assistant"], ["go.discover", "Discover"], ["go.trash", "Trash"]]) {
        await runItem(page, "Go", id);
        await expect(page.locator(`[data-osio-tabstrip] [data-tab-id][title="${title}"]`)).toHaveCount(1);
      }
      await runItem(page, "Go", "go.ai-settings");
      await expect(page.getByRole("heading", { level: 1, name: "Binocle", exact: true })).toBeVisible();
    });

    test("Terminal: New and Split open the dock terminal; tasks and the active-file rows answer", async ({ page }) => {
      await runItem(page, "Terminal", "term.run-active");
      await expect(toast(page, "Open a code file first")).toBeVisible();
      await runItem(page, "Terminal", "term.debug-active");
      await expect(toast(page, "Open a Python file first")).toBeVisible();
      await runItem(page, "Terminal", "term.new");
      await expect(dock(page)).toBeVisible();
      await expect(page.locator('[data-dock-tab="terminal"]')).toHaveAttribute("aria-selected", "true");
      // Split dispatches to the dock terminal; on the web build the second pane is
      // drawn inside the terminal frame, so the dock staying on Terminal is the proof.
      await runItem(page, "Terminal", "term.split");
      await expect(dock(page)).toBeVisible();
      await expect(page.locator('[data-dock-tab="terminal"]')).toHaveAttribute("aria-selected", "true");
      await runItem(page, "Terminal", "term.run-task");
      await expect(page.locator('[data-osio-tabstrip] [data-tab-id][title="tasks.json"]')).toHaveCount(1);
      await runItem(page, "Terminal", "term.run-build");
      await expect(page.locator('[data-dock-tab="terminal"]')).toHaveAttribute("aria-selected", "true");
      await runItem(page, "Terminal", "term.run-test");
      await expect(page.locator('[data-dock-tab="terminal"]')).toHaveAttribute("aria-selected", "true");
      await runItem(page, "Terminal", "term.configure");
      await expect(activeTabTitle(page)).toHaveAttribute("title", "tasks.json");
      await runItem(page, "Terminal", "term.configure-build");
      await expect(activeTabTitle(page)).toHaveAttribute("title", "tasks.json");
    });

    test("Help: commands, Documentation, Keyboard shortcuts, Report an issue, the legal links and About", async ({ page }) => {
      await runItem(page, "Help", "help.commands");
      await expect(launcherInput(page)).toHaveValue(">");
      await page.keyboard.press("Escape");
      await runItem(page, "Help", "help.docs");
      expect((await opened(page)).map((entry) => entry.url)).toContain("https://github.com/Univers42/osionos");
      await runItem(page, "Help", "help.shortcuts");
      await expect(page.getByRole("heading", { level: 1, name: "Keyboard shortcuts", exact: true })).toBeVisible();
      await runItem(page, "Help", "help.report");
      await expect(page.getByRole("dialog", { name: "Report an issue" })).toBeVisible();
      await page.keyboard.press("Escape");
      await runItem(page, "Help", "help.privacy");
      await runItem(page, "Help", "help.terms");
      const urls = (await opened(page)).map((entry) => entry.url);
      expect(urls.some((url) => url.includes("legal/privacy-policy"))).toBe(true);
      expect(urls.some((url) => url.includes("legal/terms"))).toBe(true);
      await runItem(page, "Help", "help.about");
      await expect(toast(page, "ASAP")).toBeVisible();
    });

    test("the bar behaves like a desktop menubar: hover switches, Alt and F10 focus it, the printed chords work", async ({ page }) => {
      await openMenu(page, "File");
      await trigger(page, "Edit").hover();
      await expect(trigger(page, "Edit")).toHaveAttribute("aria-expanded", "true");
      await page.keyboard.press("Escape");
      await page.locator("body").click({ position: { x: 5, y: 5 } });
      await page.keyboard.press("F10");
      await expect(trigger(page, "File")).toBeFocused();
      await page.locator("body").click({ position: { x: 5, y: 5 } });
      await page.keyboard.press("Alt");
      await expect(trigger(page, "File")).toBeFocused();
      await page.keyboard.press("Control+p");
      await expect(launcherInput(page)).toBeFocused();
      await page.keyboard.press("Escape");
      await page.keyboard.press("Control+Shift+p");
      await expect(launcherInput(page)).toHaveValue(">");
      await page.keyboard.press("Escape");
      await page.keyboard.press("Control+\\");
      await expect(panes(page)).toHaveCount(2);
      await page.keyboard.press("Control+1");
      await expect(panes(page).nth(0)).toHaveAttribute("data-osio-pane-active", "");
      const explorerBefore = await sidebarToggle(page).getAttribute("aria-pressed");
      await page.keyboard.press("Control+Shift+e");
      await expect(sidebarToggle(page)).toHaveAttribute("aria-pressed", explorerBefore === "true" ? "false" : "true");
      await page.locator("body").click({ position: { x: 5, y: 5 } });
      const dockedBefore = await sidebarToggle(page).getAttribute("aria-pressed");
      await page.keyboard.press("Control+b");
      await expect(sidebarToggle(page)).toHaveAttribute("aria-pressed", dockedBefore === "true" ? "false" : "true");
      await page.keyboard.press("Control+`");
      await expect(dock(page)).toBeVisible();
      await runItem(page, "Go", "go.library");
      await page.locator("body").click({ position: { x: 5, y: 5 } });
      await page.keyboard.press("Alt+ArrowLeft");
      await expect(activeTabTitle(page)).not.toHaveAttribute("title", "Library");
      await expect(trigger(page, "File")).not.toBeFocused();
    });

    test("the open title's highlight is the glass, not a solid box; it clears on close and hover slide", async ({ page }) => {
      await openMenu(page, "File");
      const file = trigger(page, "File");
      if (look.material) {
        await expect(html(page)).toHaveAttribute("data-glass-controls", "refracting");
        const panel = page.getByRole("menu");
        await expect(panel).toHaveAttribute("data-glass-popup", "");
        await expect(panel).toHaveAttribute("data-open", "");
        await expect(file).toHaveAttribute("data-glass-anchor", "");
        await expect.poll(() => panel.evaluate((node) => [...node.querySelectorAll(":scope > canvas")].some((canvas) => canvas.width > 0))).toBe(true);
        await expect.poll(() => bgOf(panel)).toBe(TRANSPARENT);
        await expect.poll(() => bgOf(file)).toBe(TRANSPARENT);
      } else {
        await expect.poll(() => bgOf(file)).not.toBe(TRANSPARENT);
      }
      await trigger(page, "Edit").hover();
      await expect(trigger(page, "Edit")).toHaveAttribute("aria-expanded", "true");
      await expect.poll(() => bgOf(file)).toBe(TRANSPARENT);
      if (look.material) await expect.poll(() => bgOf(trigger(page, "Edit"))).toBe(TRANSPARENT);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("menu")).toHaveCount(0);
      await page.mouse.move(720, 450);
      await expect.poll(() => bgOf(file)).toBe(TRANSPARENT);
      await expect.poll(() => bgOf(trigger(page, "Edit"))).toBe(TRANSPARENT);
    });

    test("a pointer-opened title takes no focus ring; the keyboard's focus does", async ({ page }) => {
      await openMenu(page, "File");
      expect(await wearsFocusRing(trigger(page, "File"))).toBe(false);
      await page.keyboard.press("Escape");
      await page.locator("body").click({ position: { x: 5, y: 5 } });
      await page.keyboard.press("F10");
      await expect(trigger(page, "File")).toBeFocused();
      expect(await wearsFocusRing(trigger(page, "File"))).toBe(true);
    });

    test("a real mouse chooses a row: plain click, after a hover slide, and press-drag-release from the title", async ({ page }) => {
      const before = await tabs(page).count();
      // No settle wait: the row must take the click while the glass is still opening.
      await openMenu(page, "File");
      await openItem(page, "file.new-page").click();
      await expect(tabs(page)).toHaveCount(before + 1);
      await openMenu(page, "File");
      await trigger(page, "Go").hover();
      await expect(trigger(page, "Go")).toHaveAttribute("aria-expanded", "true");
      await openItem(page, "go.library").click();
      await expect(activeTabTitle(page)).toHaveAttribute("title", "Library");
      // Press on a closed title, release on a row: the drag opens the menu and the row runs.
      const beforeDrag = await tabs(page).count();
      await dragSelect(page, "File", "file.new-page");
      await expect(tabs(page)).toHaveCount(beforeDrag + 1);
      await expect(page.getByRole("menu")).toHaveCount(0);
      // Press on an already-open title, release on another row.
      await openMenu(page, "File");
      await dragSelect(page, "File", "file.new-folder");
      await expect(toast(page, "Folder created")).toBeVisible();
    });

    test("a row highlights under the pointer", async ({ page }) => {
      await openMenu(page, "File");
      const row = openItem(page, "file.new-page");
      expect(await bgOf(row)).toBe(TRANSPARENT);
      await row.hover();
      await expect.poll(() => bgOf(row)).not.toBe(TRANSPARENT);
    });
  });
}
