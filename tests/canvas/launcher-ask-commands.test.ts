/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-ask-commands.test.ts                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// L6 (ruling LC22): "Ask <bot>" launcher rows. The chat store and the assistant opener are
// stubs (the real ones pull the api client, which reads `import.meta.env` at load).

import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const CHAT_STUB = `
export const state = { agents: [] };
export const useChatStore = { getState: () => state };
`;
const OPENER_STUB = `
export const opened = [];
export function openAssistant() { opened.push(true); }
`;
const STUBS: Record<string, string> = {
  "/src/features/chat/model/useChatStore.ts": CHAT_STUB,
  "/src/widgets/top-bar/model/agentMenu.ts": OPENER_STUB,
};
registerHooks({
  resolve(specifier, context, nextResolve) {
    const resolved = nextResolve(specifier, context);
    const stub = Object.entries(STUBS).find(([path]) => resolved.url.endsWith(path));
    return stub ? { url: `data:text/javascript,${encodeURIComponent(stub[1])}`, shortCircuit: true } : resolved;
  },
});

const { askBotCommands } = await import("@/widgets/top-bar/model/launcher/askCommands");
const { BOTS } = await import("@/shared/config/bots");
const { useAgentRequest } = await import("@/features/chat/model/agentRequest");
const chat = await import(`data:text/javascript,${encodeURIComponent(CHAT_STUB)}`);
const opener = await import(`data:text/javascript,${encodeURIComponent(OPENER_STUB)}`);

const { collectCommands } = await import("@/widgets/top-bar/model/launcher/registry");
const visible = (): string[] =>
  collectCommands([{ id: "ask", load: askBotCommands }], { openSettings: () => undefined }, {}).map((command) => command.id);

test("one Ask row per agent robot, each id a roster key and its name as plain text", () => {
  const commands = askBotCommands();
  const agentBots = BOTS.filter((bot) => bot.group === "agent" && bot.key !== "assistant");
  assert.deepEqual(commands.map((command) => command.id), agentBots.map((bot) => `ask.${bot.key}`));
  assert.deepEqual(commands.map((command) => command.label), agentBots.map((bot) => `Ask ${bot.name}`));
  for (const command of commands) assert.ok(BOTS.some((bot) => command.id === `ask.${bot.key}`));
});

test("before the agent list loads every Ask row shows; after, only offered agents do", () => {
  chat.state.agents = [];
  assert.deepEqual(visible(), ["ask.architect", "ask.writer", "ask.analyst", "ask.guide"]);
  chat.state.agents = [{ id: "analyst" }, { id: "guide" }];
  assert.deepEqual(visible(), ["ask.analyst", "ask.guide"]);
  chat.state.agents = [];
});

test("running an Ask row selects the agent and opens the composer, sending nothing", () => {
  useAgentRequest.setState({ agentId: null });
  const opened = opener.opened.length;
  askBotCommands().find((command) => command.id === "ask.writer")?.run();
  assert.equal(useAgentRequest.getState().agentId, "doc-writer");
  assert.equal(opener.opened.length, opened + 1);
});
