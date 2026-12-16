import { WHITEBOARD_TAB_ID } from "@/widgets/workspace-grid/model/layoutPersist";
import { collectPanes, type LayoutNode } from "@/widgets/workspace-grid/model/layoutTree";

/** How much of the gallery a person sees: 0 behind another tab, 1 shown, 2 shown in the pane
 *  they are working in. A kept tab stays mounted while hidden (`PaneView`), so the list is read
 *  again when this changes to a shown state: a board made or drawn in another tab is in it on
 *  the way back. Caveat: beside a board in a split view the list is as old as the last time the
 *  gallery's tab or pane was chosen; nothing refreshes it while a person draws next to it. */
export function galleryShown(root: LayoutNode, activePaneId: string): 0 | 1 | 2 {
  let shown: 0 | 1 | 2 = 0;
  for (const pane of collectPanes(root)) {
    const active = pane.tabs.find((tab) => tab.tabId === pane.activeTabId) ?? pane.tabs[0];
    if (active?.pageId !== WHITEBOARD_TAB_ID) continue;
    if (pane.id === activePaneId) return 2;
    shown = 1;
  }
  return shown;
}
