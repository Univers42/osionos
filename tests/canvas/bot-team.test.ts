// The living team: which robots are offered, how a run's state becomes a robot's mood,
// and the stylesheet contract that keeps the motion finite, transform-only and reducible.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import "./support/memory-local-storage.ts";

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { agentDisplayName, agentDisplayRole, BOT_MOODS, botRunMood, teamBots } from "@/shared/config/bots";
import { BotPortrait } from "@/shared/ui/bots/BotPortrait";
import { BotTeam } from "@/shared/ui/bots/BotTeam";

const CSS = readFileSync(new URL("../../src/app/styles/bots.css", import.meta.url), "utf8");

/** Flat `selector { body }` pairs; an @media prelude is kept with the rules inside it. */
function rules(css: string): Array<{ media: string; selector: string; body: string }> {
  const out: Array<{ media: string; selector: string; body: string }> = [];
  const clean = css.replaceAll(/\/\*[\s\S]*?\*\//g, "");
  const blocks = /(@[a-z-]+[^{]*)\{((?:[^{}]*\{[^{}]*\})*[^{}]*)\}|([^{}@]+)\{([^{}]*)\}/g;
  for (const match of clean.matchAll(blocks)) {
    if (match[1]) {
      for (const inner of match[2].matchAll(/([^{}]+)\{([^{}]*)\}/g)) out.push({ media: match[1].trim(), selector: inner[1].trim(), body: inner[2] });
    } else out.push({ media: "", selector: match[3].trim(), body: match[4] });
  }
  return out;
}

test("the team offers only agent robots whose agent the service offers, in roster order", () => {
  const team = teamBots(["guide", "custom-agent", "db-architect"]);
  assert.deepEqual(team.map((one) => [one.bot.key, one.agentId]), [["architect", "db-architect"], ["guide", "guide"]]);
  assert.deepEqual(teamBots([]), []);
});

test("without a list the team is every robot that answers as an agent, never a feature or a planned one", () => {
  const keys = teamBots().map((one) => one.bot.key);
  assert.deepEqual(keys, ["architect", "writer", "analyst", "guide"]);
  for (const key of ["assistant", "apprentice", "keeper", "courier"]) assert.ok(!keys.includes(key as never), key);
});

test("a run's state becomes a robot mood: working while it streams, done once after, idle otherwise", () => {
  assert.equal(botRunMood({ working: true, finished: false }), "working");
  assert.equal(botRunMood({ working: false, finished: true }), "done");
  assert.equal(botRunMood({ working: false, finished: false }), "idle");
});

test("the portrait carries its mood as data-bot-mood, idle by default", () => {
  assert.match(renderToStaticMarkup(React.createElement(BotPortrait, { bot: "writer" })), /data-bot-mood="idle"/);
  for (const mood of BOT_MOODS) {
    assert.match(renderToStaticMarkup(React.createElement(BotPortrait, { bot: "writer", mood })), new RegExp(`data-bot-mood="${mood}"`));
  }
});

test("the interactive team names each robot, marks the selected one, and offers only what the service offers", () => {
  const markup = renderToStaticMarkup(
    React.createElement(BotTeam, { lead: React.createElement("i"), offered: ["db-architect", "analyst"], selected: "analyst", onSelect: () => undefined }),
  );
  assert.match(markup, /role="group"/);
  assert.match(markup, /aria-label="Ask the Assistant — General agent" aria-pressed="false"/);
  assert.match(markup, /aria-label="Ask the Architect — Database agent" aria-pressed="false"/);
  assert.match(markup, /aria-label="Ask the Analyst — Analysis agent" aria-pressed="true"/);
  assert.doesNotMatch(markup, /Writer|Keeper|Courier|Apprentice/);
  assert.equal(markup.match(/<button/g)?.length, 3);
});

test("the compact team is decoration: no button, hidden from assistive tech", () => {
  const markup = renderToStaticMarkup(React.createElement(BotTeam, { lead: React.createElement("i"), compact: true }));
  assert.doesNotMatch(markup, /<button/);
  assert.match(markup, /^<div[^>]*aria-hidden="true"/);
  assert.equal(markup.match(/data-bot="/g)?.length, 4);
});

test("every mood has a rule in bots.css and every animation it names has keyframes", () => {
  for (const mood of BOT_MOODS) assert.match(CSS, new RegExp(`\\[data-bot-mood="${mood}"\\]`), mood);
  const declared = new Set([...CSS.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]));
  const used = [...CSS.matchAll(/animation(?:-name)?:\s*([\w-]+)/g)].map((m) => m[1]).filter((name) => name.startsWith("osio-bot"));
  assert.ok(used.length > 0);
  for (const name of used) assert.ok(declared.has(name), name);
});

test("keyframes move only transform and opacity", () => {
  for (const rule of rules(CSS).filter((one) => one.media.startsWith("@keyframes"))) {
    for (const property of rule.body.matchAll(/([\w-]+)\s*:/g)) {
      assert.ok(["opacity", "translate", "rotate", "scale", "transform", "animation-timing-function"].includes(property[1]), `${rule.media} ${property[1]}`);
    }
  }
});

test("only the working mood loops", () => {
  const looping = rules(CSS).filter((one) => /\binfinite\b/.test(one.body));
  assert.ok(looping.length > 0);
  for (const rule of looping) assert.match(rule.selector, /\[data-bot-mood="working"\]/, rule.selector);
});

test("both reduced-motion triggers swap every bot animation for a fade and drop the lean", () => {
  const reduced = rules(CSS).filter((one) => one.media.includes("prefers-reduced-motion: reduce") || one.selector.includes(':root[data-motion="reduce"]'));
  for (const trigger of ["prefers-reduced-motion", 'data-motion="reduce"']) {
    const mine = reduced.filter((one) => (one.media + one.selector).includes(trigger));
    assert.ok(mine.some((one) => /data-bot-mood/.test(one.selector) && /osio-bot-team__item/.test(one.selector) && /animation-name:\s*osio-bot-fade/.test(one.body)), trigger);
    assert.ok(mine.some((one) => /osio-bot-team__face/.test(one.selector) && /transform:\s*none/.test(one.body)), trigger);
  }
  const fade = rules(CSS).filter((one) => one.media === "@keyframes osio-bot-fade");
  assert.ok(fade.length > 0 && fade.every((one) => /^\s*opacity:[^;]+;?\s*$/.test(one.body)));
});

test("the chat home puts the team, binocle first, above the heading when agents are offered", async () => {
  const { EmptyStateHero } = await import("@/widgets/chat-shell/ui/EmptyStateHero");
  const noop = () => undefined;
  const markup = renderToStaticMarkup(
    React.createElement(EmptyStateHero, {
      value: "", onChange: noop, onSubmit: noop, onConnect: noop, onPick: noop,
      selection: { connectorId: "", model: "" } as never, onSelectionChange: noop, chips: [], onChipsChange: noop,
      agents: [{ id: "doc-writer", name: "Doc writer" }] as never, agentId: null, onAgentChange: noop,
    }),
  );
  const team = markup.indexOf('role="group"');
  assert.ok(team >= 0 && team < markup.indexOf("How can I help you today?"));
  assert.ok(markup.indexOf('class="binocle') < markup.indexOf('data-bot="writer"'));
  assert.match(markup, /aria-label="Ask the Assistant — General agent" aria-pressed="true"/);
});

test("a built-in agent's thread avatar works while its reply streams", async () => {
  const { AgentAvatar } = await import("@/widgets/chat-shell/ui/AgentAvatar");
  const agent = { id: "analyst", name: "Analyst" } as never;
  assert.match(renderToStaticMarkup(React.createElement(AgentAvatar, { agent, mood: "thinking" })), /data-bot-mood="working"/);
  assert.match(renderToStaticMarkup(React.createElement(AgentAvatar, { agent })), /data-bot-mood="idle"/);
});

test("a built-in agent is shown by its robot's name and role; a custom agent keeps its own name", () => {
  const builtIn = [["db-architect", "Database architect", "Architect", "Database agent"], ["doc-writer", "Doc writer", "Writer", "Doc agent"], ["analyst", "Analyst", "Analyst", "Analysis agent"], ["guide", "osionos guide", "Guide", "Guide agent"]];
  for (const [id, server, name, role] of builtIn) {
    assert.equal(agentDisplayName({ id, name: server, kind: "builtin" }), name, id);
    assert.equal(agentDisplayRole({ id, name: server, kind: "builtin" }), role, id);
  }
  const custom = { id: "analyst", name: "My analyst", kind: "custom" };
  assert.equal(agentDisplayName(custom), "My analyst", "a custom agent is never renamed, even on a built-in id");
  assert.equal(agentDisplayRole(custom), null);
  assert.equal(agentDisplayName({ id: "someone-new", name: "Someone new" }), "Someone new", "an unknown server agent keeps the server's name");
});
