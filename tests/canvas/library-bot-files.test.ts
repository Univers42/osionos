// H4: the Library lists each bot's files as rows with a Bot column, and the "Bot files"
// tab groups them by bot, so a person sees which bot reads what and filters by kind.

import assert from "node:assert/strict";
import test from "node:test";

import type { BotFile } from "@/features/ai/api/botFilesClient";
import { BOT_FILE_ROW_PREFIX, botFileIdOfRow, libraryBotOptions } from "@/widgets/database-view/model/libraryBotFileRows";
import { LIB, libraryRecords, librarySchema, type LibrarySources } from "@/widgets/database-view/model/libraryDatabaseModel";
import { libraryViews } from "@/widgets/database-view/model/libraryViews";

const file = (id: string, kind: BotFile["kind"], agentId: string | null): BotFile => ({
  id, kind, agentId, slug: kind === "notes" ? "notes" : `${kind}-x`, name: `N ${id}`, description: "d", body: "b",
  version: 1, updatedAt: "2026-12-06T00:00:00.000Z",
});

const sources = (overrides: Partial<LibrarySources> = {}): LibrarySources => ({
  pages: [], recents: [], favoriteIds: [], databases: [], skills: [], agents: [], commands: [], media: [], botFiles: [],
  ownerNames: new Map(), userId: "me", privateWorkspaceIds: new Set(["mine"]), ...overrides,
});

test("a bot file is a User, Private row of its kind, with the bot it is attached to", () => {
  const agents = [{ id: "analyst", name: "Analyst", scope: "builtin" as const }];
  const records = libraryRecords(sources({ agents, botFiles: [file("r1", "rule", null), file("n1", "notes", "analyst")] }));
  const rule = records[`${BOT_FILE_ROW_PREFIX}r1`];
  const notes = records[`${BOT_FILE_ROW_PREFIX}n1`];
  assert.deepEqual([rule?.properties[LIB.category], rule?.properties[LIB.scope], rule?.properties[LIB.access]], ["opt-rule", "opt-user", "opt-private"]);
  assert.equal(rule?.properties[LIB.bot], "bot-all");
  assert.equal(notes?.properties[LIB.category], "opt-notes");
  assert.equal(notes?.properties[LIB.bot], "bot-analyst");
  assert.equal(notes?.properties[LIB.name], "Notes");
  assert.equal(rule?.properties[LIB.name], "N r1");
  assert.equal(botFileIdOfRow(`${BOT_FILE_ROW_PREFIX}r1`), "r1");
  assert.equal(botFileIdOfRow("skill:s1"), null);
});

test("the Bot options are All bots, every listed agent, and any agent a file names that is not listed", () => {
  const options = libraryBotOptions([{ id: "guide", name: "Guide", scope: "builtin" }], [file("x", "style", "gone-agent")]);
  assert.deepEqual(options.map((option) => [option.id, option.value]), [
    ["bot-all", "All bots"], ["bot-guide", "Guide"], ["bot-gone-agent", "gone-agent"],
  ]);
  const schema = librarySchema(true, options);
  assert.equal(schema.properties[LIB.bot]?.type, "select");
  assert.equal(schema.properties[LIB.bot]?.options?.length, 3);
});

test("the Bot files tab lists rows that have a bot, grouped by bot, and needs agents on", () => {
  const view = libraryViews(true)["v-library-bot-files"];
  assert.equal(view?.name, "Bot files");
  assert.equal(view?.grouping?.propertyId, LIB.bot);
  assert.deepEqual(view?.filters.map((rule) => [rule.propertyId, rule.operator]), [[LIB.bot, "is_not_empty"]]);
  assert.ok(view?.visibleProperties.includes(LIB.bot));
  assert.equal(libraryViews(false)["v-library-bot-files"], undefined);
});
