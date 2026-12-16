/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   usePaneDnd.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/08 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/08 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useEffect, useRef, useState } from "react";
import { usePageStore } from "@/store/usePageStore";
import { useDragSession } from "@/store/dragSession";
import { useWorkspaceLayout } from "../model/workspaceLayout";
import { pageEntryToTab } from "../model/pageToTab";
import type { WorkspaceTab } from "../model/layoutTree";
import { computeDropZone, zoneToSplit, TAB_DND_MIME, type DropZone } from "../model/paneDropZone";

interface DroppedItem {
  tab: WorkspaceTab;
  move?: { fromPaneId: string; tabId: string };
}

/** Read the drag payload: a moved pane-tab, else a sidebar page (skip folders). */
function readDrop(event: React.DragEvent<HTMLElement>): DroppedItem | null {
  const tabRaw = event.dataTransfer.getData(TAB_DND_MIME);
  if (tabRaw) {
    try {
      const parsed = JSON.parse(tabRaw) as { paneId: string; tabId: string; tab: WorkspaceTab };
      return { tab: parsed.tab, move: { fromPaneId: parsed.paneId, tabId: parsed.tabId } };
    } catch { return null; }
  }
  const pageId = event.dataTransfer.getData("text/plain");
  if (!pageId) return null;
  const page = usePageStore.getState().pageById(pageId);
  if (!page) return null;
  return { tab: pageEntryToTab(page) };
}

/** Drop behavior for a pane body: center → tab, edge → split. `zoneRef` is the box that previews
 *  the drop (PaneDropOverlay): the light under the pointer is written straight onto it, once a
 *  frame, so a pointer moving inside one zone renders nothing. */
export function usePaneDnd(paneId: string) {
  const [zone, setZone] = useState<DropZone | null>(null);
  const shownZone = useRef<DropZone | null>(null);
  const showZone = (next: DropZone | null) => {
    shownZone.current = next;
    setZone(next);
  };
  const zoneRef = useRef<HTMLDivElement>(null);
  const glow = useRef({ frame: 0, x: 0, y: 0 });
  const dragActive = useDragSession((s) => s.dragKind !== null);
  const { openTab, moveTab, splitWith, splitMoveTab } = useWorkspaceLayout.getState();
  useEffect(() => {
    const pending = glow.current;
    return () => cancelAnimationFrame(pending.frame);
  }, []);

  function moveGlow(clientX: number, clientY: number) {
    const pending = glow.current;
    pending.x = clientX;
    pending.y = clientY;
    if (pending.frame) return;
    pending.frame = requestAnimationFrame(() => {
      pending.frame = 0;
      const box = zoneRef.current;
      if (!box) return;
      const rect = box.getBoundingClientRect();
      box.style.setProperty("--osio-drop-x", `${pending.x - rect.left}px`);
      box.style.setProperty("--osio-drop-y", `${pending.y - rect.top}px`);
    });
  }

  function onDragOver(event: React.DragEvent<HTMLElement>) {
    if (!dragActive) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    const next = computeDropZone(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect());
    // Compared here, not in a setZone updater: an update that returns the same zone still renders
    // the pane once after each real change (React bails out only when the fiber is idle).
    if (next !== shownZone.current) showZone(next);
    moveGlow(event.clientX, event.clientY);
  }
  function onDrop(event: React.DragEvent<HTMLElement>) {
    if (!dragActive) return;
    event.preventDefault();
    const resolvedZone = computeDropZone(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect());
    showZone(null);
    const dropped = readDrop(event);
    if (!dropped) return;
    const split = zoneToSplit(resolvedZone);
    if (!split) {
      if (dropped.move) moveTab(dropped.move.fromPaneId, dropped.move.tabId, paneId);
      else openTab(dropped.tab, paneId);
      return;
    }
    if (dropped.move) splitMoveTab(dropped.move.fromPaneId, dropped.move.tabId, paneId, split.direction, split.side);
    else splitWith(paneId, split.direction, dropped.tab, split.side);
  }
  return {
    dragActive,
    dropZone: dragActive ? zone : null,
    zoneRef,
    dropHandlers: { onDragOver, onDragLeave: () => showZone(null), onDrop },
  };
}
