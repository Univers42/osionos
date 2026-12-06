// Bot files (H4) in a browser: the Library's New menu writes a rule for one bot, the
// service receives that bot's id, and the row shows in the Bot files tab; the agent form
// picks a robot portrait and ticks the files attached to it. The service is the stub host
// of PLAYWRIGHT_AI_STUB, answered here.

import { expect, test } from "@playwright/test";

import { openRailItem } from "../support/rail.mjs";
import { openSettings } from "../support/settingsHelpers.mjs";

test.use({ serviceWorkers: "block" });

const botFilesTab = (library) => library.locator('[data-view-tab][aria-label="Bot files"]');
const AT = "2026-12-06T00:00:00.000Z";
const CUSTOM = {
  kind: "custom", id: "33333333-3333-4333-8333-333333333333", scope: "user", workspaceId: null, name: "Baker",
  description: "Bakery helper", tools: [], skills: [], version: 1, archived: false, needsReview: false, instructions: "Be brief.",
};

/** Answers the agents and bot-file routes of the AI host; returns the bodies POSTed to /context/items. */
async function stubBotFiles(page, files = []) {
  const posted = [];
  await page.route("https://ai.invalid/**", (route) => {
    const request = route.request();
    const call = `${request.method()} ${new URL(request.url()).pathname.replace("/api/ai", "")}`;
    if (/^GET \/workspaces\/[^/]+\/agents\/settings$/.test(call)) {
      return route.fulfill({ json: { agents_enabled: true, custom_agents_allowed: true } });
    }
    if (call === "GET /agents") return route.fulfill({ json: [{ id: "analyst", version: 1, name: "Analyst", description: "Reads data" }, CUSTOM] });
    if (call === `GET /agents/${CUSTOM.id}`) return route.fulfill({ json: CUSTOM });
    if (call === "GET /context/items") return route.fulfill({ json: { items: files } });
    if (call === "POST /context/items") {
      const body = request.postDataJSON();
      posted.push(body);
      return route.fulfill({ status: 201, json: { id: `f${posted.length}`, version: 1, updatedAt: AT, ...body } });
    }
    return route.fulfill({ status: 404, json: { error: { code: "not_found" } } });
  });
  return posted;
}

test("New → Bot rule writes a rule for one bot, and the Bot files tab lists it", async ({ page, baseURL }, testInfo) => {
  const posted = await stubBotFiles(page);
  await page.goto(baseURL, { waitUntil: "domcontentloaded" });
  await openRailItem(page, "Library");
  const library = page.getByRole("region", { name: "Library", exact: true });
  // The tab row overflows past Docs: assert the tab exists, the click scrolls it in.
  await expect(botFilesTab(library)).toHaveCount(1, { timeout: 20_000 });

  await library.getByRole("button", { name: "New", exact: true }).click();
  await page.getByRole("menu", { name: "New in the Library" }).getByRole("menuitem").filter({ hasText: "Bot rule" }).click();
  const editor = page.getByTestId("bot-file-editor");
  await expect(editor).toBeVisible();
  await editor.getByRole("combobox", { name: "Bot" }).click();
  await page.getByRole("option", { name: "Analyst" }).click();
  await editor.getByLabel("Rule text").fill("---\nname: units\ndescription: Units I use\n---\nAlways answer in metric units.");
  await page.getByTestId("bot-file-dialog").screenshot({ path: testInfo.outputPath("e2e-new-bot-rule.png") });
  await editor.getByRole("button", { name: "Save" }).click();

  await expect.poll(() => posted.length).toBe(1);
  expect(posted[0]).toMatchObject({ kind: "rule", slug: "units", agentId: "analyst", body: "Always answer in metric units." });
  await expect(page.getByTestId("bot-file-dialog")).toHaveCount(0);
  await botFilesTab(library).click();
  await expect(library.getByText("units").first()).toBeVisible();
  // The view switch cross-fades; the old view's Owner column leaving marks it settled.
  await expect(library.getByText("Owner", { exact: true })).toHaveCount(0);
  await library.screenshot({ path: testInfo.outputPath("e2e-bot-files-tab.png") });
});

test("the agent form picks a robot portrait and ticks the files attached to it", async ({ page, baseURL }, testInfo) => {
  await stubBotFiles(page, [
    { id: "f1", kind: "rule", agentId: CUSTOM.id, slug: "flour", name: "flour", description: "d", body: "Grams.", version: 1, updatedAt: AT },
    { id: "f2", kind: "style", agentId: null, slug: "style", name: "Style", description: "Style", body: "Short.", version: 1, updatedAt: AT },
  ]);
  await page.goto(baseURL, { waitUntil: "domcontentloaded" });
  await openSettings(page, "AI agents");
  const section = page.getByTestId("agents-section");
  await section.getByRole("button", { name: /Edit/ }).first().click();
  const form = page.getByTestId("agent-form");
  await form.getByRole("combobox", { name: "Portrait" }).click();
  await page.getByRole("option", { name: "Keeper" }).click();
  const files = form.getByTestId("agent-bot-files");
  await expect(files.getByRole("checkbox", { name: /flour/ })).toBeChecked();
  await expect(files.getByRole("checkbox", { name: /Style/ })).not.toBeChecked();
  await form.screenshot({ path: testInfo.outputPath("e2e-agent-form.png") });
});
