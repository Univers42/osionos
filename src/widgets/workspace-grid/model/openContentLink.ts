/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   openContentLink.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The one place a click on a link in page content opens it (ADR 0111). With "Open web links in
// a web tab beside the page" on, a plain click on an http(s) link opens in the web tab beside
// the page; anything else, and everything when the setting is off, opens a window as before.
import { useUIStore } from "@/shared/config/uiStore";
import { safeHttpUrl } from "@/shared/lib/embed";
import { browserBackend, type BrowserBackend } from "@/shared/lib/webTab";

import { collectPanes, type LayoutNode, type PaneNode, type WorkspaceTab } from "./layoutTree";
import { newWebTab, webTabPageId } from "./webTabActions";
import { useWorkspaceLayout } from "./workspaceLayout";

export interface LinkClick { button: number; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }

export interface ContentLinkDeps {
  besideOn: () => boolean;
  openWindow: (url: string, target: string, features: string) => unknown;
  openBeside: (url: string, pagePaneId: string | null) => void;
}

export const isPlainClick = (click: LinkClick): boolean => click.button === 0 && !click.ctrlKey && !click.metaKey && !click.shiftKey && !click.altKey;

export function paneIdOf(element: Element | null): string | null {
  return element?.closest("[data-osio-pane]")?.getAttribute("data-osio-pane") ?? null;
}

// The web tab already beside the page: the shown one first, then any in another pane.
function besideWebTab(root: LayoutNode, pagePaneId: string): { pane: PaneNode; tab: WorkspaceTab } | null {
  const others = collectPanes(root).filter((pane) => pane.id !== pagePaneId);
  const shown = others.find((pane) => pane.tabs.some((tab) => tab.tabId === pane.activeTabId && tab.kind === "browser"));
  const pane = shown ?? others.find((candidate) => candidate.tabs.some((tab) => tab.kind === "browser"));
  const tab = shown ? shown.tabs.find((entry) => entry.tabId === shown.activeTabId) : pane?.tabs.find((entry) => entry.kind === "browser");
  return pane && tab ? { pane, tab } : null;
}

/** Loads `url` in the web tab beside the page's pane, or splits one off it when there is none. */
export function openLinkBeside(url: string, pagePaneId: string | null, backend: Pick<BrowserBackend, "open"> = browserBackend()): void {
  const layout = useWorkspaceLayout.getState();
  const paneId = pagePaneId ?? layout.activePaneId;
  const existing = besideWebTab(layout.root, paneId);
  if (!existing) {
    layout.splitWith(paneId, "row", newWebTab(url, "load"), "after");
    return;
  }
  layout.updateTabsForPage(webTabPageId(existing.tab.tabId), { url });
  layout.setActiveTab(existing.pane.id, existing.tab.tabId);
  void backend.open(existing.tab.tabId, url);
}

const contentLinkDeps = (): ContentLinkDeps => ({
  besideOn: () => useUIStore.getState().webLinksBeside,
  openWindow: (url, target, features) => globalThis.open?.(url, target, features),
  openBeside: (url, pagePaneId) => openLinkBeside(url, pagePaneId),
});

/** Opens a content link the user clicked; says where it went. */
export function openContentLink(href: string, click: LinkClick, pagePaneId: string | null, deps: ContentLinkDeps = contentLinkDeps()): "beside" | "window" {
  const url = safeHttpUrl(href);
  if (url !== "" && isPlainClick(click) && deps.besideOn()) {
    deps.openBeside(url, pagePaneId);
    return "beside";
  }
  deps.openWindow(href, "_blank", "noopener,noreferrer");
  return "window";
}
