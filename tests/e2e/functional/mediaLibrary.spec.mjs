/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   mediaLibrary.spec.mjs                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// H2: the bridge's GET /api/media list shows as the Library's Media tab; an image row
// opens in the native viewer, a PDF only as a new-tab link, and nothing is iframed (HC7).

import { expect, test } from "@playwright/test";

import { openFreshPage } from "../../browser/core/app.mjs";
import { giveTheAppABridgeOrigin, seedSession } from "../support/profilePageMocks.mjs";
import { openRailItem } from "../support/rail.mjs";

const OWNER = "user-e2e";
const SHA = (digit) => digit.repeat(64);
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const item = (sha, ext, name, mimeType, createdAt) => {
  const url = `/api/media/uploads/${OWNER}/${sha}.${ext}`;
  return { url, signedUrl: `${url}?exp=9999999999&sig=e2e`, name, mimeType, size: 1234, createdAt, origin: "library" };
};
const ITEMS = [
  item(SHA("a"), "png", "Moodboard.png", "image/png", "2026-12-06T10:00:00.000Z"),
  item(SHA("b"), "pdf", "Contract.pdf", "application/pdf", "2026-12-05T10:00:00.000Z"),
];

const libraryRegion = (page) => page.getByRole("region", { name: "Library", exact: true });
const viewTab = (library, name) => library.locator(`[data-view-tab][aria-label="${name}"]`);
const libraryRow = (library, text) => library.locator("tr[data-page-id]").filter({ hasText: text }).first();

async function openRow(library, text) {
  const row = libraryRow(library, text);
  await row.hover();
  await row.getByRole("button", { name: "OPEN", exact: true }).click();
}

async function openMediaTab(page, baseURL) {
  await page.route("**/api/media?**", (route) => route.fulfill({ json: { ok: true, items: ITEMS, limit: 100, nextCursor: null } }));
  await page.route("**/api/media/uploads/**", (route) => route.fulfill({ status: 200, contentType: "image/png", body: PNG }));
  await giveTheAppABridgeOrigin(page, new URL(baseURL).origin);
  await openFreshPage(page, baseURL);
  await seedSession(page);
  await openRailItem(page, "Library");
  const library = libraryRegion(page);
  await viewTab(library, "Media").click();
  return library;
}

test.describe("the Library's Media tab", () => {
  test("lists the bridge's uploads and opens an image in the native viewer, never an iframe", async ({ page, baseURL }) => {
    const library = await openMediaTab(page, baseURL);
    await expect(libraryRow(library, "Moodboard.png")).toBeVisible({ timeout: 15_000 });
    await expect(libraryRow(library, "Contract.pdf")).toBeVisible();

    await openRow(library, "Moodboard.png");
    const viewer = page.getByTestId("library-media-viewer");
    await expect(viewer).toBeVisible();
    await expect(viewer.locator("img")).toHaveAttribute("src", /sig=e2e/);
    await expect(page.locator("iframe")).toHaveCount(0);
  });

  test("a PDF opens only as a signed new-tab link", async ({ page, baseURL }) => {
    const library = await openMediaTab(page, baseURL);
    await openRow(library, "Contract.pdf");
    const viewer = page.getByTestId("library-media-viewer");
    const link = viewer.getByRole("link", { name: /Open in a new tab/ });
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("href", /sig=e2e/);
    await expect(page.locator("iframe, embed, object")).toHaveCount(0);
  });
});
