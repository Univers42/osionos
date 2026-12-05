/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-root-rows.test.ts                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


import assert from "node:assert/strict";
import { test } from "node:test";

import { buildRankIndex } from "../../src/widgets/top-bar/model/launcher/rank.ts";
import { frecencyKeyOf, rankRootRows, rowsIndex, topFrecent, type RowItem } from "../../src/widgets/top-bar/model/launcher/rootRows.ts";
import type { PaletteResult } from "../../src/widgets/top-bar/model/search.ts";

const noop = () => undefined;
const row = (kind: PaletteResult["kind"], id: string, title: string, subtitle?: string): PaletteResult => ({ kind, id, title, subtitle, run: noop });
const pageItem = (id: string, title: string): RowItem => ({ kind: "page", id, title });
const commandItem = (id: string, title: string): RowItem => ({ kind: "command", id, title, toRow: () => row("command", id, title) });
const resolvePage = (id: string) => row("page", id, `local ${id}`);
const shape = (rows: readonly PaletteResult[]) => rows.map((result) => `${result.kind}:${result.id}`);

test("root rows rank every source together, then group by kind in first-appearance order", () => {
  const pages = buildRankIndex([pageItem("p1", "Theme ideas"), pageItem("p2", "Notes")]);
  const commands = buildRankIndex([commandItem("view.theme", "Change theme")]);
  const settings = rowsIndex([row("setting", "setting:theme:dark", "Theme: Dark")]);
  const rows = rankRootRows({ indexes: [pages, commands, settings], term: "theme", resolvePage });
  // The page prefix match leads; the setting's prefix beats the unused command (LC15), but rows stay grouped.
  assert.deepEqual(shape(rows), ["page:p1", "setting:setting:theme:dark", "command:view.theme"]);
});

test("an empty term lists nothing: the empty query shows Suggestions instead", () => {
  const pages = buildRankIndex([pageItem("p1", "Notes")]);
  assert.deepEqual(rankRootRows({ indexes: [pages], term: "  ", resolvePage, tail: [row("person", "person:1", "Ann")] }), []);
});

test("server rows the ranker filtered out still show, after the ranked ones, each id once", () => {
  const remote = [row("page", "p1", "Notes", "budget snippet"), row("page", "p9", "Deep child", "budget line")];
  const local = buildRankIndex([pageItem("p1", "Notes"), pageItem("p2", "Budget")]);
  const rows = rankRootRows({ indexes: [rowsIndex(remote), local], term: "budget", resolvePage, tail: [...remote, row("message", "message:1", "budget?")] });
  assert.deepEqual(shape(rows), ["page:p2", "page:p1", "page:p9", "message:message:1"]);
  // The remote row (with its snippet) wins over the local copy of the same page.
  assert.equal(rows[1].subtitle, "budget snippet");
});

test("a page item without toRow resolves through resolvePage; an unresolved one is dropped", () => {
  const pages = buildRankIndex([pageItem("p1", "Notes"), pageItem("gone", "Notes old")]);
  const rows = rankRootRows({ indexes: [pages], term: "notes", resolvePage: (id) => (id === "gone" ? undefined : resolvePage(id)) });
  assert.deepEqual(shape(rows), ["page:p1"]);
  assert.equal(rows[0].title, "local p1");
});

test("edit.delete never shows in root search (LC15: destructive only after '>')", () => {
  const commands = buildRankIndex([commandItem("edit.delete", "Delete"), commandItem("edit.duplicate", "Duplicate")]);
  assert.deepEqual(shape(rankRootRows({ indexes: [commands], term: "de", resolvePage })), ["command:edit.duplicate"]);
});

test("frecencyKeyOf is the key the ranker reads, so a recorded pick lifts that row", () => {
  const commands = buildRankIndex([commandItem("a", "Open alpha"), commandItem("b", "Open beta")]);
  const picked = row("command", "b", "Open beta");
  const frecency = new Map([[frecencyKeyOf(picked), 1]]);
  assert.deepEqual(shape(rankRootRows({ indexes: [commands], term: "open", resolvePage, frecency })), ["command:b", "command:a"]);
  assert.equal(frecencyKeyOf(row("person", "person:7", "Ann")), "action:person:7");
  assert.equal(frecencyKeyOf(row("setting", "setting:x:y", "X: Y")), "action:setting:x:y");
});

test("topFrecent lists only used, visible commands, most frecent first", () => {
  const commands = buildRankIndex([commandItem("a", "Alpha"), commandItem("b", "Beta"), commandItem("c", "Gamma"), commandItem("edit.delete", "Delete")]);
  const frecency = new Map([["command:a", 1], ["command:c", 5], ["command:edit.delete", 9]]);
  assert.deepEqual(shape(topFrecent(commands, frecency)), ["command:c", "command:a"]);
  assert.deepEqual(shape(topFrecent(commands, frecency, 1)), ["command:c"]);
  assert.deepEqual(topFrecent(commands, new Map()), []);
});
