// An app's widget inside a page (asap#282; ruling apps-os AO61, AO97 to AO103, AO107): the
// block names an app by id and the reader's side decides everything else. It is a frame only
// on the reader's own private page and only for one of the reader's own apps; anything else
// is a card that says "Not approved here" and asks nothing of the app. The marketplace route
// is mocked.

import { expect, test } from "@playwright/test";

import { activateFirstEditor, explorerRow, openSlashMenuFromEditor, selectSlashMenuEntry } from "../../browser/core/app.mjs";
import { USER_ID, WORKSPACE, giveTheAppABridgeOrigin, seedSession, stubRestOfTheBridge } from "../support/bridgeSession.mjs";

const SANDBOX = "allow-scripts allow-same-origin allow-forms allow-popups";
const REFERRER = "strict-origin-when-cross-origin";
const WIDGET_HOSTS = /^https?:\/\/[^/]*widgets\.example/;
const OWN = "c8dd2e5b-5db6-42f1-b659-3d3a6a04b6d3";
const PUBLISHED = "0f0e0d0c-0b0a-4a09-8807-060504030201";
const PLAIN = "7a6b5c4d-3e2f-4a1b-8c9d-0e1f2a3b4c5d";
const ref = (id = "") => `osionos-app:${id}`;
const block = (n, id) => ({ id: `w${n}`, type: "embed", content: ref(id) });

const row = (id, title, launchUrl, extra) => ({
  _id: id, title, surface: "app", workspaceId: "5a4b1c2d-1111-4111-8111-000000000001", visibility: "private",
  properties: [
    { key: "launchKind", label: "Launch kind", type: "text", value: "external" },
    { key: "launchUrl", label: "Launch URL", type: "url", value: launchUrl },
    { key: "surfaces", label: "Surfaces", type: "text", value: { window: true, widget: { path: "/tile", w: 3, h: 2 } } },
    ...extra,
  ],
});
const CUSTOM = [{ key: "custom", label: "Custom", type: "checkbox", value: true }];
// What someone else published: in every reader's catalogue, with a widget, and not the reader's.
const published = { ...row(PUBLISHED, "Published", "https://published.widgets.example/", [{ key: "published", label: "Published", type: "checkbox", value: true }, { key: "identifier", label: "Identifier", type: "text", value: "published-app" }]), visibility: "public" };
// Rows that call themselves custom and are not the reader's: one names another owner, one is published.
const FOREIGN = "2b1a0f9e-8d7c-4b6a-9f5e-4d3c2b1a0f9e";
const LOUD = "3c2b1a0f-9e8d-4c7b-8a6f-5e4d3c2b1a0f";
const foreign = { ...row(FOREIGN, "Foreign", "https://foreign.widgets.example/", CUSTOM), ownerId: "someone-else", visibility: "shared" };
const loud = { ...row(LOUD, "Loud", "https://loud.widgets.example/", CUSTOM), visibility: "public" };
const CATALOGUE = [row(OWN, "Clock", "https://clock.widgets.example/board", CUSTOM), row(PLAIN, "Plain", "http://plain.widgets.example/", CUSTOM), published, foreign, loud];

/** Opens the seeded page as the signed-in reader, who owns it unless the page says otherwise.
 *  Returns every URL asked for; widget hosts answer a small page, or nothing while `silent`. */
async function openPage(page, baseURL, pages, { title = "Mine", silent = false } = {}) {
  const asked = [];
  page.on("request", (request) => asked.push(request.url()));
  await giveTheAppABridgeOrigin(page, new URL(baseURL).origin);
  await seedSession(page, {});
  await stubRestOfTheBridge(page);
  await page.route("**/api/marketplace/apps", (route) => route.fulfill({ json: CATALOGUE }));
  await page.route(WIDGET_HOSTS, (route) => (silent ? undefined : route.fulfill({ contentType: "text/html", body: `<!doctype html><title>w</title><h1>${new URL(route.request().url()).hostname}</h1>` })));
  await page.addInitScript(({ ws, owner, entries }) => {
    localStorage.setItem(`osio:pages:${ws}`, JSON.stringify(entries.map((entry) => ({
      workspaceId: ws, ownerId: owner, visibility: "private", collaborators: [], parentPageId: null, databaseId: null, archivedAt: null, ...entry,
    }))));
    localStorage.setItem("pg:recents", "[]");
  }, { ws: WORKSPACE._id, owner: USER_ID, entries: pages });
  await page.goto(baseURL, { waitUntil: "domcontentloaded" });
  await explorerRow(page, title).click();
  return asked;
}
const toWidgets = (asked) => asked.filter((url) => WIDGET_HOSTS.test(url));
const catalogueReads = (asked) => asked.filter((url) => new URL(url).pathname === "/api/marketplace/apps");
const held = (page) => page.locator('[data-app-widget="held"]');

test.describe("an app widget inside a page", () => {
  test("the reader's own app on the reader's own private page is one frame, with nothing to open it", async ({ page, baseURL }) => {
    const asked = await openPage(page, baseURL, [{ _id: "mine", title: "Mine", content: [block(1, OWN)] }]);
    const card = page.getByRole("article", { name: "Clock widget" });
    await expect(card).toHaveAttribute("data-widget-stage", "shown");
    const frames = page.locator("article iframe");
    await expect(frames).toHaveCount(1);
    await expect(frames).toHaveAttribute("name", "osio-widget");
    await expect(frames).toHaveAttribute("sandbox", SANDBOX);
    await expect(frames).toHaveAttribute("referrerpolicy", REFERRER);
    expect(await frames.getAttribute("allow")).toBeNull();
    await expect(frames).toHaveAttribute("src", "https://clock.widgets.example/tile");
    // AO101: a card someone else may have placed starts nothing and checks nothing.
    await expect(card.locator("a, button")).toHaveCount(0);
    expect(toWidgets(asked)).toEqual(["https://clock.widgets.example/tile"]);
    expect(asked.filter((url) => /app-health|\/health/.test(url))).toEqual([]);
  });

  test("an app someone else published is not approved, whatever the page says (AO97)", async ({ page, baseURL }) => {
    const asked = await openPage(page, baseURL, [{ _id: "mine", title: "Mine", content: [block(1, PUBLISHED), block(2, "11111111-2222-4333-8444-555555555555"), block(3, FOREIGN), block(4, LOUD)] }]);
    await expect(held(page)).toHaveCount(4);
    await expect(held(page).first()).toContainText("Not approved here");
    await expect(page.locator("article iframe")).toHaveCount(0);
    expect(toWidgets(asked)).toEqual([]);
  });

  for (const [name, fields] of [
    ["shared with others", { visibility: "shared" }],
    ["that does not say whose it is", { visibility: null }],
  ]) {
    test(`a page ${name} draws no widget and reads no app list (AO99)`, async ({ page, baseURL }) => {
      const asked = await openPage(page, baseURL, [{ _id: "theirs", title: "Theirs", content: [block(1, OWN), block(2)], ...fields }], { title: "Theirs" });
      await expect(held(page)).toHaveCount(2);
      await expect(held(page).first()).toContainText("Not approved here");
      await expect(page.getByRole("group", { name: "Pick an app widget" })).toHaveCount(0);
      expect(toWidgets(asked)).toEqual([]);
      expect(catalogueReads(asked)).toEqual([]);
    });
  }

  test("twenty blocks read the app list once, and wait their turn two at a time (AO100, AO102)", async ({ page, baseURL }) => {
    const blocks = Array.from({ length: 20 }, (_, n) => block(n, OWN));
    const asked = await openPage(page, baseURL, [{ _id: "mine", title: "Mine", content: blocks }], { silent: true });
    await expect(page.locator('article[data-widget-stage="loading"]')).toHaveCount(2);
    await page.waitForTimeout(600);
    await expect(page.locator('article[data-widget-stage="loading"]')).toHaveCount(2);
    expect(catalogueReads(asked)).toHaveLength(1);
    expect(toWidgets(asked)).toHaveLength(2);
  });

  test("the slash command makes a block that offers the reader's own widgets, and no one else's (AO107)", async ({ page, baseURL }) => {
    const asked = await openPage(page, baseURL, [{ _id: "mine", title: "Mine", content: [{ id: "p1", type: "paragraph", content: "" }] }]);
    const editor = await activateFirstEditor(page);
    await openSlashMenuFromEditor(editor, "/app widget");
    await selectSlashMenuEntry(page, "App widget");
    await expect(page.locator('input[type="url"]')).toHaveCount(0);
    const picker = page.getByRole("group", { name: "Pick an app widget" });
    await expect(picker.getByRole("button")).toHaveCount(2);
    await expect(picker.getByRole("button", { name: /Clock/ })).toBeVisible();
    await expect(picker.getByRole("button", { name: /Plain/ })).toBeVisible();
    await expect(picker.getByRole("button", { name: /Published|Foreign|Loud/ })).toHaveCount(0);
    expect(toWidgets(asked)).toEqual([]);
    await picker.getByRole("button", { name: /Clock/ }).click();
    await expect(page.getByRole("article", { name: "Clock widget" })).toHaveAttribute("data-widget-stage", "shown");
    await expect(page.locator("article iframe")).toHaveCount(1);
    // The block has no link to replace or open: none of the embed block's own controls (AO101).
    await page.getByRole("article", { name: "Clock widget" }).hover();
    await expect(page.getByRole("button", { name: "Replace link" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Open link in a new tab" })).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  // The owner's rule (2026-12-16): contrast holds after a live theme switch, in every theme.
  // Caveat: the ground is the stack of background colours under the text, blended where they
  // are see-through; a background picture or a backdrop blur is not in the number.
  test("the card, the picker and the widget tiles stay readable after a live switch to every shipped theme", async ({ page, baseURL }) => {
    await openPage(page, baseURL, [{ _id: "mine", title: "Mine", content: [block(1, PUBLISHED), block(2), block(3, OWN), block(4, PLAIN)] }]);
    await expect(page.getByRole("article", { name: "Clock widget" })).toHaveAttribute("data-widget-stage", "shown");
    await expect(page.getByRole("article", { name: "Plain widget" })).toContainText("not https");
    const names = await page.evaluate(async () => (await import("/src/shared/config/themes/index.ts")).SHIPPED_THEMES.map((theme) => theme.name));
    expect(names.length).toBeGreaterThan(5);
    const low = [];
    for (const name of names) {
      await page.evaluate(async (wanted) => {
        const { SHIPPED_THEMES } = await import("/src/shared/config/themes/index.ts");
        const { compileTheme } = await import("/src/shared/config/themeDoc.ts");
        const { applyCompiledTheme } = await import("/src/shared/config/themeApply.ts");
        applyCompiledTheme(compileTheme(SHIPPED_THEMES.find((theme) => theme.name === wanted)));
      }, name);
      // Past any colour transition the theme starts.
      await page.waitForTimeout(350);
      low.push(...(await page.evaluate((theme) => {
        const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
        const rgba = (color) => { pen.clearRect(0, 0, 1, 1); pen.fillStyle = "#000"; pen.fillStyle = color; pen.fillRect(0, 0, 1, 1); const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data; return [r, g, b, a / 255]; };
        const over = ([r, g, b, a], [R, G, B]) => [r * a + R * (1 - a), g * a + G * (1 - a), b * a + B * (1 - a)];
        const ground = (el) => { const layers = []; for (let node = el; node; node = node.parentElement) { const c = rgba(getComputedStyle(node).backgroundColor); if (c[3] > 0) layers.push(c); if (c[3] === 1) break; } return layers.reduceRight((under, layer) => over(layer, under), [255, 255, 255]); };
        const light = (c) => { const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const found = [];
        let measured = 0;
        for (const root of document.querySelectorAll('[data-app-widget], [role="group"][aria-label="Pick an app widget"], article[aria-label$=" widget"]')) {
          for (const el of [root, ...root.querySelectorAll("*")]) {
            const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join("");
            if (!text || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
            measured += 1;
            const back = ground(el);
            const ink = over(rgba(getComputedStyle(el).color), back);
            const [hi, lo] = [light(ink), light(back)].sort((a, b) => b - a);
            const ratio = (hi + 0.05) / (lo + 0.05);
            if (ratio < 4.5) found.push(`${theme}: "${text.slice(0, 24)}" ${ratio.toFixed(2)}`);
          }
        }
        // Non-vacuous: the card's two texts, the picker's label and buttons, both tiles' bars and the held tile's note.
        if (measured < 9) found.push(`${theme}: only ${measured} texts measured`);
        return found;
      }, name)));
    }
    expect(low).toEqual([]);
  });
});
