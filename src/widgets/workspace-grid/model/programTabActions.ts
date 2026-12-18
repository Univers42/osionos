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
// cannot hold a program (macOS, Windows, Wayland), a click starts it in its own window and says
// why. A program the owner set to open as a web address opens that address's app tab instead.
import { launchSystemApp, webOpensAs } from "@/features/marketplace/model/systemApps";
import { agentOs, type HostOs } from "@/shared/lib/hostOs";
import { canChooseProgramsInside, programAvailability, programOutside, programsBridge, setProgramPhase, showProgramNotice, useProgramPhases, type ProgramsBridge } from "@/shared/lib/programs/programBridge";
import { appTabsAvailable } from "@/shared/lib/webTab";
import { findOpenTab, removedTabIds, type WorkspaceTab } from "./layoutTree";
import { openAppTab } from "./webTabActions";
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
  const stopState = bridge.onState(({ tabId, state, fixedSize }) => {
    if (state === "held") return setProgramPhase(tabId, fixedSize === true ? { phase: "held", fixedSize: true } : { phase: "held" });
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

export type ProgramOutcome = { how: "web" } | { how: "tab" } | { how: "window"; reason: string };
type Host = { appTabs?: boolean; os?: HostOs };

// Caveat: the user agent cannot tell an X11 session from Wayland, and main answers "off" before
// it looks at the platform; a Linux owner who turns programs inside on under Wayland is told
// "Wayland" on the next click instead of now.
async function openOutside(app: { id: string; name: string }, bridge: ProgramsBridge | null, reason: string, os: HostOs): Promise<ProgramOutcome> {
  const started = await launchSystemApp(app.id);
  const why = reason === "off" && os !== "linux" ? "not_linux" : reason;
  const offer = why === "off" && canChooseProgramsInside(bridge);
  if (started) showProgramNotice({ reason: why, text: offer ? `${app.name} opened in its own window.` : programOutside(app.name, why), offer });
  return { how: "window", reason: why };
}

/** The one route a program click takes: its web address's app tab when the owner set one and the
 *  desktop has app tabs; else a tab of the focused pane holding the program (or its open tab);
 *  else its own window, with the reason said. */
export async function openSystemProgram(app: { id: string; name: string; opensAs?: unknown }, bridge: ProgramsBridge | null = programsBridge(), host: Host = {}): Promise<ProgramOutcome> {
  const web = webOpensAs(app.opensAs);
  if (web && (host.appTabs ?? appTabsAvailable())) {
    openAppTab({ appId: web.appId, title: app.name, url: web.origin, homeOrigin: web.origin });
    return { how: "web" };
  }
  const { available, reason } = bridge ? await programAvailability(bridge) : { available: false, reason: "old" };
  if (!bridge || !available) return openOutside(app, bridge, reason, host.os ?? agentOs());
  ensureProgramTabWatch(bridge);
  const tabId = programTabId(app.id);
  const tab: WorkspaceTab = { tabId, pageId: programPageId(tabId), workspaceId: "", kind: "program", title: app.name, icon: "icon:box", appId: app.id };
  const layout = useWorkspaceLayout.getState();
  layout.openTab(tab, layout.activePaneId);
  // A tab whose program failed or is gone asks main again; one on its way, held or hidden is only focused.
  const phase = useProgramPhases.getState()[tabId]?.phase;
  if (phase === "starting" || phase === "held" || phase === "hidden") return { how: "tab" };
  setProgramPhase(tabId, { phase: "starting", since: Date.now() });
  const answer = await bridge.open(tabId, app.id).catch(() => ({ ok: false as const, reason: "launch_failed" }));
  // A tab closed while its program started has nothing left to tell.
  if (!findOpenTab(useWorkspaceLayout.getState().root, tab.pageId)) return { how: "tab" };
  setProgramPhase(tabId, answer.ok ? { phase: "held" } : { phase: "failed", reason: answer.reason });
  return { how: "tab" };
}
