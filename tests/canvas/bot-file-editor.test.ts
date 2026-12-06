// H4: the bot-file editor — the markdown text of one kind, the bot it is attached to,
// the check it runs before a request, and the words a refusal is said in.

import assert from "node:assert/strict";
import test from "node:test";

import "./support/memory-local-storage.ts";

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { AiError } from "@/features/ai/api/aiContract";
import { botFileFailure, type BotFile } from "@/features/ai/api/botFilesClient";
import { BotFileEditor } from "@/features/ai/ui/BotFileEditor";
import { botChoices } from "@/widgets/database-view/model/libraryBotFileRows";

const BOTS = [{ id: "analyst", name: "Analyst" }, { id: "a1", name: "Mine" }];
const RULE: BotFile = {
  id: "r1", kind: "rule", agentId: "analyst", slug: "units", name: "units", description: "Units",
  body: "METRICBODY", version: 2, updatedAt: "2026-12-06T00:00:00.000Z",
};
const render = (props: Partial<React.ComponentProps<typeof BotFileEditor>>) =>
  renderToStaticMarkup(React.createElement(BotFileEditor, { kind: "rule", bots: BOTS, onDone: () => {}, ...props }));

test("a new file starts from its kind's template, for all bots, with no Archive", () => {
  const html = render({});
  assert.match(html, /Always answer in metric units\./);
  assert.match(html, /All bots/);
  assert.match(html, />Save</);
  assert.doesNotMatch(html, /Archive/);
});

test("a new file can start attached to the bot it was made for", () => {
  assert.match(render({ agentId: "a1" }), /Mine/);
});

test("an existing file shows its front matter and body, its bot, and Archive", () => {
  const html = render({ file: RULE });
  assert.match(html, /name: units/);
  assert.match(html, /METRICBODY/);
  assert.match(html, /Analyst/);
  assert.match(html, />Archive</);
});

test("a refusal is a sentence, never a bare code", () => {
  assert.match(botFileFailure(new AiError(409, "context_exists", "x")), /already/);
  assert.match(botFileFailure(new AiError(404, "agent_not_found", "x")), /bot/);
  assert.match(botFileFailure(new AiError(500, "what_is_this", "x")), /what_is_this/);
  assert.match(botFileFailure(new Error("offline")), /reach/);
});

test("a file attaches to a built-in or the viewer's own agent, never a workspace one", () => {
  const choices = botChoices([
    { id: "analyst", name: "Analyst", scope: "builtin" },
    { id: "a1", name: "Mine", scope: "user" },
    { id: "w1", name: "Shared", scope: "workspace" },
  ]);
  assert.deepEqual(choices, [{ id: "analyst", name: "Analyst" }, { id: "a1", name: "Mine" }]);
});
