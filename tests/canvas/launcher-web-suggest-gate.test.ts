/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-web-suggest-gate.test.ts                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// ADR 0114 LS22: when a typed text may be sent for web suggestions. Local sources win (a page,
// a command or a visited site that already matches means no request), the address row wins,
// and LS23 refuses the rest of what must stay on the device.

import assert from "node:assert/strict";
import test from "node:test";

import type { PageEntry } from "../../src/entities/page/index.ts";
import type { PaletteCommand } from "../../src/widgets/top-bar/model/commands.ts";
import type { CompletionSources } from "../../src/widgets/top-bar/model/launcher/completionIndex.ts";
import { hasLocalMatch } from "../../src/widgets/top-bar/model/launcher/localMatch.ts";
import { suggestEngineId, webSuggestAllowed } from "../../src/widgets/top-bar/model/launcher/webSuggestGate.ts";

const page = (id: string, title: string) => ({ _id: id, title }) as unknown as PageEntry;
const command = (id: string, label: string): PaletteCommand =>
  ({ id, label, group: "General", run: () => undefined }) as PaletteCommand;

const sources: CompletionSources = {
  pages: { w1: [page("p1", "Acme merger"), page("p2", "Python notes")] },
  workspaceId: "w1",
  commands: [command("c1", "Open settings")],
  visits: [{ url: "https://github.com/osionos", title: "osionos", frecency: 10 }],
  frecency: new Map(),
};

const allowed = (text: string, extra: Partial<Parameters<typeof webSuggestAllowed>[0]> = {}): boolean =>
  webSuggestAllowed({ mode: "search", formOpen: false, text, ...extra }, (typed) => hasLocalMatch(sources, typed));

test("LS22: a page titled 'Acme merger' sends nothing for Acm, Acme or Acme m", () => {
  for (const text of ["Acm", "Acme", "Acme m", "acme merger", "merger"]) assert.equal(allowed(text), false, text);
});

test("LS22: a command, a visited site or a strong fuzzy match also keeps the text local", () => {
  for (const text of ["open sett", "github", "pn", "pythn"]) assert.equal(allowed(text), false, text);
});

test("LS22: a text nothing local matches may be sent", () => {
  for (const text of ["weather lyon", "rust borrow checker", "ae"]) assert.equal(allowed(text), true, text);
});

test("LS22: only plain search mode with no form view", () => {
  assert.equal(allowed("weather lyon", { mode: "command" }), false);
  assert.equal(allowed("weather lyon", { mode: "ask" }), false);
  assert.equal(allowed("weather lyon", { formOpen: true }), false);
});

test("LS22: 2 to 100 characters after trimming", () => {
  assert.equal(allowed(" w "), false);
  assert.equal(allowed("  wx  "), true);
  assert.equal(allowed("w".repeat(100).replace(/(.{9})./g, "$1 ")), true);
  assert.equal(allowed("weather ".repeat(13)), false);
});

test("LS22: a text the address row reads as an address is not sent", () => {
  for (const text of ["example.com", "news.ycombinator.com", "localhost"]) assert.equal(allowed(text), false, text);
});

test("LS23 applies before anything is sent", () => {
  assert.equal(allowed("weather sk-abc"), false);
  assert.equal(allowed("call 0612345678"), false);
});

test("the local check runs last and only when the cheap checks pass", () => {
  let asked = 0;
  const count = () => { asked += 1; return false; };
  webSuggestAllowed({ mode: "command", formOpen: false, text: "weather" }, count);
  webSuggestAllowed({ mode: "search", formOpen: false, text: "me@example.org" }, count);
  assert.equal(asked, 0);
  webSuggestAllowed({ mode: "search", formOpen: false, text: "weather" }, count);
  assert.equal(asked, 1);
});

test("LS17: only DuckDuckGo and Google have a suggestion source", () => {
  assert.equal(suggestEngineId("https://duckduckgo.com/?q={query}"), "duckduckgo");
  assert.equal(suggestEngineId("https://www.google.com/search?q={query}"), "google");
  assert.equal(suggestEngineId("https://www.bing.com/search?q={query}"), null);
  assert.equal(suggestEngineId("https://search.example.org/?q={query}"), null);
});
