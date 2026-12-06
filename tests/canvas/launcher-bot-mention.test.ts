/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-bot-mention.test.ts                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// H5 (rulings HC43, LC22): "@bot" picks the Quick AI bot, validated against the roster.
// An unknown @name stays text and the default bot answers.

import assert from "node:assert/strict";
import test from "node:test";

import { launcherRoster, parseBotMention, quickAiFromQuery } from "../../src/widgets/top-bar/model/launcher/botMention.ts";

const roster = [
  { key: "assistant", name: "Binocle", agentId: null },
  { key: "architect", name: "Architect", agentId: "db-architect" },
];

test("no mention: the default bot and the text as typed", () => {
  assert.deepEqual(parseBotMention("what is a relation", roster), { text: "what is a relation", agentId: null, botName: "Binocle" });
});

test("a roster mention anywhere switches the bot and leaves the text", () => {
  assert.deepEqual(parseBotMention("shape my table @architect please", roster), { text: "shape my table please", agentId: "db-architect", botName: "Architect" });
  assert.deepEqual(parseBotMention("@ARCHITECT shape it", roster), { text: "shape it", agentId: "db-architect", botName: "Architect" });
  assert.deepEqual(parseBotMention("hi @binocle", roster), { text: "hi", agentId: null, botName: "Binocle" });
});

test("an unknown mention is text, never an agent id", () => {
  assert.deepEqual(parseBotMention("mail @alice the doc", roster), { text: "mail @alice the doc", agentId: null, botName: "Binocle" });
  assert.deepEqual(parseBotMention("x @__proto__", roster), { text: "x @__proto__", agentId: null, botName: "Binocle" });
});

test("the launcher roster: Binocle first with no agent, then the team bots by agent id", () => {
  const roster = launcherRoster();
  assert.deepEqual(roster[0], { key: "binocle", name: "Binocle", agentId: null });
  assert.ok(roster.length > 1 && roster.slice(1).every((bot) => typeof bot.agentId === "string"));
  assert.equal(parseBotMention("@architect add a table", roster).agentId, roster.find((bot) => bot.key === "architect")?.agentId);
});

test("HC34: Tab on a typed query builds the Quick AI view; a bare mention or blank asks nothing", () => {
  assert.deepEqual(quickAiFromQuery("@architect add a table", roster, "page-1"), {
    kind: "quick-ai", prompt: "add a table", agentId: "db-architect", botName: "Architect", pageIds: ["page-1"],
  });
  assert.deepEqual(quickAiFromQuery("why", roster, null)?.pageIds, []);
  assert.equal(quickAiFromQuery("  @architect ", roster, null), null);
  assert.equal(quickAiFromQuery("   ", roster, null), null);
});
