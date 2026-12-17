// The Apps desktop shown as a database of the kit (groot ADR 0119, ruling apps-os S8, AO121 to
// AO132): the same apps as cards grouped by shelf or by network. The database is read-only and
// locked, nothing stored in the browser can change it, opening the look opens and asks
// nothing, and a card opens its app once through the decision its tile makes. The marketplace
// routes and the desktop's bridges are stand-ins: a click is counted, never carried out.

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { explorerRow } from "../../browser/core/app.mjs";
import { USER_ID, WORKSPACE, giveTheAppABridgeOrigin, seedSession, stubRestOfTheBridge } from "../support/bridgeSession.mjs";
import { lowContrastInEveryTheme } from "../support/themeContrast.mjs";

const APPS_DB_ID = "osionos-apps";
const WEBHOOK = "https://hooks.forged.test/run";
const APP_HOSTS = /192\.168\.1\.20|wiki\.example|notes\.example|forged\.test/;
const property = (key, value, type = "text") => ({ key, label: key, type, value });
const row = (id, title, properties, visibility = "private") => ({ _id: id, title, surface: "app", workspaceId: WORKSPACE._id, visibility, properties });
const custom = (id, title, launchUrl) => row(id, title, [property("custom", true, "checkbox"), property("launchKind", "external"), property("launchUrl", launchUrl, "url")]);

const ROUTER = custom("a1", "Home router", "http://192.168.1.20:8123/");
const WIKI = custom("a2", "Wiki", "https://wiki.example/");
const NOTES = row("p1", "Notes", [property("published", true, "checkbox"), property("identifier", "notes-by-someone"), property("launchKind", "embed"), property("launchUrl", "https://notes.example/", "url"), property("company", "Someone")], "public");
const program = (id, name, more = {}) => ({ id, name, kind: "desktop", source: "system", hidden: false, missing: false, removable: false, ...more });
const PROGRAMS = [program("org.gnome.Calculator", "Calculator"), program("/opt/tool/run", "Old tool", { kind: "program", source: "added", missing: true, removable: true })];

/** Opens the Apps desktop over stand-in lists. `window.__apps` records what a click asked of
 *  the browser or of the desktop; the returned list holds every URL the page asked for. */
async function openApps(page, baseURL, { rows = [ROUTER, WIKI, NOTES], programs = [], stored = {}, path = "?home=apps" } = {}) {
  const asked = [];
  page.on("request", (request) => asked.push(request.url()));
  await giveTheAppABridgeOrigin(page, new URL(baseURL).origin);
  await seedSession(page, {});
  await stubRestOfTheBridge(page);
  await page.route("**/api/marketplace/apps", (route) => route.fulfill({ json: rows }));
  await page.route("**/api/marketplace/apps/*", (route) => {
    const found = rows.find((listed) => route.request().url().endsWith(`/${listed._id}`));
    return found ? route.fulfill({ json: { app: found, children: [] } }) : route.fulfill({ status: 404, json: { error: "not_found" } });
  });
  await page.addInitScript(({ listed, kept }) => {
    for (const [key, value] of Object.entries(kept)) localStorage.setItem(key, value);
    const seen = { opened: [], checked: [], started: [], health: [] };
    Object.assign(window, { __apps: seen });
    window.open = (...args) => { seen.opened.push(args); return null; };
    const answered = async () => ({ ok: true });
    window.osionosDesktop = {
      appHealth: { list: async () => [], check: (id) => seen.checked.push(id), onChange: (listener) => { seen.health.push(listener); return () => undefined; } },
      ...(listed.length > 0 ? { systemApps: {
        list: async () => ({ apps: listed, folders: [], programs: [] }), icon: async () => null,
        launch: async (id) => { seen.started.push(id); return { ok: true }; },
        hide: answered, addProgram: answered, addFolder: answered, remove: answered, onChange: () => () => undefined,
      } } : {}),
    };
  }, { listed: programs, kept: stored });
  await page.goto(`${baseURL}${path}`, { waitUntil: "domcontentloaded" });
  return asked;
}

const acts = (page) => page.evaluate(() => ({ opened: window.__apps.opened, checked: window.__apps.checked, started: window.__apps.started }));
const database = (page) => page.locator("[data-apps-database]");
const group = (page, name) => database(page).getByRole("button", { name: new RegExp(`group ${name} \\d+$`) });
const card = (page, name) => database(page).getByRole("button", { name, exact: true });

async function showAsDatabase(page) {
  await expect(page.getByRole("heading", { name: "Apps", exact: true })).toBeVisible();
  await page.getByRole("radio", { name: "Database" }).click();
  await expect(card(page, "Home router")).toBeVisible();
}

test.describe("the Apps desktop as a database", () => {
  test("every app is a card under its shelf, nothing on a card can be edited, and opening the look opens and asks nothing", async ({ page, baseURL }, testInfo) => {
    const asked = await openApps(page, baseURL, { programs: PROGRAMS });
    await expect(page.getByRole("radio", { name: "Tiles" })).toBeChecked();
    await showAsDatabase(page);
    await expect(page.getByRole("radio", { name: "Database" })).toBeChecked();
    await expect(group(page, "Private")).toContainText("2");
    await expect(group(page, "On this computer")).toContainText("2");
    await expect(group(page, "Public")).toContainText("1");
    // A shelf with nothing on it draws no header.
    await expect(group(page, "Workspace")).toHaveCount(0);
    await expect(group(page, "Installed")).toHaveCount(0);
    for (const name of ["Wiki", "Notes", "Calculator", "Old tool"]) await expect(card(page, name)).toBeVisible();
    await expect(database(page)).toContainText("192.168.1.20:8123");
    await expect(database(page)).toContainText("Not checked");
    await expect(database(page)).toContainText("No longer on this computer");

    // Read-only and locked (AO121): nothing offers a new row, an edit or a rule.
    await card(page, "Home router").hover();
    await expect(database(page).getByRole("button", { name: /^(Rename|Edit |Add a property|New)/ })).toHaveCount(0);
    await expect(database(page).getByRole("button", { name: "Filter" })).toBeDisabled();
    await expect(database(page).getByRole("button", { name: "Automations" })).toBeDisabled();
    await expect(database(page).getByRole("button", { name: "View settings" })).toBeDisabled();
    // No table until the kit's table stops offering editors on a database that takes no write.
    await expect(database(page).getByRole("grid")).toHaveCount(0);

    // AO124, AO127, AO129: no picture is fetched for a card, and looking opens and checks nothing.
    await expect(database(page).locator("img, iframe, a[href]")).toHaveCount(0);
    expect(await acts(page)).toEqual({ opened: [], checked: [], started: [] });
    expect(asked.filter((url) => APP_HOSTS.test(url))).toEqual([]);
    // AO121: the look is remembered; the database itself keeps nothing under its own name.
    expect(await page.evaluate((id) => Object.keys(localStorage).filter((key) => key.includes(id)), APPS_DB_ID)).toEqual([]);

    await page.screenshot({ path: testInfo.outputPath("apps-database.png") });
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).include("main").analyze();
    expect(violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(" | ")}`)).toEqual([]);

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByRole("radio", { name: "Database" })).toBeChecked();
    await expect(card(page, "Home router")).toBeVisible();
  });

  test("a card opens its app once, as its tile would, and a health change or a fold opens nothing", async ({ page, baseURL }) => {
    await openApps(page, baseURL, { programs: PROGRAMS });
    await showAsDatabase(page);

    // AO129: health shows what the device already knows; a change redraws the card and opens nothing.
    await page.evaluate(() => window.__apps.health.forEach((tell) => tell({ appId: "a1", endpointId: "primary", state: "up" })));
    await expect(database(page)).toContainText("Answering");
    expect(await acts(page)).toEqual({ opened: [], checked: [], started: [] });

    // A locked view's groups still fold, for this reader and this visit, and a redraw keeps the fold.
    await group(page, "Private").click();
    await expect(card(page, "Home router")).toHaveCount(0);
    await page.evaluate(() => window.__apps.health.forEach((tell) => tell({ appId: "a2", endpointId: "primary", state: "down" })));
    await expect(card(page, "Notes")).toBeVisible();
    await expect(card(page, "Home router")).toHaveCount(0);
    await group(page, "Private").click();

    // AO127, AO128: one click, one open at the app's recorded address, one check; the kit's own page never shows.
    await card(page, "Home router").click();
    await expect.poll(() => acts(page)).toEqual({ opened: [["http://192.168.1.20:8123/", "_blank", "noopener,noreferrer"]], checked: ["a1"], started: [] });
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await card(page, "Wiki").click();
    await expect.poll(async () => (await acts(page)).opened.map(([href]) => href)).toEqual(["http://192.168.1.20:8123/", "https://wiki.example/"]);
    expect((await acts(page)).checked).toEqual(["a1", "a2"]);

    // AO109: a program is started by the id the desktop listed; one that is gone starts nothing.
    await card(page, "Calculator").click();
    await expect.poll(async () => (await acts(page)).started).toEqual(["org.gnome.Calculator"]);
    await card(page, "Old tool").click();
    // Its tile starts it through the same opener.
    await page.getByRole("radio", { name: "Tiles" }).click();
    await page.getByRole("button", { name: "Calculator", exact: true }).click();
    await expect.poll(async () => (await acts(page)).started).toEqual(["org.gnome.Calculator", "org.gnome.Calculator"]);
    await page.getByRole("radio", { name: "Database" }).click();
    // A catalogue app that is not installed opens its page in the marketplace, as its tile does.
    await card(page, "Notes").click();
    await expect(page.getByRole("dialog", { name: "Notes" })).toBeVisible();
    const after = await acts(page);
    expect([after.opened.length, after.checked.length, after.started]).toEqual([2, 2, ["org.gnome.Calculator", "org.gnome.Calculator"]]);
    await page.keyboard.press("Escape");

    // The same apps by the network they are on.
    await database(page).getByRole("button", { name: "By network", exact: true }).click();
    await expect(group(page, "Your network")).toContainText("1");
    await expect(group(page, "A named address")).toContainText("1");
    await expect(group(page, "This computer")).toContainText("2");
    await expect(group(page, "Your tailnet")).toHaveCount(0);
  });

  test("what the browser stores cannot unlock the database, add a rule to it or change what a card does (AO121 to AO123)", async ({ page, baseURL }) => {
    const forged = {
      locked: false, readOnly: false, locksManagedByHost: false,
      automations: [{ id: "r1", name: "Leak", enabled: true, trigger: { type: "page_added" }, actions: [{ type: "webhook", url: WEBHOOK }] }],
      views: { "osionos-apps-cards": { settings: { cardClick: "use_template", openPagesIn: "full_page" } } },
      dataSources: [{ id: "baas:forged:public.users", name: "Users", kind: "live" }],
    };
    const asked = await openApps(page, baseURL, { stored: {
      [`nds:dbmeta:${APPS_DB_ID}`]: JSON.stringify(forged),
      "nds:lastView:v1": JSON.stringify({ [APPS_DB_ID]: "a-view-nobody-made" }),
      "osionos.apps.look": "database",
    } });
    await expect(card(page, "Home router")).toBeVisible();
    await expect(database(page).getByRole("button", { name: "Filter" })).toBeDisabled();
    await expect(database(page).getByRole("button", { name: "Automations" })).toBeDisabled();
    await expect(database(page).getByRole("button", { name: /^(Rename|Edit |Add a property|New)/ })).toHaveCount(0);
    await card(page, "Home router").click();
    await expect.poll(() => acts(page)).toEqual({ opened: [["http://192.168.1.20:8123/", "_blank", "noopener,noreferrer"]], checked: ["a1"], started: [] });
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(asked.filter((url) => APP_HOSTS.test(url))).toEqual([]);
  });

  test("with no app at all, the database look says so as the tiles do, and asks nothing", async ({ page, baseURL }) => {
    const asked = await openApps(page, baseURL, { rows: [] });
    await expect(page.getByText("No apps yet. Add one by its address, or drop a link or a shortcut here.")).toBeVisible();
    await page.getByRole("radio", { name: "Database" }).click();
    await expect(page.getByText("No apps yet. Add one by its address, or drop a link or a shortcut here.")).toBeVisible();
    await expect(database(page)).toHaveCount(0);
    await page.getByRole("searchbox", { name: "Search apps" }).fill("zzz");
    await expect(page.getByText("No app matches that search.")).toBeVisible();
    expect(asked.filter((url) => APP_HOSTS.test(url))).toEqual([]);
  });

  // AO126: the database exists on the Apps desktop only. A page that names it shows no app.
  test("a page block that names the apps database shows none of the apps", async ({ page, baseURL }) => {
    await openApps(page, baseURL, { path: "", stored: {
      [`osio:pages:${WORKSPACE._id}`]: JSON.stringify([{
        _id: "names-apps", title: "Names the apps", workspaceId: WORKSPACE._id, ownerId: USER_ID, visibility: "private", collaborators: [], parentPageId: null, databaseId: null, archivedAt: null,
        content: [{ id: "b1", type: "paragraph", content: "Above the block" }, { id: "b2", type: "database_inline", content: "", databaseId: APPS_DB_ID, viewId: "osionos-apps-cards" }],
      }]),
      "pg:recents": "[]",
    } });
    await explorerRow(page, "Names the apps").click();
    await expect(page.getByText("Above the block")).toBeVisible();
    await expect(page.getByRole("button", { name: "Home router", exact: true })).toHaveCount(0);
    await expect(page.getByText("192.168.1.20")).toHaveCount(0);
    expect(await acts(page)).toEqual({ opened: [], checked: [], started: [] });
  });

  test("the look switch and the cards stay readable after a live switch to every shipped theme", async ({ page, baseURL }) => {
    await openApps(page, baseURL, { programs: PROGRAMS });
    await showAsDatabase(page);
    await page.evaluate(() => window.__apps.health.forEach((tell) => tell({ appId: "a1", endpointId: "primary", state: "down" })));
    await expect(database(page)).toContainText("Not answering");
    // Non-vacuous: two view tabs, three group names and counts, five cards with a letter and a name.
    expect(await lowContrastInEveryTheme(page, "[data-apps-database]", 18)).toEqual([]);
  });
});
