/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   quickAi.spec.mjs                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Quick AI (H5): Tab on a typed launcher query asks the bot in place. Ruling HC34 (amends
// PM16/LC20/LC22): nothing is posted while typing, one run is posted on the explicit Tab. HC35:
// the run carries no mode. HC37/HC43: a proposed launcher change shows its exact payload and
// writes nothing until Apply. Lives in ai-stub/ because the service URL is a build switch.

import { expect, test } from "@playwright/test";

import { openFreshPage } from "../../browser/core/app.mjs";
import { openLauncher } from "../support/launcher.mjs";

test.use({ serviceWorkers: "block" });

const SERVER_ID = "11111111-1111-4111-8111-111111111111";
const RUN_ID = "22222222-2222-4222-8222-222222222222";
const AT = "2026-12-06T10:00:00.000Z";

const frame = (event, data) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
const streamOf = (text) => [frame("run.started", { runId: RUN_ID }), frame("text.delta", { text }), frame("done", {})].join("");

/** Answers the AI host with `answer` for every run; returns the calls and the run bodies seen. */
async function stubService(page, answer) {
  const seen = { calls: [], runs: [] };
  await page.route("https://ai.invalid/**", (route) => {
    const request = route.request();
    const call = `${request.method()} ${new URL(request.url()).pathname.replace("/api/ai", "")}`;
    seen.calls.push(call);
    if (call === "POST /runs") {
      seen.runs.push(request.postDataJSON());
      return route.fulfill({ contentType: "text/event-stream", body: streamOf(answer) });
    }
    if (call === "POST /conversations") {
      return route.fulfill({ json: { id: SERVER_ID, workspace_id: "mock-ws-private-0", title: null, model: null, created_at: AT, updated_at: AT } });
    }
    if (call === "GET /conversations") return route.fulfill({ json: { conversations: [] } });
    if (call === "GET /agents") return route.fulfill({ json: [] });
    if (call === "GET /capabilities") return route.fulfill({ json: {} });
    return route.fulfill({ status: 404, json: { error: { code: "not_found" } } });
  });
  return seen;
}

test("Tab asks Binocle in place: one run, posted only on Tab, with no mode; ⌘J continues in chat", async ({ page, baseURL }) => {
  const seen = await stubService(page, "Hello from Quick AI.");
  await openFreshPage(page, baseURL);
  const input = await openLauncher(page);
  await input.pressSequentially("Say hello");
  await page.waitForTimeout(500);
  expect(seen.runs).toEqual([]);

  await input.press("Tab");
  await expect(page.getByTestId("quick-ai-answer")).toContainText("Hello from Quick AI.");
  await expect(page.getByTestId("quick-ai-status")).toHaveText("Done");
  expect(seen.runs).toHaveLength(1);
  expect(seen.runs[0]).not.toHaveProperty("mode");
  expect(JSON.stringify(seen.runs[0])).toContain("Say hello");

  await page.getByTestId("quick-ai").press("ControlOrMeta+j");
  await expect(page.getByTestId("quick-ai")).toBeHidden();
  await expect(page.locator('[data-role="assistant"]').last()).toContainText("Hello from Quick AI.");
  expect(seen.runs).toHaveLength(1);
});

test("LC2: Tab pressed before the list chunk mounts still asks Quick AI with the typed text", async ({ page, baseURL }) => {
  const seen = await stubService(page, "Early answer.");
  await page.route("**/LauncherResults*", async (route) => { await new Promise((resolve) => setTimeout(resolve, 500)); await route.fallback(); });
  await openFreshPage(page, baseURL);
  await page.keyboard.press("Control+k");
  await page.keyboard.type("Say hello early");
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("quick-ai-answer")).toContainText("Early answer.");
  expect(seen.runs).toHaveLength(1);
  expect(JSON.stringify(seen.runs[0])).toContain("Say hello early");
});

test("a proposed launcher change shows the exact payload, drops unknown steps, and Discard writes nothing", async ({ page, baseURL }) => {
  const proposal = {
    aliases: [{ alias: "prefs", commandId: "file.settings" }],
    workflows: [{ name: "Tidy", commandIds: ["openSettings", "no.such.command"] }],
  };
  await stubService(page, `Here you go.\n\n\`\`\`launcher-change\n${JSON.stringify(proposal)}\n\`\`\``);
  const writes = [];
  page.on("request", (request) => {
    if (request.method() !== "GET" && request.url().includes("/api/account/launcher-settings")) writes.push(request.url());
  });
  await openFreshPage(page, baseURL);
  const input = await openLauncher(page);
  // A paste then an immediate Tab: the handler must read the live input, not a stale render.
  await input.fill("Make me a prefs alias");
  await input.press("Tab");

  const card = page.getByTestId("launcher-change-card");
  await expect(card).toBeVisible();
  const payload = JSON.parse(await page.getByTestId("launcher-change-payload").textContent());
  expect(payload.aliases).toEqual([{ alias: "prefs", commandId: "file.settings" }]);
  expect(payload.workflows).toEqual([{ name: "Tidy", commandIds: ["openSettings"] }]);
  await expect(card).toContainText('step "no.such.command" is not a known command');

  await card.getByRole("button", { name: "Discard" }).click();
  await expect(card).toBeHidden();
  expect(writes).toEqual([]);
  const stored = await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("osionos:launcher:prefs")));
  expect(stored).toEqual([]);
});
