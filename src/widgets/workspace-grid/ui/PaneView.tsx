/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   PaneView.tsx                                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/08 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/08 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";
import { DESKTOP_FILES_ORIGIN } from "@/features/machines/model/desktopFilesFrame";
import { IS_LOCAL_FILES_EDITION } from "@/shared/api/client";
import { treeDropEnabled } from "@/features/machines/model/treeDrop";
import { useTreeOverlay } from "@/features/machines/model/useDesktopFilesFrame";
import { isPaneZoomEnabled } from "@/shared/config/featureFlags";
import { PaneContent } from "@/widgets/page-renderer/ui/PaneContent";
import { useWorkspaceLayout } from "../model/workspaceLayout";
import type { PaneNode, WorkspaceTab } from "../model/layoutTree";
import { useReplayPageTransition } from "@/features/theme/model/replayPageTransition";
import { normalizePaneZoom } from "../model/paneZoom";
import { keepRecentTabs } from "../model/keptTabs";
import { forgetFreshPane, freshPaneKind } from "../model/freshPanes";
import { TabStrip } from "./TabStrip";
import { EmptyWorkspace } from "./EmptyWorkspace";
import { PaneDropOverlay } from "./PaneDropOverlay";
import { usePaneDnd } from "./usePaneDnd";
import { PaneTabActions } from "@/widgets/workbench/ui/PaneTabActions";
import { TabShownContext } from "@/shared/ui/tab-shown/tabShown";

/**
 * A shared, SERIAL idle queue: it mounts one deferred pane per idle tick instead
 * of letting all inactive panes wake at once. Batched idle callbacks coalesce
 * into a few long tasks (~200ms blocking for 8 panes); serializing turns them
 * into many sub-50ms tasks that each contribute ~0 to blocking time.
 */
const deferredMountQueue: Array<() => void> = [];
let deferredMountPumping = false;
function scheduleDeferredMount(run: () => void): () => void {
  let cancelled = false;
  deferredMountQueue.push(() => { if (!cancelled) run(); });
  if (!deferredMountPumping) {
    deferredMountPumping = true;
    const request = globalThis.requestIdleCallback ?? ((cb: () => void) => globalThis.setTimeout(cb, 1));
    const pump = () => {
      deferredMountQueue.shift()?.();
      if (deferredMountQueue.length > 0) request(pump);
      else deferredMountPumping = false;
    };
    request(pump);
  }
  return () => { cancelled = true; };
}

/**
 * Mount the pane's heavy content immediately for the active pane; defer inactive
 * panes through the serial idle queue so opening 8 panes costs ~1 pane up front
 * and the rest fill in one-per-frame — VSCode-style background-group laziness.
 */
function useDeferredMount(immediate: boolean): boolean {
  const [ready, setReady] = React.useState(immediate);
  React.useEffect(() => {
    if (ready || immediate) return;
    return scheduleDeferredMount(() => setReady(true));
  }, [ready, immediate]);
  return ready || immediate;
}

/**
 * Tabs a pane keeps mounted. Switching tabs used to unmount the old page and
 * mount the new one: 60–150 ms long tasks per switch on live (2026-10-26).
 * A kept tab stays mounted under `content-visibility: hidden`, which keeps its
 * layout and skips its paint, so switching back is a style flip. <Activity>
 * was measured worse (~200 ms): it hides with display:none, so a reveal
 * re-lays the page out and re-runs every effect, the database reload included.
 * Caveat: a kept tab holds its DOM and its store subscriptions, so a store
 * change still re-renders a hidden tab that selected it; a page open in two
 * tabs of one pane puts its block ids in the document twice (as two panes do).
 */
const KEPT_TABS_PER_PANE = 4;
const HIDDEN_TAB_STYLE: React.CSSProperties = { contentVisibility: "hidden", pointerEvents: "none" };

/** One kept tab. `data-tab-visible` is present only while the tab is the shown one, so the page
 *  transition (motion.css) starts when the tab is switched to; opening another page in the same
 *  tab replays it. */
const TabSlot: React.FC<{ tab: WorkspaceTab; hidden: boolean; children: React.ReactNode }> = ({ tab, hidden, children }) => {
  const ref = React.useRef<HTMLDivElement>(null);
  useReplayPageTransition(ref, tab.pageId);
  return (
    <div ref={ref} className="absolute inset-0" inert={hidden} data-tab-visible={hidden ? undefined : ""} style={hidden ? HIDDEN_TAB_STYLE : undefined}>
      <TabShownContext value={!hidden}>{children}</TabShownContext>
    </div>
  );
};

function useKeptTabs(activeId: string | null, openIds: readonly string[]): readonly string[] {
  const [kept, setKept] = React.useState<readonly string[]>([]);
  const next = keepRecentTabs(kept, activeId, openIds, KEPT_TABS_PER_PANE);
  // Adjusting state while rendering: React re-renders before committing.
  if (next !== kept) setKept(next);
  return next;
}

const PANE_CLASS_FRAMED = "relative flex flex-col min-w-0 min-h-0 flex-1 overflow-hidden rounded-[var(--osio-radius-pane)] border border-[var(--osio-pane-border)] bg-[var(--osio-bg-surface)] shadow-[var(--osio-pane-shadow)]";
const PANE_CLASS_WELCOME = "relative flex flex-col min-w-0 min-h-0 flex-1 overflow-hidden rounded-[var(--osio-radius-pane)]";

// colorScheme: the overlay page declares none, so it is light. An iframe whose colour scheme differs
// from its document's gets an opaque canvas, which would paint a white sheet over a dark theme's page.
// Popover layer: a block's resize strips (raised + 1) lie on the line between two blocks, where a
// file is aimed. Under them the release reached the strip and the file was lost (real pointer,
// 5 of 5 on a code block's edge). Transparent and click-through when no drag runs, so it hides nothing.
function TreeOverlay({ pageId, zoom }: { pageId: string; zoom: number }) {
  const ref = useTreeOverlay(pageId);
  return (
    <iframe ref={ref} title="Place a file in this page" aria-hidden="true" tabIndex={-1}
      src={DESKTOP_FILES_ORIGIN + "/drop.html"} className="absolute inset-0 z-[var(--osio-z-popover)] h-full w-full border-0 bg-transparent"
      style={{ pointerEvents: "none", zoom: 1 / zoom, colorScheme: "light" }} />
  );
}

/** A single tab-group leaf: tab bar + the active tab's content + drop zones. */
const PaneViewImpl: React.FC<{ pane: PaneNode }> = ({ pane }) => {
  const isActive = useWorkspaceLayout((s) => s.activePaneId === pane.id);
  const { dragActive, dropZone, zoneRef, dropHandlers } = usePaneDnd(pane.id);
  const activeTab = pane.tabs.find((t) => t.tabId === pane.activeTabId) ?? pane.tabs[0] ?? null;
  const mounted = useDeferredMount(isActive);
  const keptTabIds = useKeptTabs(activeTab?.tabId ?? null, pane.tabs.map((t) => t.tabId));
  const zoom = isPaneZoomEnabled() ? normalizePaneZoom(pane.zoom) : 1;
  // A lone pane has nothing to be told apart from.
  const isOneOfMany = useWorkspaceLayout((s) => s.root.type === "split");
  const welcome = pane.tabs.length === 0 && !isOneOfMany;
  // Read once at mount: only a pane a split or a drop just made enters, each its own way.
  const [entering] = React.useState(() => freshPaneKind(pane.id));
  React.useEffect(() => forgetFreshPane(pane.id), [pane.id]);

  return (
    <div
      data-osio-pane={pane.id}
      data-osio-pane-welcome={welcome ? "" : undefined}
      data-osio-pane-active={isActive && isOneOfMany ? "" : undefined}
      data-pane-enter={entering}
      // `contain: layout paint` isolates each pane's rendering so an edit/scroll in
      // one pane can't trigger layout/paint of the other panes (key with 8 open).
      style={{ contain: "layout paint" }}
      className={welcome ? PANE_CLASS_WELCOME : PANE_CLASS_FRAMED}
    >
      {welcome ? null : (
        <TabStrip pane={pane} zoom={zoom} actions={activeTab?.kind === "page" ? <PaneTabActions tab={activeTab} /> : null} />
      )}
      <div
        className="relative flex-1 min-h-0 overflow-hidden"
        // Every pane is editable now, so focusing into a pane's BODY (not just its
        // tab) promotes it to the active pane — keeps the legacy single active-page
        // mirror (header/graph/recents/session-restore) pointed at the pane you're
        // typing in. Use onFocusCapture (fires AFTER the browser has focused the
        // contenteditable and placed the caret) — NOT a mousedown-capture handler,
        // which would run setActivePane/mirrorActiveTab synchronously BEFORE focus
        // lands and (online) kick off a content fetch mid-click, forcing a
        // "select-first" round and risking a caret reset on the first keystroke.
        // No-op when already active; getState() avoids a subscription.
        onFocusCapture={isActive ? undefined : () => useWorkspaceLayout.getState().setActivePane(pane.id)}
        // CSS zoom, not a transform: the content reflows inside the pane the way
        // a page reflows under browser zoom, and the pane keeps its own size. The
        // variable is what fixed-scale surfaces divide by (global.css, "Pane zoom").
        style={zoom === 1 ? undefined : ({ zoom, "--osio-pane-zoom": zoom } as React.CSSProperties)}
      >
        {activeTab ? (
          mounted ? (
            // Tab-strip order, never recency order: a reordered keyed child is a
            // DOM move, and a moved subtree is laid out from scratch (~100 ms).
            pane.tabs.filter((tab) => keptTabIds.includes(tab.tabId)).map((tab) => {
              const hidden = tab !== activeTab;
              return (
                <TabSlot key={tab.tabId} tab={tab} hidden={hidden}>
                  <PaneContent tab={tab} paneId={pane.id} chrome="none" />
                </TabSlot>
              );
            })
          ) : (
            // Deferred (inactive pane): cheap placeholder until the idle mount.
            <div className="h-full bg-[var(--osio-bg-page)]" aria-busy="true" />
          )
        ) : (
          <EmptyWorkspace />
        )}
        {/* During an external tab/page drag, a transparent capture layer sits ABOVE
            the editor so every region (incl. the bottom) drops onto the pane — the
            editor's own block drag-drop can't steal it. Absent when not dragging. */}
        {dragActive ? <div className="absolute inset-0 z-10" {...dropHandlers} /> : null}
        <PaneDropOverlay zone={dropZone} zoneRef={zoneRef} />
        {activeTab?.kind === "page" && IS_LOCAL_FILES_EDITION && treeDropEnabled(navigator.userAgent)
          ? <TreeOverlay key={activeTab.tabId} pageId={activeTab.pageId} zoom={zoom} /> : null}
      </div>
    </div>
  );
};

// Memoized on the pane node (immutable per layout mutation): a focus/drag/edit in
// ONE pane changes only that pane's node, so the other panes' editors don't re-render.
export const PaneView = React.memo(PaneViewImpl, (a, b) => a.pane === b.pane);
