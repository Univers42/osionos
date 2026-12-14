// What each row of a tab's right-click menu does (WB3). A close takes the tab's own × path, which
// asks once before unsaved changes go (closeTabsAsking); a split or a file item first makes the clicked tab the
// active one, since a split copies the active tab and a file item acts on the file shown.
import { EDITOR_HOST, type FrameHostItem } from "@/features/machines/model/editorFrameProtocol";
import { fileTabFrames, revealFileInExplorer } from "@/features/machines/model/frameMailboxes";
import { closeTabsAsking } from "./closeTabsAsking";
import { collectPanes, type WorkspaceTab } from "./layoutTree";
import { tabsToClose, type CloseScope, type TabMenuItemId } from "./tabMenu";
import { useWorkspaceLayout } from "./workspaceLayout";

const CLOSES: Partial<Record<TabMenuItemId, CloseScope>> = { closeOthers: "others", closeRight: "right", closeSaved: "saved", closeAll: "all" };
const SPLITS: Partial<Record<TabMenuItemId, "row" | "column">> = { splitRight: "row", splitDown: "column" };
const HOST_ITEMS: Partial<Record<TabMenuItemId, FrameHostItem>> = { copyPath: "copyPath", copyRelPath: "copyRelPath", reveal: "reveal" };

export function runTabMenuItem(id: TabMenuItemId, paneId: string, tab: WorkspaceTab): Promise<void> | void {
  const layout = useWorkspaceLayout.getState();
  const scope = CLOSES[id];
  const split = SPLITS[id];
  if (id === "close") return closeTabsAsking(paneId, [tab.tabId]);
  if (scope) {
    const pane = collectPanes(layout.root).find((each) => each.id === paneId);
    return closeTabsAsking(paneId, pane ? tabsToClose(pane, tab.tabId, scope) : []);
  }
  layout.setActiveTab(paneId, tab.tabId);
  if (split) return useWorkspaceLayout.getState().splitActivePane(paneId, split);
  if (!tab.fileKey) return;
  if (id === "revealInExplorer") return revealFileInExplorer(tab.fileKey, tab.machine);
  const item = HOST_ITEMS[id];
  if (item) fileTabFrames.send(tab.fileKey, { type: EDITOR_HOST, key: tab.fileKey, item });
}
