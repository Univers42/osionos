// Drops persisted embed tabs that cannot load for this visitor. A layout saved
// while a surface was configured (or on a dev machine) is restored verbatim
// otherwise, reopening an iframe onto the visitor's own localhost. A web tab is
// always kept, but a stored url the address rules no longer accept is dropped, so
// an edited or old layout cannot make it load a javascript: or file: page.

import { configuredUrlFor, currentPageHostname, isReachableUrl } from "@/shared/config/appUrls";
import { normalizeBrowserUrl } from "@/shared/lib/webTab";
import type { LayoutNode, WorkspaceTab } from "./layoutTree";

const EMBED_TAB_IDENTIFIER: Readonly<Record<string, string>> = {
  __mail__: "osionos.mail",
  __calendar__: "osionos.calendar",
  __whiteboard__: "osionos.whiteboard",
};

/** Whether a restored tab may stay: never a program tab (its program went back to the desktop
 *  with the page it was held for, PH9); other non-embed tabs always; embed tabs need their
 *  configured URL to be set and the stored URL to be reachable from this page. */
export function isTabRestorable(tab: WorkspaceTab, pageHostname: string): boolean {
  if (tab.kind === "program") return false;
  if (tab.kind !== "embed") return true;
  const identifier = EMBED_TAB_IDENTIFIER[tab.pageId];
  if (identifier && configuredUrlFor(identifier) === "") return false;
  return isReachableUrl(tab.url ?? "", pageHostname);
}

function soundWebTab(tab: WorkspaceTab): WorkspaceTab {
  if (tab.kind !== "browser" || tab.url === undefined) return tab;
  const sound: unknown = tab.url;
  const url = typeof sound === "string" ? normalizeBrowserUrl(sound) : null;
  if (url === tab.url) return tab;
  if (url !== null) return { ...tab, url };
  const empty = { ...tab };
  delete empty.url;
  return empty;
}

export function pruneUnrestorableTabs(node: LayoutNode, pageHostname = currentPageHostname()): LayoutNode {
  if (node.type === "pane") {
    const tabs = node.tabs.filter((tab) => isTabRestorable(tab, pageHostname)).map(soundWebTab);
    if (tabs.length === node.tabs.length && tabs.every((tab, index) => tab === node.tabs[index])) return node;
    const stillActive = tabs.some((tab) => tab.tabId === node.activeTabId);
    return { ...node, tabs, activeTabId: stillActive ? node.activeTabId : (tabs[0]?.tabId ?? null) };
  }
  return { ...node, children: node.children.map((child) => pruneUnrestorableTabs(child, pageHostname)) };
}
