/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   launcher-completion-index.test.ts                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The local gray-text source (ADR 0114 LS8): pages, commands and visited sites in one prefix
// index, rebuilt only when one of them changes, never per keystroke.

import assert from "node:assert/strict";
import test from "node:test";

import { completionIndexes, localCompletion, type CompletionSources } from "../../src/widgets/top-bar/model/launcher/completionIndex.ts";
import type { PaletteCommand } from "../../src/widgets/top-bar/model/commands.ts";
import type { PageEntry } from "../../src/entities/page/index.ts";

const page = (id: string, title: string, archivedAt?: string) => ({ _id: id, title, archivedAt }) as unknown as PageEntry;
const command = (id: string, label: string, extra: Partial<PaletteCommand> = {}): PaletteCommand =>
  ({ id, label, group: "General", run: () => undefined, ...extra }) as PaletteCommand;

function sources(overrides: Partial<CompletionSources> = {}): CompletionSources {
  return {
    pages: { w1: [page("p1", "Python notes"), page("p2", "Pyramid plan"), page("old", "Pythagoras", "2026-01-01")] },
    workspaceId: "w1",
    commands: [command("c1", "Open settings"), command("c2", "Delete workspace", { destructive: true })],
    visits: [{ url: "https://github.com/osionos", title: "osionos", frecency: 10 }],
    frecency: new Map([["page:p2", 50]]),
    ...overrides,
  };
}

test("LS8: the most frecent candidate wins; archived pages and destructive commands never complete", () => {
  const input = sources();
  assert.deepEqual(localCompletion(input, "py"), { text: "Pyramid plan", key: "page:p2", gray: "ramid plan" });
  assert.equal(localCompletion(input, "pytha"), null);
  assert.equal(localCompletion(input, "dele"), null);
  assert.equal(localCompletion(input, "open")?.gray, " settings");
  assert.equal(localCompletion(input, "git")?.text, "github.com/osionos");
});

test("LS8: each part is rebuilt only when its own source changes", () => {
  const input = sources();
  const first = completionIndexes(input);
  assert.deepEqual(completionIndexes({ ...input }), first);
  const newFrecency = completionIndexes({ ...input, frecency: new Map(input.frecency) });
  assert.equal(newFrecency.pages, first.pages);
  assert.equal(newFrecency.commands, first.commands);
  assert.equal(newFrecency.sites, first.sites);
  assert.notEqual(newFrecency.picked, first.picked);
  const newVisits = completionIndexes({ ...input, visits: [...input.visits] });
  assert.equal(newVisits.pages, first.pages);
  assert.notEqual(newVisits.sites, first.sites);
  // The command list is a new array on every top-bar render: only its small index rebuilds.
  const newCommands = completionIndexes({ ...input, commands: [...input.commands] });
  assert.equal(newCommands.pages, first.pages);
  assert.notEqual(newCommands.commands, first.commands);
  assert.notEqual(completionIndexes({ ...input, workspaceId: "w2" }).pages, first.pages);
});

test("LS8: across parts the higher frecency wins, then the shorter text, then pages before sites", () => {
  const visits = [{ url: "https://pyramid.example", title: "", frecency: 60 }];
  assert.equal(localCompletion(sources({ visits }), "py")?.text, "pyramid.example");
  assert.equal(localCompletion(sources({ visits, frecency: new Map([["page:p2", 70]]) }), "py")?.text, "Pyramid plan");
  const unpicked = sources({ frecency: new Map(), visits: [{ url: "https://py.example", title: "", frecency: -Infinity }] });
  assert.equal(localCompletion(unpicked, "py")?.text, "py.example");
  assert.equal(localCompletion(sources({ frecency: new Map(), visits: [] }), "py")?.text, "Python notes");
});
