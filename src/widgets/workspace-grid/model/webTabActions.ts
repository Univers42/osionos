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
import { onAppRemoved } from "@/features/marketplace/model/appRemoved";
import { displayHost } from "@/shared/lib/embed";
import {
  browserBackend, currentWebSearch, desktopBrowserBridge, fillSearchTemplate, forgetWebTabIntent, markWebTabIntent, normalizeBrowserUrl, onMenuOpen, onPreviewFile,
  webTabMode, type BrowserBackend, type DesktopBrowserBridge, type WebTabIntent,
} from "@/shared/lib/webTab";
import { collectPanes, findOpenTab, findPane, genId, removedTabIds, type LayoutNode, type WorkspaceTab } from "./layoutTree";
import { forgetPreviewFile, previewFileOf, rememberPreviewFile, routePreviewFile } from "./previewSource";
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

// One tab per app: the id is the app's, so opening an app that is already open focuses its tab.
export const appTabId = (appId: string) => `app-${appId}`;

/** Opens one of the owner's apps in its own view (ruling apps-os AO35), or focuses its open tab.
 *  `url` is what the tab names while nothing is loaded; the desktop opens by `appId` alone.
 *  In the background the tab joins the strip without taking the pane: its pane is not drawn, so
 *  the load starts here, and the desktop holds the page once it has loaded (AO12). */
export function openAppTab(app: { appId: string; title: string; url: string; homeOrigin?: string }, { background = false, backend }: { background?: boolean; backend?: Pick<BrowserBackend, "openApp"> } = {}): void {
  ensureClosedWebTabWatch();
  const tabId = appTabId(app.appId);
  const layout = useWorkspaceLayout.getState();
  const tab: WorkspaceTab = { tabId, pageId: webTabPageId(tabId), workspaceId: "", kind: "browser", title: app.title, icon: "icon:compass", url: app.url, appId: app.appId, ...(app.homeOrigin ? { homeOrigin: app.homeOrigin } : {}) };
  const open = findOpenTab(layout.root, tab.pageId);
  const isOpen = Boolean(open);
  // The app's web address can change between two opens; its chrome names it only at its current home (OR7).
  if (app.homeOrigin && open && open.tab.homeOrigin !== app.homeOrigin) layout.updateTabsForPage(tab.pageId, { homeOrigin: app.homeOrigin });
  if (background) {
    if (isOpen) return;
    layout.openBackgroundTab(tab, layout.activePaneId);
    void (backend ?? browserBackend()).openApp(tabId, app.appId);
    return;
  }
  if (!isOpen) markWebTabIntent(tabId, "load");
  layout.openTab(tab, layout.activePaneId);
}

/** An empty web tab in a new pane beside the focused one. */
export function openWebTabBeside(): void {
  const layout = useWorkspaceLayout.getState();
  layout.splitWith(layout.activePaneId, "row", addressTab(null), "after");
}

const previewIn = (root: LayoutNode, paneId: string, key: string, live: boolean): string | undefined =>
  findPane(root, paneId)?.tabs.find((tab) => {
    const shown = previewFileOf(tab.tabId);
    return shown?.key === key && shown.live === live;
  })?.tabId;

export interface PreviewTabOptions { live?: boolean; machine?: string }

/** A preview main granted (ADR 0112 LP13), in the focused pane or a new pane beside it, named by the file;
 *  a preview of the same file, as live or not as this one (HL4), already in the focused pane is focused instead. */
export function openPreviewTab(url: string, title: string, placement: "beside" | "here", file?: string, options: PreviewTabOptions = {}): void {
  const layout = useWorkspaceLayout.getState();
  const live = options.live === true;
  const open = file !== undefined && placement === "here" ? previewIn(layout.root, layout.activePaneId, file, live) : undefined;
  if (open !== undefined) return layout.setActiveTab(layout.activePaneId, open);
  const tab = { ...newWebTab(url, live ? "live-preview" : "preview"), title };
  if (file !== undefined) rememberPreviewFile(tab.tabId, { key: file, machine: options.machine, live });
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

// ADR 0129: main's page menu asks for a link in a new tab, or a web search of the selected words.
export type MenuOpenEvent = { fromTabId: string; url: string } | { fromTabId: string; search: string };
const MAX_MENU_TEXT = 8192;
const isMenuText = (value: unknown): value is string => typeof value === "string" && value !== "" && value.length <= MAX_MENU_TEXT;

/** The message as main sends it, or null: it is unchecked until here. */
export function readMenuOpenEvent(data: unknown): MenuOpenEvent | null {
  if (typeof data !== "object" || data === null) return null;
  const { fromTabId, url, search } = data as Record<string, unknown>;
  if (!isMenuText(fromTabId)) return null;
  if (isMenuText(url) && search === undefined) return { fromTabId, url };
  if (isMenuText(search) && url === undefined) return { fromTabId, search };
  return null;
}

/** A link opens in a background tab beside its page, as Firefox opens one, and loads at once through
 *  main's own grant (WM1). It carries no intent: a later open of the tab is the owner's own click. */
export function routeMenuOpen(data: unknown, bridge: Pick<DesktopBrowserBridge, "openLink"> | null = desktopBrowserBridge()): void {
  const event = readMenuOpenEvent(data);
  if (!event) return;
  if ("search" in event) {
    openWebSearch(event.search);
    return;
  }
  if (!bridge?.openLink) return;
  const layout = useWorkspaceLayout.getState();
  const paneId = collectPanes(layout.root).find((pane) => pane.tabs.some((tab) => tab.tabId === event.fromTabId))?.id ?? layout.activePaneId;
  const tabId = genId("tab");
  layout.openBackgroundTab({ tabId, pageId: webTabPageId(tabId), workspaceId: "", kind: "browser", title: displayHost(event.url), icon: "icon:compass", url: event.url }, paneId);
  void bridge.openLink(tabId, event.fromTabId, event.url);
}


export const removedWebTabIds = (prev: LayoutNode, next: LayoutNode): string[] => removedTabIds(prev, next, "browser");

export function watchClosedWebTabs(backend: BrowserBackend): () => void {
  return useWorkspaceLayout.subscribe((state, prev) => {
    for (const tabId of removedWebTabIds(prev.root, state.root)) {
      forgetWebTabIntent(tabId);
      forgetPreviewFile(tabId);
      backend.close(tabId);
    }
  });
}

let closedWebTabWatch: (() => void) | null = null;

/** Started by the first web tab opened or mounted, with main's page menu; both live as long as the page. */
export function ensureClosedWebTabWatch(): void {
  if (closedWebTabWatch) return;
  const stopClosed = watchClosedWebTabs(browserBackend());
  const stopPreviewFile = onPreviewFile(routePreviewFile);
  const stopMenuOpen = onMenuOpen((data) => routeMenuOpen(data));
  // A removed app has no address to load and nothing stored to show: its tab goes with it.
  const stopRemoved = onAppRemoved((appId) => useWorkspaceLayout.getState().closeTabsForPages(new Set([webTabPageId(appTabId(appId))])));
  closedWebTabWatch = () => { stopClosed(); stopPreviewFile(); stopMenuOpen(); stopRemoved(); };
}
