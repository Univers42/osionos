// Every close of an editor tab runs here (WB3 data-loss rule): the tab's ×, its right-click closes,
// File › Close tab and a pane's close. Unsaved files are named in one box whose safe answer keeps
// every tab; the app holds no file text, so it cannot save for the owner, only not lose it.
import { askConfirm } from "@/features/app-actions/model/runAppAction";
import { collectPanes, type WorkspaceTab } from "./layoutTree";
import { isSaved, UNSAVED_MARK } from "./tabMenu";
import { useWorkspaceLayout } from "./workspaceLayout";

const paneTabs = (paneId: string): readonly WorkspaceTab[] =>
  collectPanes(useWorkspaceLayout.getState().root).find((pane) => pane.id === paneId)?.tabs ?? [];

/** True once the owner agreed to lose the unsaved files among `tabs`, or there were none. */
export function mayLose(tabs: readonly WorkspaceTab[]): Promise<boolean> {
  const names = tabs.filter((tab) => !isSaved(tab)).map((tab) => (tab.title ?? "").slice(UNSAVED_MARK.length));
  if (names.length === 0) return Promise.resolve(true);
  const one = names.length === 1;
  return askConfirm({
    title: one ? "Close a file with unsaved changes?" : `Close ${names.length} files with unsaved changes?`,
    message: `${names.join(", ")} ${one ? "has" : "have"} unsaved changes. Closing loses them.`,
    actionLabel: "Close without saving",
  });
}

/** Close `tabIds` in one pane, asking once first when any of them holds unsaved changes. */
export async function closeTabsAsking(paneId: string, tabIds: readonly string[]): Promise<void> {
  const wanted = new Set(tabIds);
  if (!(await mayLose(paneTabs(paneId).filter((tab) => wanted.has(tab.tabId))))) return;
  const present = new Set(paneTabs(paneId).map((tab) => tab.tabId));
  for (const tabId of tabIds) if (present.has(tabId)) useWorkspaceLayout.getState().closeTab(paneId, tabId);
}

/** Close a whole pane, asking once first when any of its tabs holds unsaved changes. */
export async function closePaneAsking(paneId: string): Promise<void> {
  if (await mayLose(paneTabs(paneId))) useWorkspaceLayout.getState().closePane(paneId);
}
