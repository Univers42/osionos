/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   rootRows.ts                                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// Root search (ruling LC11-LC15): pages, commands, settings and people ranked together by
// rankItems, then the server rows the ranker could not see (a page found by its content, a
// message), each `kind:id` once. Rows are grouped by kind in the order the kinds first
// appear, so the best row stays on top and every section header shows once.

import type { PaletteResult } from "../search.ts";
import { buildRankIndex, rankItems, type RankIndex, type RankItem, type RankItemKind } from "./rank.ts";

/** A rank item that knows its row; a page item without one resolves through the page store. */
export interface RowItem extends RankItem {
  readonly toRow?: () => PaletteResult | undefined;
}

export interface RootRowsInput {
  readonly indexes: readonly RankIndex<RowItem>[];
  readonly term: string;
  readonly resolvePage: (id: string) => PaletteResult | undefined;
  /** Server rows, appended after the ranked ones when the ranker did not already list them. */
  readonly tail?: readonly PaletteResult[];
  readonly frecency?: ReadonlyMap<string, number>;
  readonly limit?: number;
}

export const ROOT_ROW_LIMIT = 20;

export const rankKindOf = (kind: PaletteResult["kind"]): RankItemKind => (kind === "page" || kind === "command" ? kind : "action");

// Answers and fallbacks are built from the query itself, so there is nothing to rank next time;
// a visited site is ranked by main's own file, which never goes to localStorage (ADR 0114 LS12).
export const remembersPick = (kind: PaletteResult["kind"]): boolean => kind !== "answer" && kind !== "fallback" && kind !== "site" && kind !== "web";

/** The frecency key of a row: the `kind:id` key rank.ts reads. */
export const frecencyKeyOf = (row: Pick<PaletteResult, "kind" | "id">): string => `${rankKindOf(row.kind)}:${row.id}`;

/** An index over rows already built (server rows, settings); the subtitle is matched as a keyword. */
export function rowsIndex(rows: readonly PaletteResult[]): RankIndex<RowItem> {
  return buildRankIndex(rows.map((row) => ({
    kind: rankKindOf(row.kind),
    id: row.id,
    title: row.title,
    keywords: row.subtitle ? [row.subtitle] : undefined,
    toRow: () => row,
  })));
}

function rowOf(item: RowItem, resolvePage: RootRowsInput["resolvePage"]): PaletteResult | undefined {
  if (item.toRow) return item.toRow();
  return item.kind === "page" ? resolvePage(item.id) : undefined;
}

function groupByKind(rows: readonly PaletteResult[]): PaletteResult[] {
  const groups = new Map<PaletteResult["kind"], PaletteResult[]>();
  for (const row of rows) {
    const group = groups.get(row.kind);
    if (group) group.push(row);
    else groups.set(row.kind, [row]);
  }
  return [...groups.values()].flat();
}

export function rankRootRows({ indexes, term, resolvePage, tail = [], frecency, limit = ROOT_ROW_LIMIT }: RootRowsInput): PaletteResult[] {
  if (term.trim().length === 0) return [];
  const seen = new Set<string>();
  const rows: PaletteResult[] = [];
  const add = (row: PaletteResult | undefined) => {
    if (!row || seen.has(frecencyKeyOf(row))) return;
    seen.add(frecencyKeyOf(row));
    rows.push(row);
  };
  for (const item of rankItems(indexes, term, { frecency, limit })) add(rowOf(item, resolvePage));
  for (const row of tail) add(row);
  return groupByKind(rows);
}

/** The used, visible items of `index`, most frecent first: the Suggestions' "Frequent" rows. */
export function topFrecent(index: RankIndex<RowItem>, frecency: ReadonlyMap<string, number>, limit = 5): PaletteResult[] {
  const rows: PaletteResult[] = [];
  for (const item of rankItems([index], "", { frecency })) {
    if (rows.length >= limit || (frecency.get(`${item.kind}:${item.id}`) ?? 0) <= 0) break;
    const row = item.toRow?.();
    if (row) rows.push(row);
  }
  return rows;
}
