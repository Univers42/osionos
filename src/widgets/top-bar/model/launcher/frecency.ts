/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   frecency.ts                                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Launcher frecency (ruling LC14), Firefox's model: one float f per item, the instant at which
// its decayed score would equal 1. A pick adds 1 to the score decayed to now:
// S = e^(λ(f−now)) + 1, f' = now + ln(S)/λ, λ = ln2 / 30 days. A higher f is more frecent,
// so f values compare directly with no decay pass at read time.
// Stored per user and workspace; written only on a pick, through noticingWriter.
// Caveat: last writer wins across tabs. A pick re-reads storage first, so two tabs only lose
// a pick when both write inside the same read-modify-write window; the lost pick costs one
// step of ranking, never data.

import { noticingWriter, readItem } from "../../../../shared/lib/storage-full/noticingWrite.ts";

const DAY_MS = 86_400_000;
export const FRECENCY_HALF_LIFE_MS = 30 * DAY_MS;
export const FRECENCY_CAP = 300;
const LAMBDA = Math.LN2 / FRECENCY_HALF_LIFE_MS;
/** A clock skewed further ahead than this is a corrupt entry, not a frecent one. */
const MAX_FUTURE_MS = 365 * DAY_MS;

const writeFrecency = noticingWriter("Launcher frecency");

export function frecencyStorageKey(userId: string, workspaceId: string): string {
  return `osionos:launcher-frecency:${userId}:${workspaceId}`;
}

/** f after one pick at `now`; the first pick lands at `now` (S = 1). */
export function nextFrecency(previous: number | undefined, now: number): number {
  if (previous === undefined) return now;
  return now + Math.log(Math.exp(LAMBDA * (previous - now)) + 1) / LAMBDA;
}

/** Corrupt JSON, a non-object, and any non-finite or far-future entry read as absent. */
export function parseFrecency(text: string | null, now: number): Map<string, number> {
  const table = new Map<string, number>();
  if (text === null) return table;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return table;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return table;
  for (const [key, value] of Object.entries(parsed)) {
    if (typeof value === "number" && Number.isFinite(value) && value <= now + MAX_FUTURE_MS) table.set(key, value);
  }
  return table;
}

export function readFrecency(userId: string, workspaceId: string, now: number): Map<string, number> {
  return parseFrecency(readItem(frecencyStorageKey(userId, workspaceId)), now);
}

function evictLowest(table: Map<string, number>): void {
  let lowestKey: string | null = null;
  let lowest = Number.POSITIVE_INFINITY;
  for (const [key, value] of table) {
    if (value < lowest) {
      lowest = value;
      lowestKey = key;
    }
  }
  if (lowestKey !== null) table.delete(lowestKey);
}

/** Records a pick of `itemKey` (`kind:id`) and returns the new table; a refused write keeps it in memory. */
export function recordPick(userId: string, workspaceId: string, itemKey: string, now: number): Map<string, number> {
  const table = readFrecency(userId, workspaceId, now);
  table.set(itemKey, nextFrecency(table.get(itemKey), now));
  while (table.size > FRECENCY_CAP) evictLowest(table);
  writeFrecency(frecencyStorageKey(userId, workspaceId), JSON.stringify(Object.fromEntries(table)));
  return table;
}
