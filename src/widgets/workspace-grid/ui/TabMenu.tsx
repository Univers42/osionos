// A tab's right-click menu (WB3), drawn over the whole window so no pane paints across it.
import React from "react";
import { createPortal } from "react-dom";

import { agentOs } from "@/shared/lib/hostOs";
import { ContextMenu } from "@/shared/ui/molecules/ContextMenu";
import type { PaneNode, WorkspaceTab } from "../model/layoutTree";
import { previewFileOf } from "../model/previewSource";
import { runTabMenuItem } from "../model/runTabMenu";
import { tabMenuItems, type TabMenuItemId } from "../model/tabMenu";

export type TabMenuAt = { x: number; y: number; tab: WorkspaceTab };

export const TabMenu: React.FC<{ pane: PaneNode; at: TabMenuAt; onClose(): void }> = ({ pane, at, onClose }) =>
  createPortal(
    <ContextMenu<TabMenuItemId>
      at={at}
      label="Tab actions"
      items={tabMenuItems({ tab: at.tab, pane, os: agentOs(), sourced: previewFileOf(at.tab.tabId) !== undefined })}
      onRun={(id) => void runTabMenuItem(id, pane.id, at.tab)}
      onClose={onClose}
    />,
    document.body,
  );
