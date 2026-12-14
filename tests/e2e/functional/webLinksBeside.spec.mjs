/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   webLinksBeside.spec.mjs                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// ADR 0111 on the web build: with "Open web links in a web tab beside the page" on, a plain click
// on a page link opens a web tab beside the page, and "Save to page" puts that site back into the
// page as a bookmark. Off, the click still goes to a browser tab. No external site is reached.

import { expect, test } from "@playwright/test";

import { shown } from "../../browser/core/app.mjs";
import { seedPage } from "../support/embedSeed.mjs";

const FRAME_ORIGIN = "https://frame.osionos.test";
const SITE = `${FRAME_ORIGIN}/notes`;
const LINKED = [{ id: "p1", type: "paragraph", content: `Read [the notes](${SITE}) first.` }];

async function interceptSite(page) {
  await page.route(`${FRAME_ORIGIN}/**`, (route) => route.fulfill({ contentType: "text/html", body: "<title>Field notes</title><h1>Framed notes</h1>" }));
}

async function recordWindowOpen(page) {
  await page.addInitScript(() => {
    window.__opened = [];
    window.open = (...args) => {
      window.__opened.push(args);
      return null;
    };
  });
}

test.describe("web links beside the page", () => {
  test("on, a link opens beside the page and Save to page adds it as a bookmark", async ({ page, baseURL }) => {
    await page.addInitScript(() => {
      localStorage.setItem("ui-storage", JSON.stringify({ state: { webLinksBeside: true }, version: 3 }));
    });
    await interceptSite(page);
    await recordWindowOpen(page);
    await seedPage(page, baseURL, LINKED);
    await page.getByRole("link", { name: "the notes" }).first().click();
    await expect(page.locator(`iframe[src="${SITE}"]`)).toBeVisible();
    await expect(page.locator("[data-osio-pane]")).toHaveCount(2);
    expect(await page.evaluate(() => window.__opened)).toEqual([]);
    const save = page.getByRole("button", { name: "Save to page" });
    await expect(save).not.toHaveAttribute("aria-disabled", "true");
    await save.click();
    await expect(page.getByText("Saved to Embed seed")).toBeVisible();
    await expect(shown(page, '[data-block-type="bookmark"]').first()).toBeAttached();
  });

  test("off, a link still opens a browser tab and no web tab", async ({ page, baseURL }) => {
    await interceptSite(page);
    await recordWindowOpen(page);
    await seedPage(page, baseURL, LINKED);
    await page.getByRole("link", { name: "the notes" }).first().click();
    await expect.poll(() => page.evaluate(() => window.__opened.length)).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.__opened[0])).toEqual([SITE, "_blank", "noopener,noreferrer"]);
    await expect(page.locator(`iframe[src="${SITE}"]`)).toHaveCount(0);
  });
});
