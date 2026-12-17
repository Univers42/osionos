/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   PaneDropOverlay.tsx                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/08 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/08 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";
import { usePageStore } from "@/store/usePageStore";
import { useDragSession } from "@/store/dragSession";
import { carriedTab } from "../model/carriedTab";
import { collectPanes } from "../model/layoutTree";
import { useWorkspaceLayout } from "../model/workspaceLayout";
import type { DropZone } from "../model/paneDropZone";
import { TabGlyph, tabTitle } from "./TabGlyph";

// One box whose inset changes, so tab-drag.css can move it from zone to zone. An edge zone is the
// pane the drop will make, in the place it will take.
const ZONE_INSET: Record<DropZone, string> = {
  center: "4px",
  left: "4px 50% 4px 4px",
  right: "4px 4px 4px 50%",
  top: "4px 4px 50% 4px",
  bottom: "50% 4px 4px 4px",
};

/** The icon and title of what is carried, in the middle of the card. It reads the drag once per
 *  carried item: the pointer moving inside a zone renders nothing (tabDragLiquid.spec, LL-9). */
const CarriedLabel = React.memo(function CarriedLabel() {
  const kind = useDragSession((s) => s.dragKind);
  const tabId = useDragSession((s) => s.dragTabId);
  const pageId = useDragSession((s) => s.draggingId);
  const tab = carriedTab({ kind, tabId, pageId }, collectPanes(useWorkspaceLayout.getState().root), usePageStore.getState().pageById);
  if (!tab) return null;
  return (
    <span className="osio-drop-label">
      <TabGlyph tab={tab} size={16} />
      <span className="truncate">{tabTitle(tab)}</span>
    </span>
  );
});

/** Where a dragged tab or page will land inside a pane: a card in the place the drop takes. */
export const PaneDropOverlay: React.FC<{ zone: DropZone | null; zoneRef?: React.Ref<HTMLDivElement> }> = ({ zone, zoneRef }) => {
  if (!zone) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      <div ref={zoneRef} data-drop-zone={zone} style={{ inset: ZONE_INSET[zone] }} className="osio-drop-zone absolute grid place-items-center">
        <CarriedLabel />
      </div>
    </div>
  );
};
