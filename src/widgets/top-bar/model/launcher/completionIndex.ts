/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   completionIndex.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The launcher's local gray-text source (ADR 0114 LS8): page titles, command labels and visited
// sites. Four prefix indexes, each rebuilt only when its own source changes, because the
// frecency table and the visit snapshot are new on every open, the command list on every
// top-bar render, while pages rarely change: pages and commands (unranked), picked (the
// frecent pages and commands, at most 300) and sites. A keystroke is four lookups of two
// binary searches each. One slot per part, like pageRankIndex: one workspace at a time.

import type { PageEntry } from "../../../../entities/page/index.ts";
import type { PaletteCommand } from "../commands.ts";
import { bestMatch, buildPrefixIndex, completionOf, type Completion, type PrefixEntry, type PrefixIndex } from "./prefixIndex.ts";
import { siteEntries, type SiteVisit } from "./siteHistory.ts";

export interface CompletionSources {
  readonly pages: Readonly<Record<string, readonly PageEntry[] | undefined>>;
  readonly workspaceId: string;
  readonly commands: readonly PaletteCommand[];
  readonly visits: readonly SiteVisit[];
  readonly frecency: ReadonlyMap<string, number>;
}

export interface CompletionIndexes {
  readonly pages: PrefixIndex;
  readonly commands: PrefixIndex;
  readonly picked: PrefixIndex;
  readonly sites: PrefixIndex;
}

interface Titles {
  readonly index: PrefixIndex;
  readonly textOf: ReadonlyMap<string, string>;
}

const slot = <Key extends readonly unknown[], Value>(build: (...key: Key) => Value) => {
  let memo: { key: Key; value: Value } | null = null;
  return (...key: Key): Value => {
    if (memo === null || key.some((part, at) => part !== memo?.key[at])) memo = { key, value: build(...key) };
    return memo.value;
  };
};

const titlesFrom = (entries: PrefixEntry[]): Titles =>
  ({ index: buildPrefixIndex(entries), textOf: new Map(entries.map((entry) => [entry.key, entry.text])) });

const pagesOf = slot((pages: CompletionSources["pages"], workspaceId: string) => titlesFrom(pageEntries(pages[workspaceId] ?? [])));
const commandsOf = slot((commands: readonly PaletteCommand[]) => titlesFrom(commandEntries(commands)));

const pickedOf = slot((pages: Titles, commands: Titles, frecency: ReadonlyMap<string, number>): PrefixIndex => {
  const entries: PrefixEntry[] = [];
  for (const [key, score] of frecency) {
    const text = pages.textOf.get(key) ?? commands.textOf.get(key);
    if (text !== undefined) entries.push({ text, key, frecency: score });
  }
  return buildPrefixIndex(entries);
});

const sitesOf = slot((visits: readonly SiteVisit[]): PrefixIndex => buildPrefixIndex(siteEntries(visits)));

export function completionIndexes({ pages, workspaceId, commands, visits, frecency }: CompletionSources): CompletionIndexes {
  const pageTitles = pagesOf(pages, workspaceId);
  const commandTitles = commandsOf(commands);
  return { pages: pageTitles.index, commands: commandTitles.index, picked: pickedOf(pageTitles, commandTitles, frecency), sites: sitesOf(visits) };
}

// The order one index would give: higher frecency, then shorter text, then pages, commands,
// sites. A picked title also sits unranked in its own index, so `picked` is asked first.
const outranks = (challenger: PrefixEntry, holder: PrefixEntry): boolean =>
  challenger.frecency > holder.frecency
  || (challenger.frecency === holder.frecency && challenger.text.length < holder.text.length);

export function localCompletion(sources: CompletionSources, typed: string): Completion | null {
  const { pages, commands, picked, sites } = completionIndexes(sources);
  let best: PrefixEntry | null = null;
  for (const index of [picked, pages, commands, sites]) {
    const match = bestMatch(index, typed);
    if (match && (best === null || outranks(match, best))) best = match;
  }
  return completionOf(typed, best);
}

function pageEntries(pages: readonly PageEntry[]): PrefixEntry[] {
  const entries: PrefixEntry[] = [];
  for (const page of pages) {
    if (!page.archivedAt && page.title) entries.push({ text: page.title, key: `page:${page._id}`, frecency: -Infinity });
  }
  return entries;
}

// Caveat: a command's `when` is read when the command index is built, so a command that becomes
// available completes only once the command list is handed out again, and one that stops
// being available still completes until then (accepting it only fills the text).
function commandEntries(commands: readonly PaletteCommand[]): PrefixEntry[] {
  const entries: PrefixEntry[] = [];
  for (const command of commands) {
    if (!command.destructive && isShown(command)) entries.push({ text: command.label, key: `command:${command.id}`, frecency: -Infinity });
  }
  return entries;
}

function isShown(command: PaletteCommand): boolean {
  try {
    return command.when?.() ?? true;
  } catch {
    return false;
  }
}
