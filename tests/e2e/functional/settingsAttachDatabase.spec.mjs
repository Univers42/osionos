/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   settingsAttachDatabase.spec.mjs                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// H6 unit U (ADR 0089, RM22/RM23): Settings → Databases exists only while the bridge
// answers `h6Attach: true` on /api/capabilities. The bridge is a page.route stub; the
// server half (flag, caps, sealing, redaction) is tests/bridge/bridge-databases-attach.test.mjs.

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { openFreshPage } from "../../browser/core/app.mjs";
import { giveTheAppABridgeOrigin } from "../support/bridgeSession.mjs";
import { nav, openSettings, region, searchSettings } from "../support/settingsHelpers.mjs";

const DSN = "postgresql://reader:hunter2-secret@db.example.com:5432/sales";
const WCAG_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** The capability answer and the four /api/databases routes over one mutable fixture. */
async function stubTheBridge(page, { h6Attach }) {
  const state = { databases: [], posted: [], deleted: [], tested: [] };
  await page.route("**/api/capabilities", (route) => route.fulfill({ json: { capabilities: { recs: false, publish: false, mediaSign: false, h6Attach } } }));
  await page.route((url) => url.pathname.startsWith("/api/databases"), async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === "GET") return route.fulfill({ json: { databases: state.databases } });
    if (request.method() === "POST" && path === "/api/databases") {
      const body = request.postDataJSON();
      state.posted.push(body);
      const row = { id: `db-${state.posted.length}`, engine: body.engine, name: body.name, createdAt: "2026-12-06T00:00:00Z" };
      state.databases.push(row);
      return route.fulfill({ status: 201, json: { database: row } });
    }
    if (request.method() === "POST" && path.endsWith("/test")) {
      state.tested.push(path);
      return route.fulfill({ json: { ok: true, ms: 12 } });
    }
    if (request.method() === "DELETE") {
      const id = decodeURIComponent(path.split("/").pop());
      state.deleted.push(id);
      state.databases = state.databases.filter((row) => row.id !== id);
      return route.fulfill({ status: 204, body: "" });
    }
    return route.fulfill({ status: 404, json: { ok: false, code: "not_found" } });
  });
  return state;
}

async function openWithBridge(page, baseURL, h6Attach) {
  await giveTheAppABridgeOrigin(page, new URL(baseURL).origin);
  const state = await stubTheBridge(page, { h6Attach });
  await openFreshPage(page, baseURL);
  // The capability is read per session token; the offline build has none until one is given.
  await page.evaluate(() => globalThis.__playgroundUserStore.setState({ activePageJwt: () => "e2e-page-jwt" }));
  return state;
}

test.describe("Settings → Databases (H6)", () => {
  test("flag off: no Databases section, no Attach database hit, no databases call", async ({ page, baseURL }) => {
    const state = await openWithBridge(page, baseURL, false);
    await openSettings(page);
    await expect(nav(page).getByRole("button", { name: "Machines", exact: true })).toBeVisible();
    await expect(nav(page).getByRole("button", { name: "Databases", exact: true })).toHaveCount(0);
    await searchSettings(page, "attach database");
    await expect(region(page).getByText("Attach database", { exact: true })).toHaveCount(0);
    expect(state.posted).toEqual([]);
  });

  test("flag on: attach, test, open-ready list and detach; the DSN never comes back", async ({ page, baseURL }) => {
    const state = await openWithBridge(page, baseURL, true);
    await openSettings(page, "Databases");
    const panel = region(page).locator('[data-settings-panel="databases"]');

    await expect(panel.getByText(/read-only, from outside your network/i)).toBeVisible();
    for (const range of ["localhost", "10.0.0.0/8", "169.254.0.0/16", "100.64.0.0/10"]) await expect(panel.getByText(range, { exact: false }).first()).toBeVisible();
    await expect(panel.getByRole("combobox", { name: "Engine" }).locator("option")).toHaveCount(7);

    const dsn = panel.getByLabel("Connection string");
    await expect(dsn).toHaveAttribute("type", "password");
    await expect(dsn).toHaveAttribute("autocomplete", "off");
    await panel.getByLabel("Name").fill("sales");
    await dsn.fill(DSN);
    await panel.getByRole("button", { name: "Attach database" }).click();

    await expect(panel.getByRole("status").filter({ hasText: "sales is attached." })).toBeVisible();
    await expect(dsn).toHaveValue("");
    expect(state.posted).toEqual([{ workspaceId: expect.any(String), engine: "postgresql", name: "sales", dsn: DSN }]);
    expect(await page.content()).not.toContain("hunter2-secret");

    await panel.getByRole("button", { name: "Test sales" }).click();
    await expect(panel.getByText("Connected in 12 ms.")).toBeVisible();
    await expect(panel.getByRole("button", { name: "Open sales" })).toBeVisible();

    const axe = await new AxeBuilder({ page }).withTags(WCAG_AA).include('[data-settings-panel="databases"]').analyze();
    expect(axe.violations.map((violation) => violation.id)).toEqual([]);

    await panel.getByRole("button", { name: "Detach sales" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Detach", exact: true }).click();
    await expect(panel.getByText("No database attached")).toBeVisible();
    expect(state.deleted).toEqual(["db-1"]);
  });

  test("a client-side refusal never reaches the bridge and still clears the DSN", async ({ page, baseURL }) => {
    const state = await openWithBridge(page, baseURL, true);
    await openSettings(page, "Databases");
    const panel = region(page).locator('[data-settings-panel="databases"]');
    await panel.getByLabel("Engine").selectOption("redis");
    await panel.getByLabel("Name").fill("cache");
    await panel.getByLabel("Connection string").fill("http://cache.example.com");
    await panel.getByRole("button", { name: "Attach database" }).click();
    await expect(panel.getByRole("alert")).toContainText("redis://");
    expect(state.posted).toEqual([]);
  });
});
