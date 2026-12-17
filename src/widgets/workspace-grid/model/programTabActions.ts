/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   programTabActions.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/17 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/17 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Opening a program from this computer inside a tab (groot ruling PH1–PH12), and handing it back
// when the tab leaves. Like the web tab's, the close hangs on the layout store, so the strip, a
// pane closed whole or an identity switch all ask main the same way (PH8). Where the desktop
// cannot hold a program (macOS, Windows, Wayland), a click starts it in its own window as before.
import { launchSystemApp } from "@/features/marketplace/model/systemApps";
import { programsBridge, programTabsAvailable, setProgramPhase, type ProgramsBridge } from "@/shared/lib/programs/programBridge";
import { findOpenTab, removedTabIds, type WorkspaceTab } from "./layoutTree";
import { useWorkspaceLayout } from "./workspaceLayout";

// One tab per program: opening one that is already open focuses its tab.
export const programTabId = (appId: string) => `program-${appId}`;
export const programPageId = (tabId: string) => `__program__:${tabId}`;

/** Each program tab that leaves the layout hands its program back; a program that exits, or that
 *  main gave back to the desktop, takes its tab with it. */
export function watchProgramTabs(bridge: ProgramsBridge): () => void {
  const stopLayout = useWorkspaceLayout.subscribe((state, prev) => {
    for (const tabId of removedTabIds(prev.root, state.root, "program")) {
      setProgramPhase(tabId, null);
      void bridge.close(tabId).catch(() => undefined);
    }
  });
  const stopState = bridge.onState(({ tabId, state }) => {
    if (state === "held") return setProgramPhase(tabId, { phase: "held" });
    if (state === "hidden") return setProgramPhase(tabId, { phase: "hidden" });
    useWorkspaceLayout.getState().closeTabsForPages(new Set([programPageId(tabId)]));
  });
  return () => { stopLayout(); stopState(); };
}

const watched = new WeakSet<ProgramsBridge>();
function ensureProgramTabWatch(bridge: ProgramsBridge): void {
  if (watched.has(bridge)) return;
  watched.add(bridge);
  watchProgramTabs(bridge);
}

/** Opens a program of this computer in a tab of the focused pane, or focuses its open tab; where
 *  the desktop cannot hold one, starts it in its own window. */
export async function openSystemProgram(app: { id: string; name: string }, bridge: ProgramsBridge | null = programsBridge()): Promise<void> {
  if (!bridge || !(await programTabsAvailable(bridge))) {
    await launchSystemApp(app.id);
    return;
  }
  ensureProgramTabWatch(bridge);
  const tabId = programTabId(app.id);
  const tab: WorkspaceTab = { tabId, pageId: programPageId(tabId), workspaceId: "", kind: "program", title: app.name, icon: "icon:box", appId: app.id };
  const layout = useWorkspaceLayout.getState();
  const isOpen = Boolean(findOpenTab(layout.root, tab.pageId));
  layout.openTab(tab, layout.activePaneId);
  if (isOpen) return;
  setProgramPhase(tabId, { phase: "starting" });
  const answer = await bridge.open(tabId, app.id).catch(() => ({ ok: false as const, reason: "launch_failed" }));
  // A tab closed while its program started has nothing left to tell.
  if (!findOpenTab(useWorkspaceLayout.getState().root, tab.pageId)) return;
  setProgramPhase(tabId, answer.ok ? { phase: "held" } : { phase: "failed", reason: answer.reason });
}
