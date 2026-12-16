/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   workspaceApps.spec.mjs                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// A workspace says yes or no to the apps its members bring (asap#281, ruling apps-os AO49-AO54):
// Settings → Apps and the workspace shelf of the Apps desktop exist only while the bridge answers
// `appApprovals: true`. The bridge is a page.route stub; who may do what is the server's rule,
// held by tests/bridge/bridge-app-approvals.test.mjs.

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { USER_ID, WORKSPACE, giveTheAppABridgeOrigin, seedSession, stubRestOfTheBridge } from "../support/bridgeSession.mjs";
import { nav, openSettings, region } from "../support/settingsHelpers.mjs";

const WCAG_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const properties = (launchUrl) => [
  { key: "custom", label: "Custom", type: "checkbox", value: true },
  { key: "launchKind", label: "Launch kind", type: "text", value: "external" },
  { key: "launchUrl", label: "Launch URL", type: "url", value: launchUrl },
];
const ownApp = (id, title, launchUrl) => ({ _id: id, title, surface: "app", ownerId: USER_ID, visibility: "private", properties: properties(launchUrl) });
const sharedApp = (id, title, launchUrl, state, requestedBy = "someone-else") => ({
  app: { _id: id, title, icon: null, properties: properties(launchUrl) }, state, addressChanged: false, requestedBy,
  decidedBy: state === "pending" ? null : USER_ID, requestedAt: "2026-12-01T00:00:00Z", decidedAt: state === "pending" ? null : "2026-12-02T00:00:00Z",
});

/** The capability answer, the owner's own apps, and the workspace approval routes over one list. */
async function openWithBridge(page, baseURL, { appApprovals, shared = [], own = [], canDecide = true, refuseDecisions = false, home = "" }) {
  const state = { shared: [...shared], asked: [], decisions: [], posted: [], removed: [] };
  await giveTheAppABridgeOrigin(page, new URL(baseURL).origin);
  await seedSession(page, {});
  await stubRestOfTheBridge(page);
  await page.route("**/api/capabilities", (route) => route.fulfill({ json: { capabilities: { recs: false, publish: false, mediaSign: false, h6Attach: false, appApprovals } } }));
  await page.route("**/api/marketplace/apps", (route) => route.fulfill({ json: own }));
  await page.route((url) => /^\/api\/workspaces\/[^/]+\/apps(\/|$)/.test(url.pathname), async (route) => {
    const request = route.request();
    const [, workspaceId, appId, tail] = /^\/api\/workspaces\/([^/]+)\/apps(?:\/([^/]+)(\/decision)?)?$/.exec(new URL(request.url()).pathname) ?? [];
    state.asked.push(`${request.method()} ${workspaceId}`);
    const row = state.shared.find((entry) => entry.app._id === appId);
    if (request.method() === "GET") return route.fulfill({ json: { ok: true, apps: state.shared, nextCursor: null, canDecide } });
    if (request.method() === "POST" && tail) {
      const { decision } = request.postDataJSON();
      state.decisions.push([appId, decision]);
      if (refuseDecisions) return route.fulfill({ status: 403, json: { ok: false, code: "forbidden", message: "Only the workspace owner or an admin may decide." } });
      Object.assign(row, { state: decision === "approve" ? "approved" : "refused", decidedBy: USER_ID, decidedAt: "2026-12-16T00:00:00Z" });
      return route.fulfill({ json: { ok: true, shared: row } });
    }
    if (request.method() === "POST") {
      const body = request.postDataJSON();
      state.posted.push(body);
      const mine = own.find((entry) => entry._id === body.appId);
      const created = sharedApp(mine._id, mine.title, mine.properties[2].value, "pending", USER_ID);
      state.shared.unshift(created);
      return route.fulfill({ status: 201, json: { ok: true, shared: created } });
    }
    if (request.method() === "DELETE") {
      state.removed.push(appId);
      state.shared = state.shared.filter((entry) => entry.app._id !== appId);
      return route.fulfill({ json: { ok: true, removed: true } });
    }
    return route.fulfill({ status: 404, json: { ok: false, code: "not_found" } });
  });
  await page.goto(`${baseURL}${home}`, { waitUntil: "domcontentloaded" });
  return state;
}

const panelOf = (page) => region(page).locator('[data-settings-panel="workspace_apps"]');
const group = (page, title) => panelOf(page).locator("section").filter({ has: page.getByRole("heading", { name: title, exact: true }) });

test.describe("Settings → Apps: a workspace decides on the apps its members bring", () => {
  test("a bridge without approvals shows no Apps section and is never asked for one", async ({ page, baseURL }) => {
    const state = await openWithBridge(page, baseURL, { appApprovals: false });
    await openSettings(page);
    await expect(nav(page).getByRole("button", { name: "Teamspaces", exact: true })).toBeVisible();
    await expect(nav(page).getByRole("button", { name: "Apps", exact: true })).toHaveCount(0);
    expect(state.asked).toEqual([]);
  });

  test("the owner approves a waiting app, refuses another, and takes one out", async ({ page, baseURL }) => {
    const state = await openWithBridge(page, baseURL, {
      appApprovals: true,
      shared: [sharedApp("app-wiki", "Team wiki", "https://wiki.example/", "pending"), sharedApp("app-nas", "Office NAS", "http://192.168.1.20:5000/", "pending", USER_ID), sharedApp("app-old", "Old tracker", "https://tracker.example/", "approved")],
    });
    await openSettings(page, "Apps");

    const waiting = group(page, "Waiting for an answer");
    await expect(waiting.getByText("Team wiki", { exact: true })).toBeVisible();
    await expect(waiting.getByText("wiki.example · asked by a member")).toBeVisible();
    await expect(waiting.getByText("192.168.1.20:5000 · private network · asked by you")).toBeVisible();

    const axe = await new AxeBuilder({ page }).withTags(WCAG_AA).include('[data-settings-panel="workspace_apps"]').analyze();
    expect(axe.violations.map((violation) => violation.id)).toEqual([]);

    await panelOf(page).getByRole("button", { name: "Approve Team wiki" }).click();
    await expect(group(page, "Approved").getByText("Team wiki", { exact: true })).toBeVisible();
    await expect(waiting.getByText("Team wiki", { exact: true })).toHaveCount(0);

    await panelOf(page).getByRole("button", { name: "Refuse Office NAS" }).click();
    await expect(group(page, "Refused").getByText("Office NAS", { exact: true })).toBeVisible();
    await expect(waiting.getByText("No app is waiting.")).toBeVisible();

    await panelOf(page).getByRole("button", { name: "Remove Old tracker from this workspace" }).click();
    await expect(panelOf(page).getByText("Old tracker", { exact: true })).toHaveCount(0);

    expect(state.decisions).toEqual([["app-wiki", "approve"], ["app-nas", "refuse"]]);
    expect(state.removed).toEqual(["app-old"]);
    expect(new Set(state.asked.map((entry) => entry.split(" ")[1]))).toEqual(new Set([WORKSPACE._id]));
  });

  test("a decision the bridge refuses goes back where it was, with the reason", async ({ page, baseURL }) => {
    await openWithBridge(page, baseURL, { appApprovals: true, refuseDecisions: true, shared: [sharedApp("app-wiki", "Team wiki", "https://wiki.example/", "pending")] });
    await openSettings(page, "Apps");
    await panelOf(page).getByRole("button", { name: "Approve Team wiki" }).click();
    await expect(panelOf(page).getByRole("alert")).toHaveText("Only the workspace owner or an admin may decide.");
    await expect(group(page, "Waiting for an answer").getByText("Team wiki", { exact: true })).toBeVisible();
    await expect(group(page, "Approved").getByText("Team wiki", { exact: true })).toHaveCount(0);
  });

  test("a member sees what is approved, has no decision to make, and shares one of their own apps", async ({ page, baseURL }) => {
    const state = await openWithBridge(page, baseURL, {
      appApprovals: true, canDecide: false,
      shared: [sharedApp("app-old", "Old tracker", "https://tracker.example/", "approved")],
      own: [ownApp("app-mine", "My dashboard", "https://dash.example/")],
    });
    await openSettings(page, "Apps");
    await expect(group(page, "Approved").getByText("Old tracker", { exact: true })).toBeVisible();
    await expect(panelOf(page).getByRole("heading", { name: "Waiting for an answer" })).toHaveCount(0);
    await expect(panelOf(page).getByRole("button", { name: /^(Approve|Refuse|Remove) / })).toHaveCount(0);

    await expect(panelOf(page).getByRole("combobox", { name: "One of your apps" }).locator("option")).toHaveText(["My dashboard"]);
    await panelOf(page).getByRole("button", { name: "Share", exact: true }).click();
    await expect(panelOf(page).getByRole("status").filter({ hasText: "My dashboard is waiting for the owner or an admin of Home." })).toBeVisible();
    await expect(group(page, "Waiting for an answer").getByText("My dashboard", { exact: true })).toBeVisible();
    await expect(panelOf(page).getByText("None of your own apps is left to share")).toBeVisible();
    expect(state.posted).toEqual([{ appId: "app-mine" }]);
  });
});

test.describe("the Apps desktop: what the workspace approved", () => {
  test("approved apps are tiles on the workspace's shelf, at their address; waiting and refused ones are not", async ({ page, baseURL }) => {
    const asked = [];
    page.on("request", (request) => asked.push(new URL(request.url()).hostname));
    await openWithBridge(page, baseURL, {
      appApprovals: true, canDecide: false, home: "?home=apps",
      shared: [sharedApp("app-old", "Old tracker", "https://tracker.example/", "approved"), sharedApp("app-wiki", "Team wiki", "https://wiki.example/", "pending"), sharedApp("app-no", "Refused tool", "https://no.example/", "refused")],
    });
    const desktop = page.getByRole("region", { name: "Apps desktop" });
    await expect(desktop.getByRole("heading", { name: /^Home\s*1$/ })).toBeVisible();
    await expect(desktop.getByRole("link", { name: /Old tracker/ })).toHaveAttribute("href", "https://tracker.example/");
    await expect(desktop.getByText("Team wiki")).toHaveCount(0);
    await expect(desktop.getByText("Refused tool")).toHaveCount(0);
    await expect(desktop.getByRole("button", { name: "Old tracker: details" })).toHaveCount(0);
    // AO55: an address the workspace named is sent nothing until this member opens the app.
    expect(asked.filter((host) => host.endsWith(".example"))).toEqual([]);
  });

  test("a bridge without approvals draws no workspace shelf and is not asked", async ({ page, baseURL }) => {
    const state = await openWithBridge(page, baseURL, { appApprovals: false, home: "?home=apps", own: [ownApp("app-mine", "My dashboard", "https://dash.example/")] });
    const desktop = page.getByRole("region", { name: "Apps desktop" });
    await expect(desktop.getByRole("link", { name: /My dashboard/ })).toBeVisible();
    await expect(desktop.getByRole("heading", { name: /^Home/ })).toHaveCount(0);
    expect(state.asked).toEqual([]);
  });
});
