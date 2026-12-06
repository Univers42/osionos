/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-model.test.ts                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The launcher's pure model: what an empty query suggests (favourites, then
// recents) and where each navigation key moves the active row.

import assert from "node:assert/strict";
import test from "node:test";

import { pickSuggestions, type SuggestionPage } from "../../src/widgets/top-bar/model/launcherSuggestions.ts";
import { isModChord, nextActiveIndex, sectionsOf } from "../../src/widgets/top-bar/model/launcherNav.ts";

const pages: Record<string, SuggestionPage> = {
  a: { workspaceId: "w1", title: "Alpha" },
  b: { workspaceId: "w1", title: "Beta now", icon: "🚀" },
  c: { workspaceId: "w1", title: "Gamma", archivedAt: "2026-12-01" },
  d: { workspaceId: "w2", title: "Other workspace" },
  e: { workspaceId: "w1", title: "" },
};
const pageById = (id: string) => pages[id];

test("suggestions: favourites lead, then recents, each page once", () => {
  const rows = pickSuggestions({
    favouriteIds: ["b", "a"],
    recents: [{ id: "a", workspaceId: "w1" }, { id: "e", workspaceId: "w1" }],
    workspaceId: "w1",
    pageById,
  });
  assert.deepEqual(rows.map((row) => [row.id, row.section]), [["b", "Favourites"], ["a", "Favourites"], ["e", "Recent"]]);
});

test("suggestions: live title and icon, Untitled for an empty title", () => {
  const rows = pickSuggestions({ favouriteIds: ["b", "e"], recents: [], workspaceId: "w1", pageById });
  assert.deepEqual(rows.map((row) => [row.title, row.icon]), [["Beta now", "🚀"], ["Untitled", undefined]]);
});

test("suggestions: archived, unknown and other-workspace pages are dropped", () => {
  const rows = pickSuggestions({
    favouriteIds: ["c", "zz", "d"],
    recents: [{ id: "d", workspaceId: "w2" }, { id: "a", workspaceId: "w2" }, { id: "c", workspaceId: "w1" }],
    workspaceId: "w1",
    pageById,
  });
  assert.deepEqual(rows, []);
});

test("suggestions: capped at the limit", () => {
  const recents = Array.from({ length: 30 }, (_, index) => ({ id: index % 2 ? "a" : "b", workspaceId: "w1" }));
  assert.equal(pickSuggestions({ favouriteIds: [], recents, workspaceId: "w1", pageById, limit: 1 }).length, 1);
});

test("sections: contiguous runs of one label", () => {
  assert.deepEqual(sectionsOf(["Pages", "Pages", "Commands", "Pages"]), [
    { label: "Pages", start: 0, end: 2 },
    { label: "Commands", start: 2, end: 3 },
    { label: "Pages", start: 3, end: 4 },
  ]);
  assert.deepEqual(sectionsOf([]), []);
});

test("nav: arrows wrap, Home and End jump", () => {
  const sections = sectionsOf(["P", "P", "C"]);
  assert.equal(nextActiveIndex({ key: "ArrowDown", shift: false }, 2, sections), 0);
  assert.equal(nextActiveIndex({ key: "ArrowUp", shift: false }, 0, sections), 2);
  assert.equal(nextActiveIndex({ key: "ArrowDown", shift: false }, 0, sections), 1);
  assert.equal(nextActiveIndex({ key: "Home", shift: false }, 2, sections), 0);
  assert.equal(nextActiveIndex({ key: "End", shift: false }, 0, sections), 2);
});

test("nav: Tab goes to the next section's first row, Shift+Tab to the previous, both wrap", () => {
  const sections = sectionsOf(["P", "P", "C", "S", "S"]);
  assert.equal(nextActiveIndex({ key: "Tab", shift: false }, 1, sections), 2);
  assert.equal(nextActiveIndex({ key: "Tab", shift: false }, 4, sections), 0);
  assert.equal(nextActiveIndex({ key: "Tab", shift: true }, 3, sections), 2);
  assert.equal(nextActiveIndex({ key: "Tab", shift: true }, 0, sections), 3);
});

test("nav: an empty list has no active row and other keys are not handled", () => {
  assert.equal(nextActiveIndex({ key: "ArrowDown", shift: false }, 0, []), -1);
  assert.equal(nextActiveIndex({ key: "a", shift: false }, 0, sectionsOf(["P"])), null);
});

test("isModChord: ⌘ or Ctrl with the key, the exact Shift state and no Alt", () => {
  const press = (over: Partial<{ metaKey: boolean; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; key: string }>) =>
    ({ metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, key: "k", ...over });
  assert.equal(isModChord(press({ metaKey: true }), "k", false), true);
  assert.equal(isModChord(press({ ctrlKey: true, key: "K" }), "k", false), true);
  assert.equal(isModChord(press({ ctrlKey: true, shiftKey: true, key: "P" }), "p", true), true);
  assert.equal(isModChord(press({}), "k", false), false);
  assert.equal(isModChord(press({ metaKey: true, shiftKey: true }), "k", false), false);
  assert.equal(isModChord(press({ metaKey: true, altKey: true }), "k", false), false);
});
