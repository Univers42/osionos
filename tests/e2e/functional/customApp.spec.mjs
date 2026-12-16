// Custom Link apps (groot ADR 0087 U1; ruling RL3, RL7, RL22): the Add app sheet validates the
// address before anything is sent, a private address is flagged, and the stored app is a private
// row that opens in a new tab with no opener and no referrer. The marketplace routes are mocked,
// so this proves what the client sends and shows; the bridge enforces the same rule on its own
// (tests/bridge/bridge-custom-app.test.mjs).

import { expect, test } from "@playwright/test";
import { giveTheAppABridgeOrigin, seedSession, stubRestOfTheBridge } from "../support/bridgeSession.mjs";
import { openRailItem } from "../support/rail.mjs";

const APPS = "**/api/marketplace/apps";

/** Mocks GET/POST /api/marketplace/apps over an in-memory list; returns the POST bodies seen. */
async function openMarketplace(page, baseURL) {
  const posts = [];
  const rows = [];
  await giveTheAppABridgeOrigin(page, new URL(baseURL).origin);
  await seedSession(page, {});
  await stubRestOfTheBridge(page);
  await page.route(APPS, (route) => {
    const request = route.request();
    if (request.method() !== "POST") return route.fulfill({ json: rows });
    const body = request.postDataJSON();
    posts.push(body);
    const row = {
      _id: `app-${posts.length}`, title: body.title, surface: "app", workspaceId: "5a4b1c2d-1111-4111-8111-000000000001",
      visibility: "private", properties: [
        { key: "custom", label: "Custom", type: "checkbox", value: true },
        { key: "launchKind", label: "Launch kind", type: "text", value: "external" },
        { key: "launchUrl", label: "Launch URL", type: "url", value: body.launchUrl },
      ],
    };
    rows.push(row);
    return route.fulfill({ status: 201, json: row });
  });
  await page.goto(baseURL, { waitUntil: "domcontentloaded" });
  await openRailItem(page, "Marketplace");
  await page.getByRole("button", { name: "Add app" }).click();
  return posts;
}

const sheet = (page) => page.getByRole("dialog", { name: "Add app" });

async function typeInto(page, label, text) {
  await sheet(page).getByLabel(label, { exact: true }).click();
  await page.keyboard.type(text);
}

test.describe("adding a custom Link app", () => {
  test("a private address becomes a private row that opens in a new tab", async ({ page, baseURL }) => {
    const posts = await openMarketplace(page, baseURL);
    await expect(sheet(page).getByRole("radio", { name: /Embed/ })).toBeDisabled();
    await expect(sheet(page).getByRole("radio", { name: /Integrate/ })).toBeDisabled();
    await expect(sheet(page).getByRole("radio", { name: /Link/ })).toBeChecked();
    await typeInto(page, "Name", "Home router");
    await typeInto(page, "Address", "192.168.1.20:8123");
    await expect(sheet(page).getByText(/Opens http:\/\/192\.168\.1\.20:8123 — a private address.*Not encrypted/)).toBeVisible();
    await sheet(page).getByRole("button", { name: "Add app", exact: true }).click();
    await expect(sheet(page)).toBeHidden();
    expect(posts).toEqual([{ title: "Home router", custom: true, launchUrl: "http://192.168.1.20:8123/" }]);
    const panel = page.getByRole("navigation", { name: "Marketplace" });
    await expect(panel.getByText("Your apps")).toBeVisible();
    const link = panel.getByRole("link", { name: /Home router/ });
    await expect(link).toHaveAttribute("href", "http://192.168.1.20:8123/");
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    await expect(link.getByText("Private", { exact: true })).toBeVisible();
    await expect(panel.getByText("Your drafts")).toHaveCount(0);
  });

  for (const address of ["localhost:3000", "javascript:alert(1)", "admin@192.168.1.1", "127.0.0.1"]) {
    test(`refuses ${address} before sending anything`, async ({ page, baseURL }) => {
      const posts = await openMarketplace(page, baseURL);
      await typeInto(page, "Name", "Bad app");
      await typeInto(page, "Address", address);
      await sheet(page).getByRole("button", { name: "Add app", exact: true }).click();
      await expect(sheet(page)).toBeVisible();
      await expect(sheet(page).getByLabel("Address", { exact: true })).toHaveAttribute("aria-invalid", "true");
      expect(posts).toEqual([]);
    });
  }

  test("the editor of a custom app offers no Publish (RL22)", async ({ page, baseURL }) => {
    await openMarketplace(page, baseURL);
    await typeInto(page, "Name", "Wiki");
    await typeInto(page, "Address", "wiki.example.org");
    await sheet(page).getByRole("button", { name: "Add app", exact: true }).click();
    const panel = page.getByRole("navigation", { name: "Marketplace" });
    await panel.getByRole("link", { name: /Wiki/ }).hover();
    await panel.getByRole("button", { name: "Configure" }).click();
    await expect(page.getByText("Private — only you see it. Custom apps cannot be published.")).toBeVisible();
    await expect(page.getByRole("button", { name: /Publish/ })).toHaveCount(0);
  });
});
