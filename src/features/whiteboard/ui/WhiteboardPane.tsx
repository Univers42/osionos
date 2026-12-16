import React from "react";

import { WHITEBOARD_TAB_ID } from "@/widgets/workspace-grid/model/layoutPersist";
import type { WorkspaceTab } from "@/widgets/workspace-grid/model/layoutTree";

import { isBoardSlug, UNTITLED_BOARD } from "../model/boardRefs";
import { BoardGallery } from "./BoardGallery";
import { InProcessBoard } from "./InProcessBoard";

/** A `whiteboard` tab: the gallery, or one board drawn full-size by the app itself. */
export const WhiteboardPane: React.FC<{ tab: WorkspaceTab }> = ({ tab }) => {
  if (tab.pageId === WHITEBOARD_TAB_ID) return <BoardGallery />;
  const slug = tab.pageId.slice(WHITEBOARD_TAB_ID.length + 1);
  if (!isBoardSlug(slug)) {
    return <div role="status" className="flex h-full items-center justify-center p-6 text-sm text-[var(--osio-fg-muted)]">This whiteboard link is not valid, so the board was not loaded.</div>;
  }
  return (
    <div className="flex h-full min-h-0 flex-col">
      <InProcessBoard slug={slug} title={tab.title ?? UNTITLED_BOARD} workspaceId={tab.workspaceId === "" ? undefined : tab.workspaceId} />
    </div>
  );
};
