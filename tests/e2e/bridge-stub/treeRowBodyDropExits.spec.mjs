// ************************************************************************** //
//                                                                            //
//                                                        :::      ::::::::   //
//   treeRowBodyDropExits.spec.mjs                           :+:      :+:    :+:   //
//                                                    +:+ +:+         +:+     //
//   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        //
//                                                +#+#+#+#+#+   +#+           //
//   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             //
//   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       //
//                                                                            //
// ************************************************************************** //

import { expect, test } from "@playwright/test";
import { explorerRow } from "../../browser/core/app.mjs";
import { articles, boot, drag, idle, overlay, release } from "../support/treeDropDesktop.mjs";

// A drag whose end never reaches the page (its row left the tree mid-drag, its page restarted): said
// here by the tree frame itself, with no native drag behind it.
async function lostDrag(page, baseURL) {
  const origin = new URL(baseURL).origin;
  const tree = page.frames().find((frame) => frame.url().startsWith(origin + "/index.html"));
  // Said again if it did not hold: the dev server reloads the tree's page when it re-bundles a
  // dependency, and a tree page that starts again rightly ends the drag it had announced.
  await expect(async () => {
    await tree.evaluate((to) => globalThis.parent.postMessage({ type: "osionos-editor/drag-start", key: "1234567890abcdef", title: "ghost.ts" }, to), origin);
    await expect(overlay(page)).toHaveCSS("pointer-events", "auto", { timeout: 1500 });
  }).toPass({ timeout: 20_000 });
  return (message) => tree.evaluate(([data, to]) => globalThis.parent.postMessage(data, to), [message, origin]);
}

test("a drag that lost its end gives the pointer back on the first pointer event", async ({ page, baseURL }) => {
  await boot(page, baseURL);
  const blocks = articles(page);
  await expect(blocks).toHaveCount(2);
  const field = blocks.first().locator('[contenteditable="true"]').first();
  const box = await field.boundingBox();
  const at = [box.x + box.width / 2, box.y + box.height / 2];

  await lostDrag(page, baseURL);
  await page.mouse.move(...at, { steps: 3 });
  await idle(page);
  await page.mouse.click(...at);
  await expect(field).toBeFocused();

  // The pointer already rests on the page: at most the one press that finds the frame is lost.
  await field.evaluate((element) => element.blur());
  await lostDrag(page, baseURL);
  await page.mouse.down();
  await page.mouse.up();
  await idle(page);
  await page.mouse.down();
  await page.mouse.up();
  await expect(field).toBeFocused();
  await expect(blocks).toHaveCount(2);

  // Away from the page from here on: a frame that appears under a resting pointer is told so by the
  // browser's own pointer event, and would let go before the exit under test is reached.
  await page.mouse.move(160, 100, { steps: 3 });
  const tell = await lostDrag(page, baseURL);
  await tell({ type: "osionos-editor/ready" });
  await idle(page);

  await lostDrag(page, baseURL);
  // Hiding the side bar unmounts the tree's frame (another one takes its place), and its drag with it.
  await page.keyboard.press("Control+Alt+b");
  await idle(page);
  // The frame that took its place is still loading through this spec's routes when the test ends.
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("a drop frame that never answers is let go after 30 s", async ({ page, baseURL }) => {
  await boot(page, baseURL, { deadDropFrame: true });
  await expect(articles(page)).toHaveCount(2);
  await expect(page.frameLocator('iframe[title="Folders on this computer"]').getByRole("treeitem", { name: "hello.ts", exact: true })).toBeVisible({ timeout: 45_000 });
  // The clock is taken only now: the app started on real time, and the drag's own clock starts below.
  await page.clock.install();
  await lostDrag(page, baseURL);
  const field = articles(page).first().locator('[contenteditable="true"]').first();
  const box = await field.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 3 });
  await page.clock.fastForward(29_000);
  await expect(overlay(page)).toHaveCSS("pointer-events", "auto");
  await page.clock.fastForward(1_500);
  await idle(page);
});

test("the tab strip ignores the row and switching pages discards a pending read", async ({ page, baseURL }) => {
  await boot(page, baseURL);
  const blocks = articles(page);
  await expect(blocks).toHaveCount(2);
  const strip = page.locator("[data-osio-tabstrip]").first();
  const bar = await strip.boundingBox();
  await drag(page, "hello.ts", blocks.last());
  await page.mouse.move(bar.x + bar.width / 2, bar.y + bar.height / 2, { steps: 6 });
  await release(page);
  await expect(blocks).toHaveCount(2);

  const pending = Promise.withResolvers();
  await page.route("**/api/fs", (route) => {
    if (route.request().postDataJSON().op !== "read") return route.fallback();
    pending.resolve(route);
  });
  await drag(page, "hello.ts", blocks.last());
  await release(page);
  const read = await pending.promise;
  await explorerRow(page, "Locked host").click();
  await expect(page.getByTestId("locked-page-body")).toBeVisible();
  await read.fallback();
  await expect(page.getByText(/hello.ts was skipped because the page changed/).first()).toBeVisible();
  await explorerRow(page, "Drag host").click();
  await expect(blocks).toHaveCount(2);
  await idle(page);
});
