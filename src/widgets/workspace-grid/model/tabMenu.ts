// What an editor tab's right-click menu offers (ruling workbench WB3), as one table in VS Code's order:
// the close set, an HTML file's previews or a preview's source (HL12), a file's paths and reveals, then the splits. A file item is run by the files frame
// that knows the key (F1), and by main from root + rel (LF25); the app holds neither. Pin is not
// offered: a tab here has no pinned state.
import { revealLabel, type HostOs } from "@/shared/lib/hostOs";
import { isHtmlName, isPreviewAddress } from "@/shared/lib/webTab";
import type { WorkspaceTab } from "./layoutTree";

/** The title prefix of a file tab with unsaved changes. */
export const UNSAVED_MARK = "● ";

export type CloseScope = "others" | "right" | "saved" | "all";
export type TabMenuItemId =
  | "close" | "closeOthers" | "closeRight" | "closeSaved" | "closeAll"
  | "openPreview" | "openLivePreview" | "showSource"
  | "copyPath" | "copyRelPath" | "revealInExplorer" | "reveal" | "splitRight" | "splitDown";
export type TabMenuItem = { id: TabMenuItemId; label: string; group: number; disabled: boolean };
type PaneTabs = { tabs: readonly WorkspaceTab[] };
/** `sourced`: the app holds the file a preview tab shows, so main's file can be found again. */
type MenuAt = { tab: WorkspaceTab; pane: PaneTabs; os: HostOs; sourced?: boolean };

/** False for a file tab whose title carries the unsaved mark. */
export const isSaved = (tab: WorkspaceTab) => !(tab.kind === "machine-file" && tab.title?.startsWith(UNSAVED_MARK));

/** The ids of the tabs a close removes, in strip order; none when the clicked tab left the pane. */
export function tabsToClose(pane: PaneTabs, tabId: string, scope: CloseScope): string[] {
  const at = pane.tabs.findIndex((tab) => tab.tabId === tabId);
  if (at < 0) return [];
  const keep: Record<CloseScope, (tab: WorkspaceTab, index: number) => boolean> = {
    others: (tab) => tab.tabId === tabId,
    right: (_tab, index) => index <= at,
    saved: (tab) => !isSaved(tab),
    all: () => false,
  };
  return pane.tabs.filter((tab, index) => !keep[scope](tab, index)).map((tab) => tab.tabId);
}

type Row = { id: TabMenuItemId; group: number; label: (at: MenuAt) => string; shows?: (at: MenuAt) => boolean; closes?: CloseScope };
const isFile = (at: MenuAt) => at.tab.kind === "machine-file" && Boolean(at.tab.fileKey);
const isLocalFile = (at: MenuAt) => isFile(at) && at.tab.machine === undefined;
const isHtmlFile = (at: MenuAt) => isFile(at) && isHtmlName(at.tab.title ?? "");
const isSourcedPreview = (at: MenuAt) => at.tab.kind === "browser" && at.sourced === true && isPreviewAddress(at.tab.url ?? "");

const ROWS: Row[] = [
  { id: "close", group: 0, label: () => "Close" },
  { id: "closeOthers", group: 0, label: () => "Close Others", closes: "others" },
  { id: "closeRight", group: 0, label: () => "Close to the Right", closes: "right" },
  { id: "closeSaved", group: 0, label: () => "Close Saved", closes: "saved" },
  { id: "closeAll", group: 0, label: () => "Close All", closes: "all" },
  { id: "openPreview", group: 1, label: () => "Open Preview to the Side", shows: isHtmlFile },
  { id: "openLivePreview", group: 1, label: () => "Open Live Preview", shows: isHtmlFile },
  { id: "showSource", group: 1, label: () => "Show Source", shows: isSourcedPreview },
  { id: "copyPath", group: 2, label: () => "Copy Path", shows: isLocalFile },
  { id: "copyRelPath", group: 2, label: () => "Copy Relative Path", shows: isFile },
  { id: "revealInExplorer", group: 3, label: () => "Reveal in Explorer View", shows: isFile },
  { id: "reveal", group: 3, label: (at) => revealLabel(at.os), shows: isLocalFile },
  { id: "splitRight", group: 4, label: () => "Split Right" },
  { id: "splitDown", group: 4, label: () => "Split Down" },
];

export function tabMenuItems(at: MenuAt): TabMenuItem[] {
  return ROWS.filter((row) => row.shows?.(at) ?? true).map((row) => ({
    id: row.id,
    label: row.label(at),
    group: row.group,
    disabled: row.closes !== undefined && tabsToClose(at.pane, at.tab.tabId, row.closes).length === 0,
  }));
}
