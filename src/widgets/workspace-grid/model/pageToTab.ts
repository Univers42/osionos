/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   pageToTab.ts                                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/08 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/08 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import type { ActivePage, PageEntry } from "@/entities/page";
import { genId, type TabKind, type WorkspaceTab } from "./layoutTree";

/** Build a tab descriptor from a stored page (sidebar drop / programmatic open). */
export function pageEntryToTab(
  page: Pick<PageEntry, "_id" | "workspaceId" | "title" | "icon" | "surface" | "databaseId">,
): WorkspaceTab {
  // surface 'app' (a marketplace record) opens as a detail page, NOT the database grid —
  // must be branched before the databaseId rule since app records also carry a databaseId.
  const kind: TabKind =
    page.surface === "folder" ? "folder" : page.surface === "app" ? "page" : page.databaseId ? "database" : "page";
  return {
    tabId: genId("tab"),
    pageId: page._id,
    workspaceId: page.workspaceId,
    kind,
    title: page.title,
    icon: page.icon ?? undefined,
    databaseId: page.databaseId ?? null,
  };
}

type TabSource = Parameters<typeof pageEntryToTab>[0];

/** The slice of the workspace layout store that opening beside the active pane needs. */
export interface SideSplitLayout {
  activePaneId: string;
  splitWith: (paneId: string, direction: "row" | "column", tab: WorkspaceTab, side: "before" | "after") => void;
}

/** Open a page in a new pane to the right of the active one ("Open to side" / "Open in split"). */
export function openPageToSide(layout: SideSplitLayout, page: TabSource): void {
  layout.splitWith(layout.activePaneId, "row", pageEntryToTab(page), "after");
}

/** Build a tab descriptor from the legacy ActivePage shape (openPage handoff). */
export function activePageToTab(page: ActivePage): WorkspaceTab {
  const kind: TabKind = page.kind === "home" ? "home" : page.kind;
  return {
    tabId: genId("tab"),
    pageId: page.id,
    workspaceId: page.workspaceId,
    kind,
    title: page.title,
    icon: page.icon,
    databaseId: page.databaseId ?? null,
  };
}
