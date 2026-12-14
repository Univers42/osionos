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
// a pane closed whole or an identity switch all release the view the same way (ADR 0111 WM4).
import { displayHost } from "@/shared/lib/embed";
import {
  browserBackend, currentWebSearch, fillSearchTemplate, forgetWebTabIntent, markWebTabIntent, normalizeBrowserUrl, webTabMode,
  type BrowserBackend, type WebTabIntent,
} from "@/shared/lib/webTab";
import { collectPanes, findPane, genId, type LayoutNode, type WorkspaceTab } from "./layoutTree";
import { useWorkspaceLayout } from "./workspaceLayout";

export const WEB_TAB_TITLE = "Web tab";

// Each web tab owns its page id: openTab focuses an open tab with the same one instead.
export const webTabPageId = (tabId: string) => `__web__:${tabId}`;

export function newWebTab(url: string | null, intent: WebTabIntent): WorkspaceTab {
  ensureClosedWebTabWatch();
  const tabId = genId("tab");
  markWebTabIntent(tabId, intent);
  return { tabId, pageId: webTabPageId(tabId), workspaceId: "", kind: "browser", title: url ? displayHost(url) : WEB_TAB_TITLE, icon: "icon:compass", ...(url ? { url } : {}) };
}

const addressTab = (input: string | null): WorkspaceTab => {
  const url = input === null ? null : normalizeBrowserUrl(input);
  return newWebTab(url, url ? "load" : "address");
};

/** Opens a web tab in the focused pane on the address; `null` or text that is not an address
 *  opens an empty web tab with its address field focused. Words are openWebSearch's. */
export function openWebTab(input: string | null): void {
  const layout = useWorkspaceLayout.getState();
  layout.openTab(addressTab(input), layout.activePaneId);
}

/** An empty web tab in a new pane beside the focused one. */
export function openWebTabBeside(): void {
  const layout = useWorkspaceLayout.getState();
  layout.splitWith(layout.activePaneId, "row", addressTab(null), "after");
}

// Which file each preview tab shows, by the frame's opaque key: the URL names a token, not the
// file, so it cannot tell two opens of one file apart. In memory like the intents: a restored preview
// is ended (LP10), and focusing it would hide the fresh token behind the ended line.
const previewFiles = new Map<string, string>();

const previewIn = (root: LayoutNode, paneId: string, file: string): string | undefined =>
  findPane(root, paneId)?.tabs.find((tab) => previewFiles.get(tab.tabId) === file)?.tabId;

/** A preview main granted (ADR 0112 LP13), in the focused pane or a new pane beside it, named by the file;
 *  a preview of the same file already in the focused pane is focused instead. */
export function openPreviewTab(url: string, title: string, placement: "beside" | "here", file?: string): void {
  const layout = useWorkspaceLayout.getState();
  const open = file !== undefined && placement === "here" ? previewIn(layout.root, layout.activePaneId, file) : undefined;
  if (open !== undefined) return layout.setActiveTab(layout.activePaneId, open);
  const tab = { ...newWebTab(url, "preview"), title };
  if (file !== undefined) previewFiles.set(tab.tabId, file);
  if (placement === "here") layout.openTab(tab, layout.activePaneId);
  else layout.splitWith(layout.activePaneId, "row", tab, "after");
}

export interface WebSearchDeps {
  mode: "desktop" | "web";
  template: string;
  openWindow: (url: string, target: string, features: string) => unknown;
}

const searchDeps = (): WebSearchDeps => ({
  mode: webTabMode(),
  template: currentWebSearch().template,
  openWindow: (url, target, features) => globalThis.open?.(url, target, features),
});

/** Searches the web for `query`: a web tab on the desktop, a new browser tab elsewhere. False,
 *  and nothing opened, when the words are blank or the template is not a BD7 template. */
export function openWebSearch(query: string, deps: WebSearchDeps = searchDeps()): boolean {
  const words = query.trim();
  const url = words === "" ? null : fillSearchTemplate(deps.template, words);
  if (!url) return false;
  if (deps.mode === "web") {
    deps.openWindow(url, "_blank", "noopener");
    return true;
  }
  const layout = useWorkspaceLayout.getState();
  layout.openTab(newWebTab(url, { search: words, template: deps.template }), layout.activePaneId);
  return true;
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
      previewFiles.delete(tabId);
      backend.close(tabId);
    }
  });
}

let closedWebTabWatch: (() => void) | null = null;

/** Started by the first web tab opened or mounted; it lives as long as the page. */
export function ensureClosedWebTabWatch(): void {
  closedWebTabWatch ??= watchClosedWebTabs(browserBackend());
}
