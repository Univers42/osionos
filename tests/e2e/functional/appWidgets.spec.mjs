// Widgets on the Apps desktop (asap#282; ruling apps-os AO58, AO59, AO61 to AO63): an app's
// widget is a sandboxed frame from the app's own https address, loaded when it nears the screen
// and never more than four at a time; an address that may not be framed is a card that opens
// the app instead, and nothing is asked of it. The marketplace routes are mocked.

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { giveTheAppABridgeOrigin, seedSession, stubRestOfTheBridge } from "../support/bridgeSession.mjs";

const SANDBOX = "allow-scripts allow-same-origin allow-forms allow-popups";
const REFERRER = "strict-origin-when-cross-origin";
const WIDGET_HOSTS = /^https?:\/\/[^/]*widgets\.example/;

const widgetRow = (id, title, launchUrl, widget = { path: "/tile", w: 3, h: 2 }) => ({
  _id: id, title, surface: "app", workspaceId: "5a4b1c2d-1111-4111-8111-000000000001", visibility: "private",
  properties: [
    { key: "custom", label: "Custom", type: "checkbox", value: true },
    { key: "launchKind", label: "Launch kind", type: "text", value: "external" },
    { key: "launchUrl", label: "Launch URL", type: "url", value: launchUrl },
    ...(widget ? [{ key: "surfaces", label: "Surfaces", type: "text", value: { window: true, widget } }] : []),
  ],
});

/** Opens the Apps desktop over `rows`. Widget hosts answer a small page, at once or when `hold`
 *  releases them; returns every URL the page asked for and the held answers. */
async function openDesktop(page, baseURL, rows, { hold = false, onPatch } = {}) {
  const asked = [];
  const held = [];
  const state = { hold };
  page.on("request", (request) => asked.push(request.url()));
  await giveTheAppABridgeOrigin(page, new URL(baseURL).origin);
  await seedSession(page, {});
  await stubRestOfTheBridge(page);
  await page.route("**/api/marketplace/apps", (route) => route.fulfill({ json: rows }));
  await page.route("**/api/marketplace/apps/*", (route) => (route.request().method() === "PATCH" && onPatch ? onPatch(route) : route.fulfill({ json: {} })));
  await page.route(WIDGET_HOSTS, (route) => {
    const answer = () => route.fulfill({ contentType: "text/html", body: `<!doctype html><title>w</title><h1>${new URL(route.request().url()).hostname}</h1>` });
    if (state.hold) held.push(answer);
    else void answer();
  });
  await page.goto(`${baseURL}?home=apps`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Apps", exact: true })).toBeVisible();
  const release = async () => {
    state.hold = false;
    while (held.length > 0) await held.shift()();
  };
  return { asked, held, release };
}

const toWidgets = (asked) => asked.filter((url) => WIDGET_HOSTS.test(url));

test.describe("widgets on the Apps desktop", () => {
  test("a public https widget is framed with exactly what the ruling allows, and names its host", async ({ page, baseURL }, testInfo) => {
    await openDesktop(page, baseURL, [widgetRow("clock", "Clock", "https://clock.widgets.example/board")]);
    await expect(page.getByRole("heading", { name: /Widgets/ })).toContainText("1");
    const card = page.getByRole("article", { name: "Clock widget" });
    await expect(card).toHaveAttribute("data-widget-stage", "shown");
    const frame = card.locator("iframe");
    await expect(frame).toHaveAttribute("src", "https://clock.widgets.example/tile");
    await expect(frame).toHaveAttribute("sandbox", SANDBOX);
    await expect(frame).toHaveAttribute("referrerpolicy", REFERRER);
    expect(await frame.getAttribute("allow")).toBeNull();
    await expect(frame).toHaveAttribute("name", "osio-widget");
    await expect(card.frameLocator("iframe").getByRole("heading", { name: "clock.widgets.example" })).toBeVisible();
    await expect(card.getByText("clock.widgets.example", { exact: true })).toBeVisible();
    await expect(card.getByRole("link", { name: "Open Clock as app" })).toHaveAttribute("href", "https://clock.widgets.example/board");
    // The app is still a tile on Private.
    await expect(page.getByRole("heading", { name: /Private/ })).toContainText("1");
    await page.screenshot({ path: testInfo.outputPath("widgets-one.png") });
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).include("main").exclude("iframe").analyze();
    expect(violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(" | ")}`)).toEqual([]);
  });

  test("an http or private address is a card that opens the app, and nothing is asked of it", async ({ page, baseURL }, testInfo) => {
    const { asked } = await openDesktop(page, baseURL, [
      widgetRow("plain", "Plain", "http://plain.widgets.example/"),
      widgetRow("nas", "Nas", "https://192.168.1.20:8123/"),
    ]);
    const plain = page.getByRole("article", { name: "Plain widget" });
    await expect(plain).toHaveAttribute("data-widget-stage", "held");
    await expect(plain.getByText("Its address is not https, so it is not shown inside the page.")).toBeVisible();
    await expect(plain.getByRole("link", { name: "Open as app: Plain" })).toHaveAttribute("href", "http://plain.widgets.example/");
    const nas = page.getByRole("article", { name: "Nas widget" });
    await expect(nas.getByText("It lives on a private network, so it is not shown inside the page.")).toBeVisible();
    await expect(nas.getByText("192.168.1.20:8123", { exact: true })).toBeVisible();
    await expect(page.locator("article iframe")).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath("widgets-held.png") });
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).include("main").analyze();
    expect(violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(" | ")}`)).toEqual([]);
    expect(asked.filter((url) => /plain\.widgets\.example|192\.168\.1\.20/.test(url))).toEqual([]);
  });

  test("widgets load four at a time, and one far down the page only when it is scrolled to", async ({ page, baseURL }) => {
    const rows = Array.from({ length: 40 }, (_, n) => widgetRow(`w${n}`, `W${n}`, `https://w${n}.widgets.example/`));
    const { asked, release } = await openDesktop(page, baseURL, rows, { hold: true });
    await expect(page.getByRole("heading", { name: /Widgets/ })).toContainText("40");
    // Every card on screen is drawn before any frame answers.
    await expect(page.getByRole("article", { name: "W0 widget" })).toBeVisible();
    await expect.poll(() => toWidgets(asked).length).toBe(4);
    await expect(page.locator('article[data-widget-stage="loading"]')).toHaveCount(4);
    await page.waitForTimeout(400);
    expect(toWidgets(asked).length).toBe(4);
    await release();
    await expect(page.getByRole("article", { name: "W0 widget" })).toHaveAttribute("data-widget-stage", "shown");
    // Each one asked for is shown; a card drawn ahead of the scroll but not near the screen still waits.
    await expect(page.locator('article[data-widget-stage="loading"]')).toHaveCount(0);
    await expect.poll(async () => (await page.locator('article[data-widget-stage="shown"]').count()) === toWidgets(asked).length).toBe(true);
    expect(toWidgets(asked).length).toBeGreaterThan(4);
    // The last line of widgets is far below: it was never asked for.
    expect(asked.some((url) => url.startsWith("https://w39.widgets.example/"))).toBe(false);
    await page.getByRole("region", { name: "Apps desktop" }).locator("div.overflow-y-auto").evaluate((node) => node.scrollTo(0, 4000));
    await expect(page.getByRole("article", { name: "W39 widget" })).toHaveAttribute("data-widget-stage", "shown");
    expect(asked.some((url) => url.startsWith("https://w39.widgets.example/tile"))).toBe(true);
  });

  test("the editor gives an app a widget, checks it at once, and shows the bridge's own refusal", async ({ page, baseURL }) => {
    const rows = [widgetRow("notes", "Notes", "https://notes.widgets.example/", null)];
    const patches = [];
    let refuse = true;
    await openDesktop(page, baseURL, rows, {
      onPatch: (route) => {
        const body = route.request().postDataJSON();
        patches.push(body);
        if (refuse) return route.fulfill({ status: 400, json: { ok: false, message: "A widget is shown inside the app, so it cannot come from the app's own site." } });
        rows[0] = { ...rows[0], properties: body.properties };
        return route.fulfill({ json: rows[0] });
      },
    });
    await expect(page.getByRole("heading", { name: /Widgets/ })).toHaveCount(0);
    await page.getByRole("button", { name: "Notes: details" }).click({ force: true });
    const editor = page.getByRole("dialog", { name: "Edit draft app" });
    await editor.getByLabel("Show a widget on the Apps desktop").check();
    await expect(editor.getByText(/sign in inside the widget/)).toBeVisible();
    await editor.getByLabel("Widget path").fill("tile");
    await editor.getByRole("button", { name: "Save" }).click();
    await expect(editor.getByText("A widget path starts with one / and stays on the app's own address.")).toBeVisible();
    expect(patches).toEqual([]);
    await editor.getByLabel("Widget path").fill("/tile");
    await editor.getByLabel("Width (tiles)").fill("4");
    await editor.getByRole("button", { name: "Save" }).click();
    await expect(editor.getByText("A widget is shown inside the app, so it cannot come from the app's own site.")).toBeVisible();
    refuse = false;
    await editor.getByRole("button", { name: "Save" }).click();
    await expect.poll(() => patches.length).toBe(2);
    expect(patches[1].properties.find((property) => property.key === "surfaces").value).toEqual({ window: true, widget: { path: "/tile", w: 4, h: 2 } });
    await editor.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("heading", { name: /Widgets/ })).toContainText("1");
    await expect(page.getByRole("article", { name: "Notes widget" }).locator("iframe")).toHaveAttribute("src", "https://notes.widgets.example/tile");
  });
});
