/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-change.test.ts                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// H5 (rulings HC37, HC40, HC43): an AI answer proposes launcher changes only as a
// ```launcher-change block. The parser keeps the valid entries, names every dropped
// one, and never writes: the confirm card shows its exact output before Apply.

import assert from "node:assert/strict";
import test from "node:test";

import { mergeLauncherChange, parseLauncherChange } from "../../src/widgets/top-bar/model/launcher/launcherChange.ts";

const targets = [
  { id: "file.new", label: "New page" },
  { id: "page.delete", label: "Delete", destructive: true },
];
const known = new Set(["file.new", "view.sidebar", "page.delete"]);
const context = { targets, isKnownCommand: (id: string) => known.has(id) };
const block = (body: unknown) => "Here you go:\n```launcher-change\n" + JSON.stringify(body) + "\n```\nDone.";

test("no block, or a block that is not JSON: nothing to confirm", () => {
  assert.equal(parseLauncherChange("just prose", context), null);
  assert.equal(parseLauncherChange("```json\n{\"aliases\":[]}\n```", context), null);
  assert.equal(parseLauncherChange("```launcher-change\n{nope\n```", context), null);
});

test("valid aliases, quicklinks and workflows are kept as given", () => {
  const parsed = parseLauncherChange(block({
    aliases: [{ alias: "np", commandId: "file.new" }],
    quicklinks: [{ id: "gh", name: "GitHub", keyword: "gh", template: "https://github.com/search?q={query}" }],
    workflows: [{ name: "Morning", commandIds: ["file.new", "view.sidebar"] }],
  }), context);
  assert.deepEqual(parsed, {
    change: {
      aliases: [{ alias: "np", commandId: "file.new" }],
      quicklinks: [{ id: "gh", name: "GitHub", keyword: "gh", template: "https://github.com/search?q={query}" }],
      workflows: [{ name: "Morning", commandIds: ["file.new", "view.sidebar"] }],
    },
    notices: [],
  });
});

test("a destructive alias, a non-http quicklink and unknown steps are dropped with notices", () => {
  const parsed = parseLauncherChange(block({
    aliases: [{ alias: "rm", commandId: "page.delete" }, { alias: "delete", commandId: "file.new" }],
    quicklinks: [{ id: "x", name: "X", keyword: "x", template: "javascript:alert({query})" }],
    workflows: [{ name: "Mixed", commandIds: ["file.new", "nope.cmd"] }, { name: "Empty", commandIds: ["ghost"] }],
  }), context);
  assert.ok(parsed);
  assert.deepEqual(parsed.change, { aliases: [], quicklinks: [], workflows: [{ name: "Mixed", commandIds: ["file.new"] }] });
  assert.equal(parsed.notices.length, 6);
  assert.ok(parsed.notices.some((notice) => notice.includes("nope.cmd")));
  assert.ok(parsed.notices.some((notice) => notice.includes("destructive")));
});

test("a block with nothing valid left is still shown, so the drops are visible", () => {
  const parsed = parseLauncherChange(block({ workflows: "no" }), context);
  assert.deepEqual(parsed, { change: { aliases: [], quicklinks: [], workflows: [] }, notices: ["A malformed workflow list was dropped."] });
});

test("merge: a proposed alias or quicklink replaces the same word, the rest are kept", () => {
  const prefs = {
    aliases: [{ alias: "np", commandId: "view.sidebar" }, { alias: "keep", commandId: "file.new" }],
    quicklinks: [{ id: "gh", name: "Old", keyword: "gh", template: "https://old.test/?q={query}" }],
  };
  const change = {
    aliases: [{ alias: "NP", commandId: "file.new" }],
    quicklinks: [{ id: "g2", name: "GitHub", keyword: "GH", template: "https://github.com/search?q={query}" }],
    workflows: [],
  };
  assert.deepEqual(mergeLauncherChange(prefs, change), {
    aliases: [{ alias: "keep", commandId: "file.new" }, { alias: "NP", commandId: "file.new" }],
    quicklinks: [{ id: "g2", name: "GitHub", keyword: "GH", template: "https://github.com/search?q={query}" }],
  });
});
