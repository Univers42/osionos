/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   layoutPersist.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/08 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/08 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { noticingWriter } from '@/shared/lib/storage-full/noticingWrite';
import { calendarAppUrl, mailAppUrl, whiteboardAppUrl } from "@/shared/config/appUrls";
import { isWhiteboardDrawnInApp } from "@/features/whiteboard/model/inProcessFlag";
import { boardUrl } from "@/features/whiteboard/model/whiteboardClient";
import { pruneUnrestorableTabs } from "./layoutSanitize";
import { genId, type LayoutNode, type PaneNode, type WorkspaceTab } from "./layoutTree";

/** Synthetic page ids for the always-available Home / Trash / Console tabs. */
export const HOME_TAB_ID = "__home__";
export const TRASH_TAB_ID = "__trash__";
export const CONSOLE_TAB_ID = "__baas_console__";
export const ADMIN_TAB_ID = "__admin__";
export const MESSAGES_TAB_ID = "__messages__";
export const COLLAB_TAB_ID = "__collab__";
export const COMMUNITY_TAB_ID = "__community__";
export const MAIL_TAB_ID = "__mail__";
export const CALENDAR_TAB_ID = "__calendar__";
export const CHAT_TAB_ID = "__chat__";
export const WHITEBOARD_TAB_ID = "__whiteboard__";
export const SETTINGS_TAB_ID = "__settings__";
export const PAGE_LIBRARY_TAB_ID = "__page_library__";

const STORAGE_KEY = "osionos.workspace.layout.v2";
const LEGACY_PREFIX = "osionos.workspace.layout.v1";

/** The identity a layout tree BELONGS to: user + workspace. Open tabs are private
 *  to that pair — switching either loads that pair's own slot (fresh when none),
 *  so tabs can never bleed across accounts or workspaces on a shared browser. */
export function layoutScope(userId: string, workspaceId: string): string {
  return userId ? `${userId}:${workspaceId || "none"}` : "";
}

function layoutKeyForScope(scope: string): string {
  return `${STORAGE_KEY}.${scope}`;
}

/** One-time privacy cleanup: v1 slots were per-user at best and a save race could
 *  cross-contaminate them (one account's tabs written under another's key), so
 *  they are untrustworthy — wipe every v1 key rather than migrate. */
function wipeLegacyLayouts(): void {
  try {
    for (const key of Object.keys(globalThis.localStorage)) {
      if (key.startsWith(LEGACY_PREFIX)) globalThis.localStorage.removeItem(key);
    }
  } catch {
    /* ignore storage/privacy-mode errors */
  }
}

/** The whiteboard URL is resolved in `appUrls` with every other embedded app. */
export { whiteboardAppUrl };

/** Mail / Calendar open as in-app iframe tabs (stable id → focus, not duplicate). */
export function mailTab(): WorkspaceTab {
  return { tabId: genId("tab"), pageId: MAIL_TAB_ID, workspaceId: "", kind: "embed", title: "Mail", icon: "icon:mail", url: mailAppUrl() };
}

export function calendarTab(): WorkspaceTab {
  return { tabId: genId("tab"), pageId: CALENDAR_TAB_ID, workspaceId: "", kind: "embed", title: "Calendar", icon: "icon:calendar", url: calendarAppUrl() };
}

export function homeTab(): WorkspaceTab {
  return { tabId: genId("tab"), pageId: HOME_TAB_ID, workspaceId: "", kind: "home", title: "Home", icon: "icon:home" };
}

export function trashTab(): WorkspaceTab {
  return { tabId: genId("tab"), pageId: TRASH_TAB_ID, workspaceId: "", kind: "trash", title: "Trash", icon: "icon:trash" };
}

/** The BaaS console tab — manage the tenant's own mini-baas project. */
export function consoleTab(): WorkspaceTab {
  return { tabId: genId("tab"), pageId: CONSOLE_TAB_ID, workspaceId: "", kind: "console", title: "BaaS Console", icon: "icon:database" };
}

/** The Whiteboard tab, opening the board gallery: hydrawn framed (`embed`), or the app's own
 *  gallery where it draws boards itself (`whiteboard`, ASAP Local). Stable id, so re-opening
 *  focuses the tab instead of duplicating it. */
export function whiteboardTab(drawnInApp = isWhiteboardDrawnInApp()): WorkspaceTab {
  const tab = { tabId: genId("tab"), pageId: WHITEBOARD_TAB_ID, workspaceId: "", title: "Whiteboard", icon: "icon:pen-tool" };
  return drawnInApp ? { ...tab, kind: "whiteboard" } : { ...tab, kind: "embed", url: whiteboardAppUrl() };
}

/** One board, opened full-size from an inline whiteboard block or the gallery. Keyed by slug, so
 *  opening the same board again focuses its tab. The slug never changes when the board is
 *  renamed, so a stored tab does not go stale. `workspaceId` names the workspace that keeps the
 *  board where each keeps its own (ASAP Local); the framed service keeps them per account. */
export function whiteboardBoardTab(slug: string, title: string, workspaceId = "", drawnInApp = isWhiteboardDrawnInApp()): WorkspaceTab {
  const tab = { tabId: genId("tab"), pageId: `${WHITEBOARD_TAB_ID}:${slug}`, title: title || "Whiteboard", icon: "icon:pen-tool" };
  return drawnInApp ? { ...tab, workspaceId, kind: "whiteboard" } : { ...tab, workspaceId: "", kind: "embed", url: boardUrl(slug, title || undefined) };
}

/** A live external-database table tab (`baas:<dbId>:<table>` id). pageId == the
 *  database id so re-opening the same table focuses the tab instead of duplicating. */
export function liveDatabaseTab(databaseId: string, title: string): WorkspaceTab {
  return { tabId: genId("tab"), pageId: databaseId, workspaceId: "", kind: "database", title, icon: "icon:database", databaseId };
}

/** The admin space tab — author shell templates + manage members/grants/admins. */
export function adminTab(): WorkspaceTab {
  return { tabId: genId("tab"), pageId: ADMIN_TAB_ID, workspaceId: "", kind: "admin", title: "Admin", icon: "icon:shield" };
}

/** A member profile tab — the "/people/:userId" route of tab-based navigation. */
export function profileTab(userId: string, name?: string): WorkspaceTab {
  return { tabId: genId("tab"), pageId: userId, workspaceId: "", kind: "profile", title: name ?? "Profile", icon: "icon:user" };
}

/** The unified messaging inbox tab (DMs + groups in one two-pane surface). */
export function messagesTab(): WorkspaceTab {
  return { tabId: genId("tab"), pageId: MESSAGES_TAB_ID, workspaceId: "", kind: "messages", title: "Messages", icon: "icon:message-square" };
}

/** The "Discover" tab — browse joinable projects / collaborations. */
export function collabTab(): WorkspaceTab {
  return { tabId: genId("tab"), pageId: COLLAB_TAB_ID, workspaceId: "", kind: "collab", title: "Discover", icon: "icon:compass" };
}

/** The AI Chat Shell tab — multi-model assistant (one surface; conversations live inside). */
export function chatTab(): WorkspaceTab {
  return { tabId: genId("tab"), pageId: CHAT_TAB_ID, workspaceId: "", kind: "chat", title: "Assistant", icon: "icon:bot" };
}

/** The Communities tab — browse communities and their channels. */
export function communityTab(): WorkspaceTab {
  return { tabId: genId("tab"), pageId: COMMUNITY_TAB_ID, workspaceId: "", kind: "community", title: "Communities", icon: "icon:users" };
}

/** The settings tab — the retired modal rendered as a pane. Stable pageId, so a
 *  second call to openTab focuses the existing tab instead of duplicating it. */
export function settingsTab(): WorkspaceTab {
  return { tabId: genId("tab"), pageId: SETTINGS_TAB_ID, workspaceId: "", kind: "settings", title: "Settings", icon: "icon:settings" };
}

/** The Library tab — every workspace page as a tree. Stable pageId, so a second
 *  open focuses the existing tab. */
export function libraryTab(): WorkspaceTab {
  return { tabId: genId("tab"), pageId: PAGE_LIBRARY_TAB_ID, workspaceId: "", kind: "page-library", title: "Library", icon: "icon:library" };
}

/** What a theme JSON tab edits. Its pageId encodes it, so a restored layout reopens the same document. */
export type ThemeJsonTarget = { kind: "theme"; slug: string } | { kind: "new-theme" } | { kind: "import-theme" };

export const THEME_JSON_PREFIX = "__theme_json__:";
// A theme slug as scripts/bridge-theme-rules.mjs:themeSlug makes it: 1–24 characters, no dash at either end.
const THEME_SLUG = /^[a-z0-9](?:[a-z0-9-]{0,22}[a-z0-9])?$/;

function themeJsonFile(target: ThemeJsonTarget): { id: string; title: string } {
  if (target.kind === "theme") return { id: `theme:${target.slug}`, title: `${target.slug}.json` };
  if (target.kind === "new-theme") return { id: "new", title: "new-theme.json" };
  return { id: "import-theme", title: "import.json" };
}

/** The tab of one theme document; one per target, so a second open focuses it. */
export function themeJsonTab(target: ThemeJsonTarget): WorkspaceTab {
  const { id, title } = themeJsonFile(target);
  return { tabId: genId("tab"), pageId: `${THEME_JSON_PREFIX}${id}`, workspaceId: "", kind: "theme-json", title, icon: "icon:code" };
}

export function parseThemeJsonPageId(pageId: string): ThemeJsonTarget | null {
  if (!pageId.startsWith(THEME_JSON_PREFIX)) return null;
  const id = pageId.slice(THEME_JSON_PREFIX.length);
  if (id === "new") return { kind: "new-theme" };
  if (id === "import-theme") return { kind: "import-theme" };
  const slug = id.startsWith("theme:") ? id.slice("theme:".length) : "";
  return THEME_SLUG.test(slug) ? { kind: "theme", slug } : null;
}

/** One pane with no tab: what is left after the user closes everything. The
 *  pane shows the empty-workspace start screen; nothing is opened for them. */
export function emptyLayout(): { root: PaneNode; activePaneId: string } {
  const pane: PaneNode = { type: "pane", id: genId("pane"), tabs: [], activeTabId: null };
  return { root: pane, activePaneId: pane.id };
}

/** A single pane with just the Home tab — what a workspace opens on the first time. */
export function freshLayout(): { root: PaneNode; activePaneId: string } {
  const tab = homeTab();
  const pane: PaneNode = { type: "pane", id: genId("pane"), tabs: [tab], activeTabId: tab.tabId };
  return { root: pane, activePaneId: pane.id };
}

/** A tab whose kind was retired. The native Draw canvas is gone; its persisted tab
 *  becomes the Whiteboard tab (same `tabId`, so the active-tab pointer still resolves).
 *  Pure and idempotent: a migrated tree is returned unchanged (same reference). */
function migrateLegacyTab(tab: WorkspaceTab, boardsInApp: boolean): WorkspaceTab {
  if ((tab.kind as string) === "draw") return { ...whiteboardTab(boardsInApp), tabId: tab.tabId };
  // A Whiteboard tab saved as a frame onto a service reopens as the app's own, where the app
  // draws boards itself: the frame's address answers nothing there.
  const framedBoard = tab.kind === "embed" && (tab.pageId === WHITEBOARD_TAB_ID || tab.pageId.startsWith(`${WHITEBOARD_TAB_ID}:`));
  if (!framedBoard || !boardsInApp) return tab;
  const own: WorkspaceTab = { ...tab, kind: "whiteboard" };
  delete own.url;
  return own;
}

// The AI Hub tab became Settings sections. Its saved tab reopens as THE Settings tab
// (same tabId); when the tree already has one, the Hub tab is dropped, because a tree
// with two Settings tabs is one openTab can never produce. It lands on Profile: the
// section lives in features/settings, which a layout model does not import.
const RETIRED_AI_HUB_KIND = "ai-hub";

const hasSettingsTab = (node: LayoutNode): boolean =>
  node.type === "split" ? node.children.some(hasSettingsTab) : node.tabs.some((tab) => tab.kind === "settings");

/** What a migration pass carries down the tree: whether a Settings tab was seen, and whether
 *  this app draws whiteboards itself. */
interface Migration {
  present: boolean;
  boardsInApp: boolean;
}

function migratePane(pane: PaneNode, settings: Migration): PaneNode {
  const tabs = pane.tabs.flatMap((tab): WorkspaceTab[] => {
    if ((tab.kind as string) !== RETIRED_AI_HUB_KIND) return [migrateLegacyTab(tab, settings.boardsInApp)];
    if (settings.present) return [];
    settings.present = true;
    return [{ ...settingsTab(), tabId: tab.tabId }];
  });
  if (tabs.length === pane.tabs.length && tabs.every((tab, index) => tab === pane.tabs[index])) return pane;
  // A dropped Hub tab may have been the active one: point at the Settings tab it folded into.
  const activeTabId = tabs.some((tab) => tab.tabId === pane.activeTabId)
    ? pane.activeTabId
    : (tabs.find((tab) => tab.kind === "settings") ?? tabs[0])?.tabId ?? null;
  return { ...pane, tabs, activeTabId };
}

function migrateNode(node: LayoutNode, settings: Migration): LayoutNode {
  if (node.type === "pane") return migratePane(node, settings);
  const children = node.children.map((child) => migrateNode(child, settings));
  return children.every((child, index) => child === node.children[index]) ? node : { ...node, children };
}

export function migrateLegacyTabs(root: LayoutNode, boardsInApp = isWhiteboardDrawnInApp()): LayoutNode {
  return migrateNode(root, { present: hasSettingsTab(root), boardsInApp });
}

export function loadLayout(scope: string): { root: LayoutNode; activePaneId: string } {
  // No window (SSR/tests) OR no known identity yet → a clean layout. Returning
  // fresh when the scope is unknown is what stops a DIFFERENT identity's persisted
  // tabs from ever showing before usePageSync restores the correct slot.
  if (globalThis.window === undefined) return freshLayout();
  wipeLegacyLayouts();
  if (!scope) return freshLayout();
  try {
    const raw = globalThis.localStorage.getItem(layoutKeyForScope(scope));
    if (!raw) return freshLayout();
    const parsed = JSON.parse(raw) as { root?: LayoutNode; activePaneId?: string };
    if (!parsed?.root || !parsed.activePaneId) return freshLayout();
    return { root: pruneUnrestorableTabs(migrateLegacyTabs(parsed.root)), activePaneId: parsed.activePaneId };
  } catch {
    return freshLayout();
  }
}

const writeWorkspaceLayout = noticingWriter('Workspace layout');

/** Persist a tree under the scope that OWNS it. A missing scope means the tree
 *  belongs to nobody signed-in — never persisted — so a mid-switch commit can't
 *  write one identity's tabs into another identity's slot (the v1 bleed bug). */
export function saveLayout(state: { root: LayoutNode; activePaneId: string }, scope: string): void {
  if (!scope) return;
  writeWorkspaceLayout(layoutKeyForScope(scope), JSON.stringify({ root: state.root, activePaneId: state.activePaneId }));
}
