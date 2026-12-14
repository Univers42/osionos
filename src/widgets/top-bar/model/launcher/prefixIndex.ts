/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   prefixIndex.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The prefix index behind local gray text (ADR 0114 LS8, LS9). Built once per source change:
// folded texts sorted, a priority rank per entry, and a sparse table of range minima over that
// rank. A keystroke is two binary searches plus one O(1) range lookup, never a scan.

import { grayTextFor } from "./completion.ts";

export interface PrefixEntry {
  /** What the gray text completes to, as shown. */
  readonly text: string;
  /** The frecency key of its row (`kind:id`). */
  readonly key: string;
  /** frecency.ts's f; higher is more frecent; -Infinity when never picked. */
  readonly frecency: number;
}

export interface PrefixIndex {
  readonly folded: readonly string[];
  readonly entries: readonly PrefixEntry[];
  /** rank[i]: the priority of sorted entry i, 0 is best. */
  readonly rank: Int32Array;
  /** table[level * n + i]: the sorted position with the best rank in [i, i + 2^level). */
  readonly table: Int32Array;
}

export interface Completion {
  readonly text: string;
  readonly key: string;
  readonly gray: string;
}

const fold = (text: string): string => text.normalize("NFC").toLowerCase();

const better = (left: PrefixEntry, right: PrefixEntry, leftOrder: number, rightOrder: number): number =>
  (right.frecency - left.frecency || 0) || left.text.length - right.text.length || leftOrder - rightOrder;

function sparseTable(rank: Int32Array): Int32Array {
  const n = rank.length;
  const levels = n > 1 ? Math.floor(Math.log2(n)) + 1 : 1;
  const table = new Int32Array(levels * n);
  for (let i = 0; i < n; i++) table[i] = i;
  for (let level = 1; level < levels; level++) {
    const half = 1 << (level - 1);
    for (let i = 0; i + (1 << level) <= n; i++) {
      const left = table[(level - 1) * n + i];
      const right = table[(level - 1) * n + i + half];
      table[level * n + i] = rank[left] <= rank[right] ? left : right;
    }
  }
  return table;
}

export function buildPrefixIndex(input: readonly PrefixEntry[]): PrefixIndex {
  const keyed = input.map((entry, order) => ({ entry, order, folded: fold(entry.text) }));
  keyed.sort((left, right) => (left.folded < right.folded ? -1 : left.folded > right.folded ? 1 : left.order - right.order));
  const byPriority = keyed.map((_, position) => position);
  byPriority.sort((left, right) => better(keyed[left].entry, keyed[right].entry, keyed[left].order, keyed[right].order));
  const rank = new Int32Array(keyed.length);
  byPriority.forEach((position, priority) => { rank[position] = priority; });
  return { folded: keyed.map((item) => item.folded), entries: keyed.map((item) => item.entry), rank, table: sparseTable(rank) };
}

/** The first sorted position where `beyond(folded[i])` holds; `beyond` must be monotonic. */
function firstWhere(folded: readonly string[], beyond: (text: string) => boolean): number {
  let low = 0;
  let high = folded.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (beyond(folded[middle])) high = middle;
    else low = middle + 1;
  }
  return low;
}

function bestIn(index: PrefixIndex, from: number, to: number): number {
  const n = index.rank.length;
  const level = Math.floor(Math.log2(to - from));
  const left = index.table[level * n + from];
  const right = index.table[level * n + to - (1 << level)];
  return index.rank[left] <= index.rank[right] ? left : right;
}

/** The best entry that starts with `typed` and is longer than it, or null. */
export function bestCompletion(index: PrefixIndex, typed: string): Completion | null {
  const head = fold(typed);
  if (head.length === 0) return null;
  // Entries equal to `head` sort first in its prefix range; they add nothing, so skip them.
  const from = firstWhere(index.folded, (text) => text > head);
  const to = firstWhere(index.folded, (text) => text > head && !text.startsWith(head));
  if (from >= to) return null;
  const entry = index.entries[bestIn(index, from, to)];
  // Caveat: a letter whose lower case changes length (Turkish "İ") can match in the folded
  // order yet fail grayTextFor's per-length check; such a candidate draws nothing (under-draws).
  const gray = grayTextFor(typed, entry.text);
  return gray ? { text: entry.text, key: entry.key, gray } : null;
}
