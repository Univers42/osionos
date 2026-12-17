/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   carriedTab.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/17 01:30:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/17 01:30:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import type { DragKind } from "@/store/dragSession";
import type { PaneNode, WorkspaceTab } from "./layoutTree";
import { pageEntryToTab } from "./pageToTab";

type PageSource = Parameters<typeof pageEntryToTab>[0];

export interface CarriedDrag {
  kind: DragKind;
  tabId: string | null;
  pageId: string | null;
}

/** What a drag is carrying, as the tab it will become: a pane's tab, or a sidebar page. A folder,
 *  which no pane opens by a drop, and anything not found carry no tab. */
export function carriedTab(drag: CarriedDrag, panes: readonly PaneNode[], pageById: (id: string) => PageSource | null | undefined): WorkspaceTab | null {
  if (drag.kind === "tab" && drag.tabId) {
    for (const pane of panes) {
      const tab = pane.tabs.find((candidate) => candidate.tabId === drag.tabId);
      if (tab) return tab;
    }
    return null;
  }
  if (drag.kind !== "page" || !drag.pageId) return null;
  const page = pageById(drag.pageId);
  return page && page.surface !== "folder" ? pageEntryToTab(page) : null;
}
