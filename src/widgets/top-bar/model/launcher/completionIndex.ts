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
// sites. Three prefix indexes, each rebuilt only when its own source changes, because the
// frecency table and the visit snapshot are new on every open while pages rarely change:
// titles (pages and commands, unranked), picked (the frecent titles, at most 300) and sites.
// A keystroke is three lookups of two binary searches each. One slot per part, like
// pageRankIndex: the launcher shows one workspace at a time.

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
  readonly titles: PrefixIndex;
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

const titlesOf = slot((pages: CompletionSources["pages"], workspaceId: string, commands: readonly PaletteCommand[]): Titles => {
  const entries = titleEntries(pages[workspaceId] ?? [], commands);
  return { index: buildPrefixIndex(entries), textOf: new Map(entries.map((entry) => [entry.key, entry.text])) };
});

const pickedOf = slot((titles: Titles, frecency: ReadonlyMap<string, number>): PrefixIndex => {
  const entries: PrefixEntry[] = [];
  for (const [key, score] of frecency) {
    const text = titles.textOf.get(key);
    if (text !== undefined) entries.push({ text, key, frecency: score });
  }
  return buildPrefixIndex(entries);
});

const sitesOf = slot((visits: readonly SiteVisit[]): PrefixIndex => buildPrefixIndex(siteEntries(visits)));

export function completionIndexes({ pages, workspaceId, commands, visits, frecency }: CompletionSources): CompletionIndexes {
  const titles = titlesOf(pages, workspaceId, commands);
  return { titles: titles.index, picked: pickedOf(titles, frecency), sites: sitesOf(visits) };
}

// The order one index would give: higher frecency, then shorter text, then titles before sites.
// A picked title also sits unranked in `titles`, so `picked` is asked first and wins the tie.
const outranks = (challenger: PrefixEntry, holder: PrefixEntry): boolean =>
  challenger.frecency > holder.frecency
  || (challenger.frecency === holder.frecency && challenger.text.length < holder.text.length);

export function localCompletion(sources: CompletionSources, typed: string): Completion | null {
  const { titles, picked, sites } = completionIndexes(sources);
  let best: PrefixEntry | null = null;
  for (const index of [picked, titles, sites]) {
    const match = bestMatch(index, typed);
    if (match && (best === null || outranks(match, best))) best = match;
  }
  return completionOf(typed, best);
}

// Caveat: a command's `when` is read when the titles index is built, so a command that becomes
// available completes only once the pages or the command list change, and one that stops
// being available still completes until then (accepting it only fills the text).
function titleEntries(pages: readonly PageEntry[], commands: readonly PaletteCommand[]): PrefixEntry[] {
  const entries: PrefixEntry[] = [];
  for (const page of pages) {
    if (!page.archivedAt && page.title) entries.push({ text: page.title, key: `page:${page._id}`, frecency: -Infinity });
  }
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
