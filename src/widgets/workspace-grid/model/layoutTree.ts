/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   layoutTree.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/08 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/08 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/** A single open document inside a pane (an "onglet"). */
export type TabKind = "page" | "database" | "channel" | "folder" | "home" | "trash" | "profile" | "console" | "messages" | "group" | "collab" | "community" | "embed" | "admin" | "chat" | "settings" | "theme-json" | "page-library" | "machine-file" | "browser" | "whiteboard" | "program";

export interface WorkspaceTab {
  tabId: string;
  pageId: string;
  workspaceId: string;
  kind: TabKind;
  title?: string;
  icon?: string;
  databaseId?: string | null;
  /** Optional view id for `kind: "database"` tabs — opens a specific curated view. */
  viewId?: string;
  /** For `kind: "machine-file"`: an opaque key; the path stays on the node's own page. */
  fileKey?: string;
  /** For a `machine-file` tab from a machine added over SSH: its id; absent for this computer. */
  machine?: string;
  /** Source URL for `kind: "embed"` tabs (Mail/Calendar iframe apps), and the page a `kind: "browser"` web tab shows; absent on an empty web tab. */
  url?: string;
  /** For a `kind: "browser"` tab that is one of the owner's apps: the app's id. The desktop opens
   *  it by this id, in the app's own view; `url` is then only what the placeholder names.
   *  For a `kind: "program"` tab: the id of the program on this computer it holds. */
  appId?: string;
  /** For an app tab opened from a program set to a web address: the origin it opens on. Display
   *  only: while the top frame is elsewhere the chrome names where it is (ruling OR7). */
  homeOrigin?: string;
}

/** Leaf of the layout tree: a tab-group (one visible tab at a time). */
export interface PaneNode {
  type: "pane";
  id: string;
  tabs: WorkspaceTab[];
  activeTabId: string | null;
  /** This pane's own zoom (0.5–2); absent means 100%. Read it through
   *  normalizePaneZoom — it comes back from localStorage unvalidated. */
  zoom?: number;
}

/** Branch of the layout tree: an ordered, resizable row/column of children. */
export interface SplitNode {
  type: "split";
  id: string;
  direction: "row" | "column";
  children: LayoutNode[];
  sizes: number[]; // parallel to children, normalised to sum 100
}

export type LayoutNode = PaneNode | SplitNode;

let idCounter = 0;
/** Collision-resistant, SSR-safe id (no crypto dependency at import time). */
export function genId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${idCounter}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Depth-first lookup of a pane by id. */
export function findPane(node: LayoutNode, paneId: string): PaneNode | null {
  if (node.type === "pane") return node.id === paneId ? node : null;
  for (const child of node.children) {
    const hit = findPane(child, paneId);
    if (hit) return hit;
  }
  return null;
}

/** Depth-first lookup of a split by id. */
export function findSplit(node: LayoutNode, splitId: string): SplitNode | null {
  if (node.type === "pane") return null;
  if (node.id === splitId) return node;
  for (const child of node.children) {
    const hit = findSplit(child, splitId);
    if (hit) return hit;
  }
  return null;
}

/** All panes left-to-right (used for "focus if already open" + fallbacks). */
export function collectPanes(node: LayoutNode): PaneNode[] {
  return node.type === "pane" ? [node] : node.children.flatMap(collectPanes);
}

/** Immutably replace one pane via an updater, returning a new tree. */
export function updatePane(node: LayoutNode, paneId: string, fn: (pane: PaneNode) => PaneNode): LayoutNode {
  if (node.type === "pane") return node.id === paneId ? fn(node) : node;
  return { ...node, children: node.children.map((child) => updatePane(child, paneId, fn)) };
}

/** First pane (anywhere) already showing `pageId` — for "focus if already open". */
export function findOpenTab(root: LayoutNode, pageId: string): { paneId: string; tab: WorkspaceTab } | null {
  for (const pane of collectPanes(root)) {
    const tab = pane.tabs.find((entry) => entry.pageId === pageId);
    if (tab) return { paneId: pane.id, tab };
  }
  return null;
}

/** The active tab of a pane (falls back to the first pane / first tab). */
export function activeTabOf(root: LayoutNode, paneId: string): WorkspaceTab | null {
  const pane = findPane(root, paneId) ?? collectPanes(root)[0];
  if (!pane) return null;
  return pane.tabs.find((entry) => entry.tabId === pane.activeTabId) ?? pane.tabs[0] ?? null;
}

/** The ids of the `kind` tabs open in `prev` and gone from `next`, by whatever path they left. */
export function removedTabIds(prev: LayoutNode, next: LayoutNode, kind: TabKind): string[] {
  if (prev === next) return [];
  const idsIn = (root: LayoutNode) => collectPanes(root).flatMap((pane) => pane.tabs).filter((tab) => tab.kind === kind).map((tab) => tab.tabId);
  const kept = new Set(idsIn(next));
  return idsIn(prev).filter((tabId) => !kept.has(tabId));
}
