// H4: a custom agent's portrait is one of the robots (a closed set, never a URL), kept on
// this device; the agent form lists the viewer's bot files and which are attached to it.

import assert from "node:assert/strict";
import test from "node:test";

import "./support/memory-local-storage.ts";

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import type { BotFile } from "@/features/ai/api/botFilesClient";
import { useAgentPortraits } from "@/features/ai/model/agentPortraits";
import { AgentBotFiles } from "@/features/settings/ai/AgentBotFiles";
import { AgentForm } from "@/features/settings/ai/AgentForm";

const file = (id: string, agentId: string | null, name: string): BotFile => ({
  id, kind: "rule", agentId, slug: name, name, description: "d", body: "b", version: 1, updatedAt: "2026-12-06T00:00:00.000Z",
});

test("a portrait is a robot key; anything else is ignored, and none is cleared", () => {
  const { setPortrait } = useAgentPortraits.getState();
  setPortrait("a1", "writer");
  assert.equal(useAgentPortraits.getState().portraits.a1, "writer");
  setPortrait("a1", "https://evil.example/x.png" as never);
  assert.equal(useAgentPortraits.getState().portraits.a1, "writer");
  setPortrait("a1", null);
  assert.equal(useAgentPortraits.getState().portraits.a1, undefined);
  setPortrait("a2", "keeper");
  assert.match(localStorage.getItem("osionos-agent-portraits") ?? "", /keeper/);
});

test("the agent form lists the viewer's files: attached here, elsewhere, or for every bot", () => {
  const html = renderToStaticMarkup(React.createElement(AgentBotFiles, {
    agentId: "a1",
    files: [file("f1", "a1", "here"), file("f2", null, "everywhere"), file("f3", "analyst", "theirs")],
  }));
  assert.match(html, /here/);
  assert.match(html, /everywhere/);
  assert.match(html, /theirs/);
  assert.equal(html.match(/checked=""/g)?.length, 1, "only the file attached to this agent is ticked");
});

test("no files: the form says how to make one", () => {
  const html = renderToStaticMarkup(React.createElement(AgentBotFiles, { agentId: "a1", files: [] }));
  assert.match(html, /Library/);
});

const AGENT = {
  kind: "custom" as const, id: "a9", scope: "user" as const, workspaceId: null, name: "Tester", description: "d",
  tools: [], skills: [], version: 1, archived: false, needsReview: false, instructions: "Be brief.",
};

test("the agent form picks a portrait and lists bot files for an agent it can edit", () => {
  useAgentPortraits.getState().setPortrait("a9", "keeper");
  const edit = renderToStaticMarkup(React.createElement(AgentForm, { agent: AGENT, workspaces: [], busy: false, error: "", onSubmit: () => {}, onCancel: () => {} }));
  assert.match(edit, /Portrait/);
  assert.match(edit, /Keeper/, "the stored portrait is the picked one");
  assert.match(edit, /data-testid="agent-bot-files"/);
  const fresh = renderToStaticMarkup(React.createElement(AgentForm, { workspaces: [], busy: false, error: "", onSubmit: () => {}, onCancel: () => {} }));
  assert.match(fresh, /Portrait/);
  assert.doesNotMatch(fresh, /agent-bot-files/, "a new agent has no id to attach files to yet");
  const { instructions: _omit, ...viewer } = AGENT;
  void _omit;
  const readOnly = renderToStaticMarkup(React.createElement(AgentForm, { agent: viewer, workspaces: [], busy: false, error: "", onSubmit: () => {}, onCancel: () => {} }));
  assert.doesNotMatch(readOnly, /Portrait/);
});
