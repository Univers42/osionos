/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   rootSearch.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */


// The sources of root search, read from the stores: the memoised page index, the command
// and setting indexes, and the server rows of this query. The ranking itself is
// launcher/rootRows.ts, which knows no store.

import { useUserStore } from "@/features/auth";
import { usePageStore } from "@/store/usePageStore";
import { pageEntryToTab } from "@/widgets/workspace-grid/model/pageToTab";
import { useWorkspaceLayout } from "@/widgets/workspace-grid/model/workspaceLayout";
import type { PaletteCommand } from "./commands";
import { pageRankIndex } from "./launcher/pageRankIndex";
import { buildRankIndex, type RankIndex } from "./launcher/rank";
import { rankRootRows, rowsIndex, type RowItem } from "./launcher/rootRows";
import { commandRow, type PaletteResult } from "./search";
import { settingOptionItems, type InlineSetting } from "./settingRows";

/** Commands as rank items; rebuilt per call (a few hundred items, no lowercase pass worth keeping). */
export function commandRankIndex(commands: readonly PaletteCommand[]): RankIndex<RowItem> {
  return buildRankIndex(commands.map((command) => ({
    kind: "command" as const,
    id: command.id,
    title: command.label,
    keywords: command.keywords,
    aliases: command.aliases,
    destructive: command.destructive,
    toRow: () => commandRow(command),
  })));
}

function pageRow(id: string): PaletteResult | undefined {
  const page = usePageStore.getState().pageById(id);
  if (!page) return undefined;
  return {
    id: page._id,
    title: page.title || "Untitled",
    kind: "page",
    run: () => useWorkspaceLayout.getState().openTab(pageEntryToTab(page)),
  };
}

export interface RootSearchInput {
  term: string;
  commands: readonly PaletteCommand[];
  /** The ':' table once loaded; null while it loads or after it failed. */
  settings: readonly InlineSetting[] | null;
  /** This query's network rows so far; empty until they arrive. */
  pages: readonly PaletteResult[];
  people: readonly PaletteResult[];
  messages: readonly PaletteResult[];
  frecency?: ReadonlyMap<string, number>;
  /** Visited sites, indexed once per snapshot (launcher/siteHistory.ts siteRanking). */
  sites?: RankIndex<RowItem>;
}

/** Root search: local pages, commands, settings, visited sites and the server rows ranked as one list. */
export function rootSearchRows(input: RootSearchInput): PaletteResult[] {
  const workspaceId = useUserStore.getState().activeWorkspace()?._id;
  const localPages = workspaceId ? [pageRankIndex(usePageStore.getState().pages, workspaceId)] : [];
  const indexes: RankIndex<RowItem>[] = [
    // Remote pages first, so a page found both ways keeps its server snippet.
    rowsIndex(input.pages),
    ...localPages,
    commandRankIndex(input.commands),
    buildRankIndex(settingOptionItems(input.settings ?? [])),
    rowsIndex(input.people),
    ...(input.sites ? [input.sites] : []),
  ];
  return rankRootRows({
    indexes,
    term: input.term,
    resolvePage: pageRow,
    tail: [...input.pages, ...input.people, ...input.messages],
    frecency: input.frecency,
  });
}
