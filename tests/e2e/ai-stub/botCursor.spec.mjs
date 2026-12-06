// The bot cursor in a browser (bots BT12-BT14): the starter's own run stream names the block
// a write made, and the starter's view draws the robot's caret and name chip there and
// flashes that block in its tint. The service is the stub host of PLAYWRIGHT_AI_STUB.
// Caveat: no bridge and no peer run here, so this proves the starter's side and that the
// client sends nothing for the cursor; that a peer never gets the frame is the service
// suite's test (autoRun.test.ts, the run stream is owner-gated).

import { expect, test } from "@playwright/test";

import { explorerRow, shown } from "../../browser/core/app.mjs";
import { seedPages } from "../support/embedSeed.mjs";

test.use({ serviceWorkers: "block" });

const CHAT_KEY = "osionos.chat.v1";
const CONVERSATION_ID = "conv-bot-cursor";
const SERVER_ID = "11111111-1111-4111-8111-111111111112";
const RUN_ID = "22222222-2222-4222-8222-222222222223";
const TITLE = "Cursor chat";
const PAGE_TITLE = "Cursor page";
const PAGE_ID = "44444444-4444-4444-8444-444444444446";
const BLOCKS = ["Alpha block", "Beta block", "Gamma block"].map((content, i) => ({ id: `b${i}`, type: "paragraph", content }));
const ANALYST = { kind: "builtin", id: "analyst", name: "Analyst", version: 1, scope: null };

const frame = (event, data) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
const STREAM = [
  frame("run.started", { runId: RUN_ID, agent: ANALYST }),
  frame("write.applied", {
    approvalId: "a1-33333333-3333-4333-8333-333333333333", tool: "add_blocks", target: PAGE_ID, blockId: "b1",
    summary: "Added a block", decidedBy: "auto:accept_edits", undoable: true, agent: ANALYST,
  }),
  frame("done", {}),
].join("");

async function stubService(page) {
  const seen = [];
  await page.route("https://ai.invalid/**", (route) => {
    const request = route.request();
    const call = `${request.method()} ${new URL(request.url()).pathname.replace("/api/ai", "")}`;
    seen.push(call);
    if (call === "POST /runs") return route.fulfill({ contentType: "text/event-stream", body: STREAM });
    if (call === "GET /capabilities") return route.fulfill({ json: {} });
    if (call.endsWith("/mode")) return route.fulfill({ json: { mode: "accept_edits", anchorPageId: null } });
    if (call.endsWith("/applied")) return route.fulfill({ json: { items: [] } });
    return route.fulfill({ status: 404, json: { error: { code: "not_found" } } });
  });
  return seen;
}

/** Times, in page time, when the applied row and the block flash first appear. */
function watchTimes() {
  const at = {};
  new MutationObserver(() => {
    const now = performance.now();
    if (at.row === undefined && document.querySelector('[data-testid="chat-applied-write"]')) at.row = now;
    if (at.flash === undefined && document.querySelector('[data-block-id="b1"][data-bot-flash]')) at.flash = now;
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-bot-flash", "data-testid"] });
  Object.assign(window, { __botCursorTimes: at });
}

test("the starter's view draws the bot cursor on the block its write made and flashes it", async ({ page, baseURL }, testInfo) => {
  const seen = await stubService(page);
  await seedPages(page, [{ _id: PAGE_ID, title: PAGE_TITLE, content: BLOCKS }]);
  await page.addInitScript(([key, chat]) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(chat));
    localStorage.setItem("osio.ai.modes", "1");
  }, [CHAT_KEY, (() => {
    const at = new Date().toISOString();
    return { conversations: [{ id: CONVERSATION_ID, projectId: null, title: TITLE, serverConversationId: SERVER_ID, createdAt: at, updatedAt: at }], messages: [] };
  })()]);
  await page.addInitScript(watchTimes);
  await page.goto(baseURL, { waitUntil: "domcontentloaded" });
  await explorerRow(page, PAGE_TITLE).click();
  await expect(shown(page, '[data-block-id="b1"]').first()).toBeVisible();
  await page.locator('button[title="Split right"]').first().click();
  await page.getByRole("tab", { name: /^Conversations/ }).click();
  await page.locator('[data-sidebar-panel="conversations"]').getByRole("button", { name: TITLE }).first().click();
  const box = page.getByPlaceholder("Ask Binocle…");
  await box.fill("Add a block");
  await box.press("Enter");

  const cursor = page.getByTestId("bot-cursor");
  await expect(cursor).toBeVisible();
  await expect(cursor).toHaveAttribute("data-bot", "analyst");
  await expect(cursor).toContainText("Analyst");
  await expect(shown(page, '[data-block-id="b1"][data-bot-flash="analyst"]')).toHaveCount(1);
  await expect(page.locator(".collab-layer [data-bot], .collab-layer [data-block]")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("bot-cursor.png") });

  // Within one frame of the write's row (60 Hz): the flash is set in the frame the block is found.
  const times = await page.evaluate(() => window.__botCursorTimes);
  expect(times.flash - times.row).toBeLessThan(17);
  // Nothing about the cursor leaves the client: the only write call is the run itself.
  expect(seen.filter((call) => !call.startsWith("GET "))).toEqual(["POST /runs"]);

  // It goes away on its own, and the flash with it.
  await expect(cursor).toHaveCount(0, { timeout: 8_000 });
  await expect(page.locator("[data-bot-flash]")).toHaveCount(0);
});
