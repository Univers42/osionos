/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-prefs.test.ts                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// H5: per-account launcher aliases and quicklinks. Shapes are validated at load
// (bad entries dropped with a notice); an alias can never target or shadow a
// destructive command (ruling HC39); "<alias> <text>" runs the target with text.

import assert from "node:assert/strict";
import test from "node:test";

import { aliasInvocation, aliasProblem, applyAliases, mergeLauncherPrefs, normaliseLauncherPrefs, withCheckedAliases } from "../../src/widgets/top-bar/model/launcher/launcherPrefs.ts";

const del = { id: "automation.delete", label: "Delete", destructive: true, run: () => {} };
const dup = { id: "automation.duplicate", label: "Duplicate", run: () => {} };
const targets = [del, dup];

test("an alias may not target a destructive command", () => {
  assert.match(aliasProblem({ alias: "rm", commandId: "automation.delete" }, targets) ?? "", /destructive/);
});

test("an alias may not equal a destructive command's id or label", () => {
  assert.match(aliasProblem({ alias: "DELETE", commandId: "automation.duplicate" }, targets) ?? "", /hide a destructive/);
  assert.match(aliasProblem({ alias: "automation.delete", commandId: "automation.duplicate" }, targets) ?? "", /hide a destructive/);
});

test("an alias is one short word naming a known command", () => {
  assert.equal(aliasProblem({ alias: "dd", commandId: "automation.duplicate" }, targets), null);
  assert.match(aliasProblem({ alias: "two words", commandId: "automation.duplicate" }, targets) ?? "", /one word/);
  assert.match(aliasProblem({ alias: "x", commandId: "nope" }, targets) ?? "", /unknown/);
});

test("applyAliases sets aliases on targets and skips the forbidden ones", () => {
  const out = applyAliases(targets, [{ alias: "dd", commandId: "automation.duplicate" }, { alias: "rm", commandId: "automation.delete" }, { alias: "delete", commandId: "automation.duplicate" }]);
  assert.deepEqual(out.find((c) => c.id === "automation.duplicate")?.aliases, ["dd"]);
  assert.equal(out.find((c) => c.id === "automation.delete")?.aliases, undefined);
});

test("normalise drops malformed and unsafe entries with a notice, keeps the rest", () => {
  const { prefs, notices } = normaliseLauncherPrefs({
    aliases: [{ alias: "dd", commandId: "automation.duplicate" }, { alias: 3 }, "junk"],
    quicklinks: [
      { id: "q1", name: "Docs", keyword: "docs", template: "https://docs.example/?q={query}" },
      { id: "q2", name: "Bad", keyword: "bad", template: "javascript:alert({query})" },
    ],
  });
  assert.deepEqual(prefs.aliases, [{ alias: "dd", commandId: "automation.duplicate" }]);
  assert.deepEqual(prefs.quicklinks.map((q) => q.id), ["q1"]);
  assert.equal(notices.length, 3);
  assert.deepEqual(normaliseLauncherPrefs(null).prefs, { aliases: [], quicklinks: [] });
});

test("aliasInvocation: the first word equals an alias and text follows", () => {
  const sum = { id: "ai.summarize", label: "Summarize", aliases: ["sum"], runWith: () => {}, run: () => {} };
  const hit = aliasInvocation("SUM  the quarterly report", [dup, sum]);
  assert.equal(hit?.command.id, "ai.summarize");
  assert.equal(hit?.args, "the quarterly report");
  assert.equal(aliasInvocation("sum", [sum]), null);
  assert.equal(aliasInvocation("summary of x", [sum]), null);
  assert.equal(aliasInvocation("dd x", [{ ...dup, aliases: ["dd"] }]), null);
});

test("aliasInvocation: a view-built command (AI command) is also invokable", () => {
  const tr = { id: "ai-command.tr", label: "Translate", aliases: ["tr"], viewWith: () => ({ kind: "list" as const }), run: () => {} };
  assert.equal(aliasInvocation("tr bonjour", [tr])?.args, "bonjour");
});

test("mergeLauncherPrefs keeps every local entry and adds the server's others (HC41)", () => {
  const local = { aliases: [{ alias: "dd", commandId: "a" }], quicklinks: [{ id: "q1", name: "Mine", keyword: "m", template: "https://a.test/{query}" }] };
  const server = {
    aliases: [{ alias: "DD", commandId: "b" }, { alias: "x", commandId: "c" }],
    quicklinks: [{ id: "q1", name: "Old", keyword: "m", template: "https://b.test/{query}" }, { id: "q2", name: "Other", keyword: "o", template: "https://c.test/{query}" }],
  };
  const merged = mergeLauncherPrefs(local, server);
  assert.deepEqual(merged.aliases.map((alias) => alias.commandId), ["a", "c"]);
  assert.deepEqual(merged.quicklinks.map((link) => link.name), ["Mine", "Other"]);
});

test("code-declared aliases pass the same check as the user's: none may shadow a destructive command", () => {
  const commands = [
    { id: "ai-command.delete", label: "Delete", group: "AI Commands", aliases: ["delete"], run: () => undefined },
    { id: "ai-command.tldr", label: "TL;DR", group: "AI Commands", aliases: ["tldr"], run: () => undefined },
    { id: "block.delete", label: "delete", group: "Edit", destructive: true, run: () => undefined },
  ];
  const checked = withCheckedAliases(commands, [{ alias: "short", commandId: "ai-command.tldr" }]);
  assert.equal(checked[0].aliases, undefined);
  assert.deepEqual(checked[1].aliases, ["tldr", "short"]);
});
