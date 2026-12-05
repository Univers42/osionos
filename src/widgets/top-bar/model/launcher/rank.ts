/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   rank.ts                                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The launcher ranker (ruling LC11-LC15). Stage 1 is a cheap subsequence filter over the
// precomputed lowercase title, aliases and keywords; stage 2 runs the fzf-style aligner
// (fuzzyScore.ts) on at most PRE_RANK_LIMIT survivors. The order is the tuple
// (exactAlias, aliasPrefix, match, frecency), then source order, so never-used items keep
// the order their sources gave them. The title is the primary alias; keywords feed the match
// score only. A command's own title earns exact/prefix only once it has frecency (LC15).

import { fuzzyScore } from "./fuzzyScore.ts";

export type RankItemKind = "page" | "command" | "action";

export interface RankItem {
  readonly kind: RankItemKind;
  readonly id: string;
  readonly title: string;
  readonly keywords?: readonly string[];
  readonly aliases?: readonly string[];
  readonly destructive?: boolean;
}

export interface RankEntry<T extends RankItem = RankItem> {
  readonly item: T;
  /** `kind:id`, the frecency key. */
  readonly key: string;
  readonly lowerTitle: string;
  readonly lowerAliases: readonly string[];
  /** Title, aliases then keywords; `lowerFields[i]` is `fields[i].toLowerCase()`. */
  readonly fields: readonly string[];
  readonly lowerFields: readonly string[];
  readonly hidden: boolean;
}

export interface RankIndex<T extends RankItem = RankItem> {
  readonly entries: readonly RankEntry<T>[];
}

export interface RankOptions {
  /** `kind:id` → Firefox frecency f; higher is more frecent, absent is never used. */
  readonly frecency?: ReadonlyMap<string, number>;
  readonly limit?: number;
  /** "command" is the `>` mode, the only one that lists destructive commands. */
  readonly mode?: "command";
}

/** Survivors of stage 1 beyond this are cut by (exact, prefix, frecency, order) before stage 2. */
export const PRE_RANK_LIMIT = 200;

/** Destructive by id even when the source does not flag it. */
const DESTRUCTIVE_COMMAND_IDS: ReadonlySet<string> = new Set(["edit.delete"]);

export function buildRankIndex<T extends RankItem>(items: readonly T[]): RankIndex<T> {
  return {
    entries: items.map((item) => {
      const aliases = item.aliases ?? [];
      const fields = [item.title, ...aliases, ...(item.keywords ?? [])];
      const lowerFields = fields.map((field) => field.toLowerCase());
      return {
        item,
        key: `${item.kind}:${item.id}`,
        lowerTitle: lowerFields[0],
        lowerAliases: lowerFields.slice(1, 1 + aliases.length),
        fields,
        lowerFields,
        hidden: item.destructive === true || (item.kind === "command" && DESTRUCTIVE_COMMAND_IDS.has(item.id)),
      };
    }),
  };
}

interface Candidate<T extends RankItem> {
  readonly entry: RankEntry<T>;
  readonly order: number;
  readonly frecency: number;
  readonly exact: boolean;
  readonly prefix: boolean;
  score: number;
}

function isSubsequence(pattern: string, text: string): boolean {
  let from = 0;
  for (let i = 0; i < pattern.length; i += 1) {
    const at = text.indexOf(pattern[i], from);
    if (at < 0) return false;
    from = at + 1;
  }
  return true;
}

function matchesAnyField(entry: RankEntry, query: string): boolean {
  for (const field of entry.lowerFields) if (isSubsequence(query, field)) return true;
  return false;
}

function bestFieldScore(entry: RankEntry, query: string): number {
  let best = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < entry.fields.length; i += 1) {
    const score = fuzzyScore(entry.fields[i], query, entry.lowerFields[i]);
    if (score > best) best = score;
  }
  return best;
}

function candidateFor<T extends RankItem>(entry: RankEntry<T>, order: number, query: string, frecency: number): Candidate<T> {
  // LC15: an unused command's title is a match, not an alias.
  const titleCounts = entry.item.kind !== "command" || frecency > 0;
  let exact = titleCounts && entry.lowerTitle === query;
  let prefix = titleCounts && entry.lowerTitle.startsWith(query);
  for (const alias of entry.lowerAliases) {
    exact ||= alias === query;
    prefix ||= alias.startsWith(query);
  }
  return { entry, order, frecency, exact, prefix, score: 0 };
}

const byKeys = (a: Candidate<RankItem>, b: Candidate<RankItem>): number =>
  Number(b.exact) - Number(a.exact) || Number(b.prefix) - Number(a.prefix);
const byFrecencyThenOrder = (a: Candidate<RankItem>, b: Candidate<RankItem>): number =>
  b.frecency - a.frecency || a.order - b.order;
const preRank = (a: Candidate<RankItem>, b: Candidate<RankItem>): number => byKeys(a, b) || byFrecencyThenOrder(a, b);
const finalRank = (a: Candidate<RankItem>, b: Candidate<RankItem>): number =>
  byKeys(a, b) || b.score - a.score || byFrecencyThenOrder(a, b);

/**
 * Ranks the entries of `indexes` (in that source order) against `query`. An empty query lists
 * every visible item, frecent first. Never mutates the indexes.
 */
export function rankItems<T extends RankItem>(indexes: readonly RankIndex<T>[], rawQuery: string, options: RankOptions = {}): T[] {
  const query = rawQuery.trim().toLowerCase();
  const showHidden = options.mode === "command";
  const candidates: Candidate<T>[] = [];
  let order = 0;
  for (const index of indexes) {
    for (const entry of index.entries) {
      order += 1;
      if (entry.hidden && !showHidden) continue;
      if (query.length > 0 && !matchesAnyField(entry, query)) continue;
      candidates.push(candidateFor(entry, order, query, options.frecency?.get(entry.key) ?? 0));
    }
  }
  let ranked = candidates;
  if (query.length === 0) {
    ranked.sort(byFrecencyThenOrder);
  } else {
    if (ranked.length > PRE_RANK_LIMIT) ranked = ranked.sort(preRank).slice(0, PRE_RANK_LIMIT);
    for (const candidate of ranked) candidate.score = bestFieldScore(candidate.entry, query);
    ranked.sort(finalRank);
  }
  const limit = options.limit ?? ranked.length;
  return ranked.slice(0, limit).map((candidate) => candidate.entry.item);
}
