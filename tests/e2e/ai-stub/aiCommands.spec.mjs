/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   aiCommands.spec.mjs                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// AI Commands (H5, ruling HC36): a bot "command" file is a launcher row; "<slug> <text>" fills
// `$ARGUMENTS`, `{selection}` is replaced by the quoted selection (or a no-selection line), and
// Enter runs it as Quick AI: one run, posted only on that Enter, with no mode (HC34, HC35).

import { expect, test } from "@playwright/test";

import { openLauncher } from "../support/launcher.mjs";

test.use({ serviceWorkers: "block" });

const SERVER_ID = "11111111-1111-4111-8111-111111111111";
const RUN_ID = "22222222-2222-4222-8222-222222222222";
const AT = "2026-12-06T10:00:00.000Z";
const COMMAND = {
  id: "c1", kind: "command", slug: "tldr", name: "TL;DR", description: "Summarise in one line",
  body: "Summarise in one line: $ARGUMENTS\n\n{selection}", agentId: null, version: 1, updatedAt: AT,
};

const frame = (event, data) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

async function stubService(page) {
  const runs = [];
  await page.route("https://ai.invalid/**", (route) => {
    const request = route.request();
    const call = `${request.method()} ${new URL(request.url()).pathname.replace("/api/ai", "")}`;
    if (call === "POST /runs") {
      runs.push(request.postDataJSON());
      const body = [frame("run.started", { runId: RUN_ID }), frame("text.delta", { text: "Short." }), frame("done", {})].join("");
      return route.fulfill({ contentType: "text/event-stream", body });
    }
    if (call === "GET /context/items") return route.fulfill({ json: { items: [COMMAND] } });
    if (call === "POST /conversations") {
      return route.fulfill({ json: { id: SERVER_ID, workspace_id: "mock-ws-private-0", title: null, model: null, created_at: AT, updated_at: AT } });
    }
    if (call === "GET /conversations") return route.fulfill({ json: { conversations: [] } });
    if (call === "GET /agents") return route.fulfill({ json: [] });
    if (call === "GET /capabilities") return route.fulfill({ json: {} });
    return route.fulfill({ status: 404, json: { error: { code: "not_found" } } });
  });
  return runs;
}

test("'tldr <text>' ranks the AI command first and Enter runs it with the text as $ARGUMENTS", async ({ page, baseURL }) => {
  const runs = await stubService(page);
  await page.goto(baseURL, { waitUntil: "domcontentloaded" });
  const input = await openLauncher(page);
  await input.fill("tldr the moon landing");
  const first = page.getByRole("listbox", { name: "Results" }).getByRole("option").first();
  await expect(first).toHaveAccessibleName(/TL;DR/, { timeout: 15_000 });
  expect(runs).toEqual([]);

  await input.press("Enter");
  await expect(page.getByTestId("quick-ai-answer")).toContainText("Short.");
  expect(runs).toHaveLength(1);
  expect(runs[0]).not.toHaveProperty("mode");
  const sent = JSON.stringify(runs[0]);
  expect(sent).toContain("Summarise in one line: the moon landing");
  expect(sent).toContain("(no text was selected)");
  expect(sent).not.toContain("{selection}");
});
