/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   pageRankIndex.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The page source of the launcher (LC13): one RankIndex per (pages map, workspace), rebuilt
// only when the store hands out a new `pages` map or the workspace changes, so a keystroke
// never re-lowercases 5,000 titles. A single slot: the launcher shows one workspace at a time.

import type { PageEntry } from "../../../../entities/page/index.ts";

import { buildRankIndex, type RankIndex, type RankItem } from "./rank.ts";

type PagesByWorkspace = Readonly<Record<string, readonly PageEntry[] | undefined>>;

let memo: { pages: PagesByWorkspace; workspaceId: string; index: RankIndex } | null = null;

export function pageRankIndex(pages: PagesByWorkspace, workspaceId: string): RankIndex {
  if (memo !== null && memo.pages === pages && memo.workspaceId === workspaceId) return memo.index;
  const items: RankItem[] = [];
  for (const page of pages[workspaceId] ?? []) {
    if (page.archivedAt) continue;
    items.push({ kind: "page", id: page._id, title: page.title || "Untitled" });
  }
  const index = buildRankIndex(items);
  memo = { pages, workspaceId, index };
  return index;
}
