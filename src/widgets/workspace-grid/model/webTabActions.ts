/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   webTabActions.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Opening a web tab, and closing its view when the tab leaves the layout. The watch hangs on
// the layout store rather than on each close button, so the strip, the desktop's close chord,
// a pane closed whole or an identity switch all release the view the same way (ADR 0109 WM4).
import { displayHost } from "@/shared/lib/embed";
import { addressOrSearch, browserBackend, forgetWebTabIntent, markWebTabIntent, type BrowserBackend } from "@/shared/lib/webTab";
import { collectPanes, genId, type LayoutNode, type WorkspaceTab } from "./layoutTree";
import { useWorkspaceLayout } from "./workspaceLayout";

export { webTabMode } from "@/shared/lib/webTab";

export const WEB_TAB_TITLE = "Web tab";

// Each web tab owns its page id: openTab focuses an open tab with the same one instead.
export const webTabPageId = (tabId: string) => `__web__:${tabId}`;

/** Opens a web tab in the focused pane on the address, or a search for the words; `null`,
 *  blank or unusable input opens an empty web tab with its address field focused. */
export function openWebTab(input: string | null): void {
  ensureClosedWebTabWatch();
  const tabId = genId("tab");
  const url = input === null ? null : addressOrSearch(input);
  const tab: WorkspaceTab = { tabId, pageId: webTabPageId(tabId), workspaceId: "", kind: "browser", title: url ? displayHost(url) : WEB_TAB_TITLE, icon: "icon:compass", ...(url ? { url } : {}) };
  markWebTabIntent(tabId, url ? "load" : "address");
  const layout = useWorkspaceLayout.getState();
  layout.openTab(tab, layout.activePaneId);
}

const webTabIdsIn = (root: LayoutNode) => collectPanes(root).flatMap((pane) => pane.tabs).filter((tab) => tab.kind === "browser").map((tab) => tab.tabId);

export function removedWebTabIds(prev: LayoutNode, next: LayoutNode): string[] {
  if (prev === next) return [];
  const kept = new Set(webTabIdsIn(next));
  return webTabIdsIn(prev).filter((tabId) => !kept.has(tabId));
}

export function watchClosedWebTabs(backend: BrowserBackend): () => void {
  return useWorkspaceLayout.subscribe((state, prev) => {
    for (const tabId of removedWebTabIds(prev.root, state.root)) {
      forgetWebTabIntent(tabId);
      backend.close(tabId);
    }
  });
}

let closedWebTabWatch: (() => void) | null = null;

/** Started by the first web tab opened or mounted; it lives as long as the page. */
export function ensureClosedWebTabWatch(): void {
  closedWebTabWatch ??= watchClosedWebTabs(browserBackend());
}
