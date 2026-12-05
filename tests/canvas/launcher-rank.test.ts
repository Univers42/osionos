/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-rank.test.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import assert from "node:assert/strict";
import { test } from "node:test";

import { buildRankIndex, rankItems, type RankItem } from "../../src/widgets/top-bar/model/launcher/rank.ts";

const page = (id: string, title: string): RankItem => ({ kind: "page", id, title });
const command = (id: string, title: string, extra: Partial<RankItem> = {}): RankItem => ({ kind: "command", id, title, ...extra });
const ids = (items: readonly RankItem[]) => items.map((item) => item.id);

test("stage 1 drops an item whose title, aliases and keywords hold no subsequence of the query", () => {
  const index = buildRankIndex([page("a", "Roadmap"), page("b", "Budget"), command("c", "Toggle sidebar", { keywords: ["rdm"] })]);
  // The keyword "rdm" is an exact field, "Roadmap" a gapped one; a keyword is not an alias.
  assert.deepEqual(ids(rankItems([index], "rdm")), ["c", "a"]);
  assert.deepEqual(ids(rankItems([index], "zzz")), []);
});

test("a match must sit inside one field: title end + keyword start is not a match", () => {
  const index = buildRankIndex([command("c", "Open ab", { keywords: ["cd"] })]);
  assert.deepEqual(ids(rankItems([index], "abcd")), []);
});

test("items never used keep source order among equal scores, across sources", () => {
  const first = buildRankIndex([page("p1", "Notes"), page("p2", "Notes")]);
  const second = buildRankIndex([page("p3", "Notes")]);
  assert.deepEqual(ids(rankItems([first, second], "notes")), ["p1", "p2", "p3"]);
  assert.deepEqual(ids(rankItems([first, second], "")), ["p1", "p2", "p3"]);
});

test("frecency breaks a tie in match, and an empty query lists the frecent first", () => {
  const index = buildRankIndex([page("p1", "Notes"), page("p2", "Notes"), page("p3", "Other")]);
  const frecency = new Map([["page:p2", 1_000]]);
  assert.deepEqual(ids(rankItems([index], "notes", { frecency })), ["p2", "p1"]);
  assert.deepEqual(ids(rankItems([index], "", { frecency })), ["p2", "p1", "p3"]);
});

test("the tuple is (exactAlias, aliasPrefix, match, frecency): an exact alias beats a better title match", () => {
  const index = buildRankIndex([
    page("p1", "Gantt chart"),
    command("c1", "Toggle zen mode", { aliases: ["gc"] }),
    command("c2", "Go to calendar", { aliases: ["gcal"] }),
  ]);
  assert.deepEqual(ids(rankItems([index], "gc")), ["c1", "c2", "p1"]);
});

test("a match score outranks frecency", () => {
  const index = buildRankIndex([page("p1", "xroadmap"), page("p2", "x roadmap")]);
  const frecency = new Map([["page:p1", 9e12]]);
  assert.deepEqual(ids(rankItems([index], "road", { frecency })), ["p2", "p1"]);
});

test("the limit cuts after ranking", () => {
  const index = buildRankIndex([page("p1", "zeta a"), page("p2", "Alpha"), page("p3", "beta a")]);
  assert.deepEqual(ids(rankItems([index], "a", { limit: 1 })), ["p2"]);
});

test("LC11 more than 200 survivors: the exact title and the frecent page survive the cut", () => {
  const pages = Array.from({ length: 5_000 }, (_, i) => page(`d${i}`, `d page ${i}`));
  pages.push(page("exact", "d"), page("frecent", "d page frecent"));
  const index = buildRankIndex(pages);
  const top = ids(rankItems([index], "d", { frecency: new Map([["page:frecent", 1_000]]), limit: 5 }));
  assert.equal(top[0], "exact");
  assert.equal(top[1], "frecent");
});

test("LC15 an unused command never outranks an exact or prefix page-title match", () => {
  const index = buildRankIndex([command("edit.dup", "Delete duplicates"), page("p1", "Delta plan"), command("c2", "Del")]);
  assert.deepEqual(ids(rankItems([index], "del")).slice(0, 1), ["p1"]);
  const exact = buildRankIndex([command("c2", "Del"), page("p2", "del")]);
  assert.deepEqual(ids(rankItems([exact], "del")), ["p2", "c2"]);
});

test("LC15 an exact alias or a frecency score lets a command outrank a page-title match", () => {
  const index = buildRankIndex([page("p1", "Delta plan"), command("c1", "Duplicate block", { aliases: ["del"] })]);
  assert.deepEqual(ids(rankItems([index], "del")), ["c1", "p1"]);
  const used = buildRankIndex([page("p1", "Delta plan"), command("c2", "Delete duplicates")]);
  const frecency = new Map([["command:c2", 1_000]]);
  assert.deepEqual(ids(rankItems([used], "del", { frecency })), ["c2", "p1"]);
});

test("LC15 destructive commands, edit.delete included, appear only in the '>' mode", () => {
  const index = buildRankIndex([command("edit.delete", "Delete"), command("x.purge", "Delete forever", { destructive: true }), page("p1", "Deliverables")]);
  assert.deepEqual(ids(rankItems([index], "del")), ["p1"]);
  assert.deepEqual(ids(rankItems([index], "del", { mode: "command" })).sort(), ["edit.delete", "p1", "x.purge"]);
});

test("the query is trimmed and lowercased", () => {
  const index = buildRankIndex([page("p1", "Roadmap")]);
  assert.deepEqual(ids(rankItems([index], "  ROAD ")), ["p1"]);
});
