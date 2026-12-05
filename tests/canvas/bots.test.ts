// The robots are data: keys, copy, portraits and tints must stay in step.

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

import { BOT_KEYS, BOTS, BUILTIN_AGENT_BOT, botForAgent, botPortraitUrl } from "../../src/shared/config/bots.ts";

test("keys are unique and each has one roster row", () => {
  assert.equal(new Set(BOT_KEYS).size, BOT_KEYS.length);
  assert.deepEqual(BOTS.map((b) => b.key), [...BOT_KEYS]);
});

test("every bot has a portrait file", () => {
  for (const key of BOT_KEYS) assert.ok(existsSync(new URL(`../../public${botPortraitUrl(key)}`, import.meta.url)), key);
});

test("every bot has a tint token declared in the stylesheet", () => {
  const css = readFileSync(new URL("../../src/app/styles/bots.css", import.meta.url), "utf8");
  for (const key of BOT_KEYS) assert.match(css, new RegExp(`--osio-bot-${key}:\\s*#`), key);
});

test("built-in agents map to their bots, the assistant is null, custom agents have none", () => {
  assert.deepEqual(BUILTIN_AGENT_BOT, { "db-architect": "architect", "doc-writer": "writer", analyst: "analyst", guide: "guide" });
  assert.equal(botForAgent("db-architect"), "architect");
  assert.equal(botForAgent(null), "assistant");
  assert.equal(botForAgent(undefined), "assistant");
  assert.equal(botForAgent("3f2b8c1e-5d4a-4b7e-9c10-0a1b2c3d4e5f"), null);
  assert.equal(botForAgent("constructor"), null);
});
