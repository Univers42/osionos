/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-web-suggest-rows.test.ts                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// ADR 0114 LS20, LS24, LS26: what the launcher draws from a web answer. Rows only ever search the
// suggestion's words with the chosen engine; no URL from the answer is opened.

import assert from "node:assert/strict";
import test from "node:test";

import { WEB_NOTICE_ID, webCandidates, webSuggestRows, type WebRowInput } from "../../src/widgets/top-bar/model/launcher/webSuggestRows.ts";

function input(over: Partial<WebRowInput> = {}): WebRowInput & { searched: string[]; offs: number } {
  const state = { searched: [] as string[], offs: 0 };
  const base: WebRowInput = {
    typed: "weath",
    answer: { text: "weath", rows: ["weather", "Weath", "weather paris"] },
    showNotice: false,
    host: "duckduckgo.com",
    search: (text) => state.searched.push(text),
    turnOff: () => { state.offs += 1; },
    ...over,
  };
  return Object.assign(state, base);
}

test("LS26: each suggestion is a Search the web row that searches its words; the typed text itself is dropped", () => {
  const given = input();
  const rows = webSuggestRows(given);
  assert.deepEqual(rows.map((row) => [row.kind, row.title]), [
    ["web", "Search the web for “weather”"],
    ["web", "Search the web for “weather paris”"],
  ]);
  rows[1].run();
  assert.deepEqual(given.searched, ["weather paris"]);
});

test("LS7: an answer for other text draws nothing and gives no gray candidates", () => {
  const given = input({ typed: "weathe" });
  assert.deepEqual(webSuggestRows(given), []);
  assert.deepEqual(webCandidates(given.typed, given.answer), []);
  assert.deepEqual(webCandidates("weath ", given.answer), ["weather", "Weath", "weather paris"]);
});

test("LS24: the notice names the engine host and its one action turns suggestions off", () => {
  const given = input({ showNotice: true, answer: { text: "", rows: [] } });
  const rows = webSuggestRows(given);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, WEB_NOTICE_ID);
  assert.equal(rows[0].title, "Words you type here go to duckduckgo.com for suggestions.");
  assert.equal(rows[0].subtitle, "Turn off");
  rows[0].run();
  assert.equal(given.offs, 1);
  assert.deepEqual(given.searched, []);
});

test("LS24: the notice stays under the first rows it allowed", () => {
  const rows = webSuggestRows(input({ showNotice: true }));
  assert.deepEqual(rows.map((row) => row.id), ["web:weather", "web:weather paris", WEB_NOTICE_ID]);
});
