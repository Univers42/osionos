// ************************************************************************** //
//                                                                            //
//                                                        :::      ::::::::   //
//   treeRowBodyDrop.spec.mjs                             :+:      :+:    :+:   //
//                                                    +:+ +:+         +:+     //
//   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        //
//                                                +#+#+#+#+#+   +#+           //
//   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             //
//   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       //
//                                                                            //
// ************************************************************************** //

import { expect, test } from "@playwright/test";
import { explorerRow } from "../../browser/core/app.mjs";
import { articles, boot, drag, idle, indicator, overlay, release } from "../support/treeDropDesktop.mjs";

test("place a tree row between two blocks, undo, refuse and cancel", async ({ page, baseURL }) => {
  test.setTimeout(180_000);
  await boot(page, baseURL);
  const blocks = articles(page);
  await expect(blocks).toHaveCount(2);
  await idle(page);

  await drag(page, "hello.ts", blocks.last());
  await release(page);
  await expect(blocks).toHaveCount(3);
  await expect(blocks.nth(1)).toHaveAttribute("data-block-type", "code");
  await expect(blocks.nth(1)).toContainText(/const\s+placed\s*=\s*42;/);
  await expect(blocks.first()).toHaveAttribute("data-draggable-block-id", "First");
  await expect(blocks.last()).toHaveAttribute("data-draggable-block-id", "Second");
  await blocks.first().locator('[contenteditable="true"]').first().click();
  await page.keyboard.press("Control+z");
  await expect(blocks).toHaveCount(2);

  await drag(page, "pixel.png", blocks.last());
  await release(page);
  await expect(blocks.nth(1)).toHaveAttribute("data-block-type", "image");
  await expect(blocks.nth(1).locator("img").first()).toHaveAttribute("src", /^data:image\/png;base64,/);

  await drag(page, "large.txt", blocks.last());
  await release(page);
  await expect(page.getByText(/large.txt exceeds the limit of 64 KiB/).first()).toBeVisible();
  await expect(blocks).toHaveCount(3);

  await cancelDrag(page, blocks);
  await drag(page, "folder", blocks.last(), false);
  await release(page);
  await expect(blocks).toHaveCount(3);
  await lockedPage(page);
});

test("a page with no block takes the row as its first block", async ({ page, baseURL }) => {
  test.setTimeout(120_000);
  await boot(page, baseURL);
  await explorerRow(page, "Empty host").click();
  const empty = page.locator("[data-tab-visible] [data-page-editor-empty-trigger]");
  await expect(empty).toBeVisible();
  // No block, so no line to draw: the whole pane is the one place the file can go.
  await drag(page, "hello.ts", empty, true, 0);
  await release(page);
  await expect(articles(page)).toHaveCount(1);
  await expect(articles(page).first()).toHaveAttribute("data-block-type", "code");

  await explorerRow(page, "Empty locked").click();
  const locked = page.getByTestId("locked-page-body");
  await expect(locked).toBeVisible();
  await drag(page, "hello.ts", locked, false);
  await release(page);
  await expect(locked).toHaveText("This page is locked and has no content.");
});

async function cancelDrag(page, blocks) {
  await drag(page, "hello.ts", blocks.last());
  await page.keyboard.press("Escape");
  await idle(page);
  await release(page);
  const field = blocks.first().locator('[contenteditable="true"]').first();
  await field.click();
  await expect(field).toBeFocused();
  await expect(blocks).toHaveCount(3);
}

async function lockedPage(page) {
  await explorerRow(page, "Locked host").click();
  const locked = page.getByTestId("locked-page-body");
  await expect(locked).toBeVisible();
  await drag(page, "hello.ts", locked, false);
  await release(page);
  await expect(locked).toHaveText("FirstSecond");
}

test("the indicated line survives pane zoom and an idle overlay lets clicks through", async ({ page, baseURL }) => {
  await boot(page, baseURL);
  const blocks = articles(page);
  await expect(blocks).toHaveCount(2);
  const field = blocks.first().locator('[contenteditable="true"]').first();
  for (const [key, scale] of [["-", 80], ["=", 125]]) {
    await field.click();
    await page.keyboard.press("Control+0");
    await page.keyboard.press("Control+" + key);
    await page.keyboard.press("Control+" + key);
    await expect.poll(() => field.evaluate((el) => Math.round(el.currentCSSZoom * 100))).toBe(scale);
    await drag(page, "hello.ts", blocks.last());
    const mark = await indicator(page).boundingBox();
    const target = await blocks.last().boundingBox();
    expect(Math.abs(mark.y - target.y)).toBeLessThan(3);
    await release(page);
    await expect(blocks.nth(1)).toHaveAttribute("data-block-type", "code");
    await field.click();
    await page.keyboard.press("Control+z");
    await expect(blocks).toHaveCount(2);
  }
  // A person choosing a place rests: over the tree the page hears nothing, and the drag still lands.
  await drag(page, "hello.ts", blocks.last());
  await page.mouse.move(160, 100, { steps: 4 });
  await page.waitForTimeout(2500);
  await expect(overlay(page)).toHaveCSS("pointer-events", "auto");
  const target = await blocks.last().boundingBox();
  await page.mouse.move(target.x + target.width / 2, target.y + 2, { steps: 16 });
  await expect(indicator(page)).toHaveCount(1);
  await release(page);
  await expect(blocks).toHaveCount(3);
});

test("a release on a block's resize strip still lands", async ({ page, baseURL }) => {
  await boot(page, baseURL);
  const blocks = articles(page);
  await drag(page, "hello.ts", blocks.last());
  await release(page);
  await expect(blocks).toHaveCount(3);
  // Every placed file is a code block, and its edge strips rise above the page content exactly
  // where the next file is aimed: between two blocks.
  const strip = blocks.nth(1).locator("[data-resize-edge]").first();
  await drag(page, "hello.ts", blocks.last());
  const box = await strip.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
  const under = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.getAttribute("src") ?? "not the overlay", [box.x + box.width / 2, box.y + box.height / 2]);
  expect(under).toMatch(/drop\.html$/);
  await release(page);
  await expect(blocks).toHaveCount(4);
});
