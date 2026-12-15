/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-web-commands.test.ts                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The launcher's web tab commands and the "Web search engine" setting's decision
// (ADR 0111 BD7): the five fixed engines, or a custom template only when it is one.

import assert from "node:assert/strict";
import { test } from "node:test";

import { SEARCH_ENGINES } from "../../src/shared/lib/webTab/index.ts";
import { CUSTOM_ENGINE, decideSearchEngine, engineChoiceOf } from "../../src/widgets/top-bar/model/launcher/searchEngineSetting.ts";
import { viewTitle } from "../../src/widgets/top-bar/model/launcher/views.ts";
import { webTabCommands } from "../../src/widgets/top-bar/model/launcher/webTabCommands.ts";
import { createSiteHistory, type SiteVisit } from "../../src/widgets/top-bar/model/launcher/siteHistory.ts";

const DUCK = SEARCH_ENGINES[0].template;
const CUSTOM = "https://search.example.org/find?q={query}";

function recorded() {
  const calls: string[] = [];
  const commands = webTabCommands({ open: () => calls.push("open"), openBeside: () => calls.push("beside") });
  return { calls, commands, byLabel: (label: string) => commands.find((command) => command.label === label) };
}

test("Open web tab opens an empty web tab in the focused pane", () => {
  const { calls, byLabel } = recorded();
  byLabel("Open web tab")?.run();
  assert.deepEqual(calls, ["open"]);
});

test("Open web tab beside this page opens it in a new pane", () => {
  const { calls, byLabel } = recorded();
  byLabel("Open web tab beside this page")?.run();
  assert.deepEqual(calls, ["beside"]);
});

test("Web search engine opens its view instead of running", () => {
  const { calls, byLabel } = recorded();
  const command = byLabel("Web search engine");
  assert.deepEqual(command?.view, { kind: "search-engine" });
  command?.run();
  assert.deepEqual(calls, []);
  assert.equal(viewTitle({ kind: "search-engine" }), "Web search engine");
});

test("the command ids are unique", () => {
  const ids = recorded().commands.map((command) => command.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("a fixed engine is chosen by its id", () => {
  for (const engine of SEARCH_ENGINES) {
    assert.deepEqual(decideSearchEngine({ engineId: engine.id, custom: "" }, DUCK), { template: engine.template });
  }
});

test("a custom template is taken when it is one (BD7)", () => {
  assert.deepEqual(decideSearchEngine({ engineId: CUSTOM_ENGINE, custom: `  ${CUSTOM} ` }, DUCK), { template: CUSTOM });
});

test("a refused custom template keeps the previous engine, with one line why", () => {
  for (const bad of ["", "http://search.example.org/?q={query}", "https://search.example.org/?q=", "javascript:alert(1)//{query}"]) {
    const decision = decideSearchEngine({ engineId: CUSTOM_ENGINE, custom: bad }, DUCK);
    assert.ok("refused" in decision, bad);
    assert.match(decision.refused, /https/u);
    assert.match(decision.refused, /duckduckgo\.com/u);
    assert.doesNotMatch(decision.refused, /\n|!/u);
  }
});

test("an unknown engine id is refused", () => {
  assert.ok("refused" in decideSearchEngine({ engineId: "altavista", custom: "" }, DUCK));
});

test("the form opens on the current engine", () => {
  assert.deepEqual(engineChoiceOf(SEARCH_ENGINES[1].template), { engineId: SEARCH_ENGINES[1].id, custom: "" });
  assert.deepEqual(engineChoiceOf(CUSTOM), { engineId: CUSTOM_ENGINE, custom: CUSTOM });
});

// ADR 0114 LS15: the command exists only where a history does, and the next open has none.
test("Clear browsing history empties what the next launcher open reads", async () => {
  let stored: SiteVisit[] = [{ url: "https://python.org/", title: "Python", frecency: 1 }];
  const history = createSiteHistory({ snapshot: async () => stored, onVisit: () => () => undefined, clear: async () => { stored = []; } });
  let cleared: Promise<void> | undefined;
  const commands = webTabCommands({ open: () => undefined, openBeside: () => undefined, clearHistory: () => { cleared = history.clear(); } });
  commands.find((command) => command.label === "Clear browsing history")?.run();
  await cleared;
  let seen: SiteVisit[] | undefined;
  (await history.open((visits) => { seen = visits; }))();
  assert.deepEqual(seen, []);
  assert.equal(recorded().byLabel("Clear browsing history"), undefined, "no history, no command");
});
