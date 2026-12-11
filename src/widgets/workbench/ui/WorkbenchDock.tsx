/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   WorkbenchDock.tsx                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/13 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/13 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";
import { Columns2, Plus, RotateCcw, ShieldCheck, Trash2, X } from "lucide-react";

import { Tooltip } from "@/shared/ui";
import { ForgetComputerIconButton } from "@/features/machines/ui/ForgetComputerButton";
import { useTerminalFrameStore } from "@/features/machines/model/terminalFrameStore";
import { useUserStore } from "@/features/auth";
import { useIdeDockStore } from "@/features/ide/model/ideDockStore";
import { hasLocalTerminal, localPtyApi } from "@/features/ide/model/localPty";
import { isSandboxReachable, useSandboxHealthStore } from "@/features/ide/model/sandboxHealthStore";
import { restartSandbox } from "@/features/ide/model/restartSandbox";
import { useIdeOutputBus } from "@/features/ide/model/ideOutputBus";
import { useIdeSyncConflicts, conflictCount } from "@/features/ide/model/ideSyncConflicts";
import { IdeOutputPanel } from "@/features/ide/ui/IdeOutputPanel";
import { IdePortsPanel } from "@/features/ide/ui/IdePortsPanel";
import { IdeProblemsPanel } from "@/features/ide/ui/IdeProblemsPanel";
import { SandboxUnavailable } from "@/features/ide/ui/SandboxUnavailable";
import { DOCK_TABS, type DockPosition, type DockTab } from "@/widgets/workbench/model/workbenchLayout";
import { useWorkbenchStore } from "@/widgets/workbench/model/workbenchStore";
import { DockMaximizeButton } from "./DockMaximizeButton";
import { IS_LOCAL_FILES_EDITION } from "@/shared/api/client";
import { isMacPlatform } from "@/features/ide/model/previewKeys";
import { DockPositionMenu } from "./DockPositionMenu";
import { DOCK_MARGIN, DOCK_MAXIMIZED, DOCK_SIZED, dockSizeStyle } from "./dockFrame";
import { ICON_BTN } from "./dockIconButton";

// Lazy so xterm.js (~250KB) loads only when the terminal first opens.
const IdeTerminal = React.lazy(() =>
  import("@/features/ide/ui/IdeTerminal").then((m) => ({ default: m.IdeTerminal })),
);

// In the desktop app the panel is VS Code's own terminal on this computer (groot ADR 0038); the
// app's xterm never loads there.
const LocalVsCodeTerminal = React.lazy(() =>
  import("@/features/ide/ui/LocalVsCodeTerminal").then((m) => ({ default: m.LocalVsCodeTerminal })),
);

// On the web with no hosted sandbox the terminal is this computer's own, in place: VS Code's terminal
// page served by its osionos-node (groot ADR 0041).
const NodeVsCodeTerminal = React.lazy(() =>
  import("@/features/ide/ui/NodeVsCodeTerminal").then((m) => ({ default: m.NodeVsCodeTerminal })),
);

// Lazy like the terminal: the debug panel pulls the DAP controller chunk.
const DebugPanel = React.lazy(() =>
  import("@/features/ide/ui/DebugPanel").then((m) => ({ default: m.DebugPanel })),
);

const TAB_LABEL: Record<DockTab, string> = {
  terminal: "Terminal",
  problems: "Problems",
  output: "Output",
  debug: "Debug",
  ports: "Ports",
};

function nextTabIndex(key: string, index: number): number | null {
  const count = DOCK_TABS.length;
  if (key === "ArrowRight") return (index + 1) % count;
  if (key === "ArrowLeft") return (index - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

const TerminalWindowHint: React.FC = () => {
  const key = typeof navigator !== "undefined" && isMacPlatform(navigator.userAgent) ? "⌘⇧X" : "Ctrl+Shift+X";
  return (
    <div data-testid="terminal-window-hint" className="min-h-0 flex-1 px-3 py-2 text-xs text-[var(--osio-code-fg-muted)]">
      Your terminal opens in its own window: press <kbd className="font-mono text-[var(--osio-code-fg)]">{key}</kbd>.
    </div>
  );
};

const TerminalPane: React.FC = () => {
  const primary = useIdeDockStore((s) => s.primary);
  const secondary = useIdeDockStore((s) => s.secondary);
  const safeTerms = useIdeDockStore((s) => s.safeTerms);
  // The preload is fixed for the window's life, so it is read once.
  const [localPty] = React.useState(localPtyApi);
  const fallback = <div className="min-h-0 flex-1 px-3 py-2 font-mono text-xs text-[var(--osio-code-fg-muted)]">Starting terminal…</div>;
  const health = useSandboxHealthStore((s) => s.state);
  const sandboxReachable = isSandboxReachable(health);
  // ASAP Local keeps every shell out of this page (F14 T1-T4): its terminal is its own window, opened
  // only by a key the desktop registered. Without this the panel offered the web's Connector.
  if (!localPty && IS_LOCAL_FILES_EDITION) return <TerminalWindowHint />;
  // VS Code's page holds every terminal as its own tabs and splits: one frame, never remounted by
  // the dock's terminal ids. On the desktop its port router assumes one panel per window.
  if (localPty || !sandboxReachable) {
    return (
      <React.Suspense fallback={fallback}>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {localPty ? <LocalVsCodeTerminal api={localPty} /> : <NodeVsCodeTerminal />}
          {/* A self-hosted server whose sandbox is only down keeps its one-line state under it. */}
          {!localPty && health === "unavailable" && <SandboxUnavailable compact />}
        </div>
      </React.Suspense>
    );
  }
  const terminal = (termId: string) => <IdeTerminal key={termId} termId={termId} safe={safeTerms.includes(termId)} />;
  return (
    <React.Suspense fallback={fallback}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {terminal(primary)}
      </div>
      {secondary && (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col border-l border-[var(--osio-code-border)]">
          {terminal(secondary)}
        </div>
      )}
    </React.Suspense>
  );
};

const TerminalActions: React.FC = () => {
  const secondary = useIdeDockStore((s) => s.secondary);
  const dock = useIdeDockStore.getState;
  const splitLabel = secondary ? "Close split" : "Split terminal";
  const workspaceId = useUserStore((s) => s.activeWorkspace()?._id ?? "");
  const restartBox = (): void => {
    void restartSandbox(workspaceId).then((restarted) => {
      if (restarted) dock().newTerminal();
    });
  };
  return (
    <>
      <Tooltip label="New terminal (fresh session)" side="bottom">
        <button type="button" aria-label="New terminal" onClick={() => dock().newTerminal()} className={ICON_BTN}>
          <Plus size={14} />
        </button>
      </Tooltip>
      <Tooltip label="Safe terminal (no ~/.bashrc or ~/.profile)" side="bottom">
        <button type="button" aria-label="Safe terminal" onClick={() => dock().newSafeTerminal()} className={ICON_BTN}>
          <ShieldCheck size={14} />
        </button>
      </Tooltip>
      <Tooltip label="Restart box (clears /tmp; your files are kept)" side="bottom">
        <button type="button" aria-label="Restart box" onClick={restartBox} className={ICON_BTN}>
          <RotateCcw size={14} />
        </button>
      </Tooltip>
      <Tooltip label={splitLabel} side="bottom">
        <button type="button" aria-label={splitLabel} onClick={() => (secondary ? dock().closeSecondary() : dock().splitTerminal())} className={ICON_BTN}>
          <Columns2 size={14} />
        </button>
      </Tooltip>
    </>
  );
};

// This computer's own terminal, once its frame is linked, is the one with a computer to forget.
const ComputerActions: React.FC = () => {
  const linked = useTerminalFrameStore((s) => s.phase === "connected");
  return linked ? <ForgetComputerIconButton className={ICON_BTN} /> : null;
};

const OutputActions: React.FC = () => (
  <Tooltip label="Clear output" side="bottom">
    <button type="button" aria-label="Clear output" onClick={() => useIdeOutputBus.getState().clear()} className={ICON_BTN}>
      <Trash2 size={14} />
    </button>
  </Tooltip>
);

const DockTabs: React.FC<{ active: DockTab; conflicts: number }> = ({ active, conflicts }) => {
  const setTab = useWorkbenchStore((s) => s.setDockTab);
  const tabRefs = React.useRef<Partial<Record<DockTab, HTMLButtonElement | null>>>({});

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    const next = nextTabIndex(e.key, index);
    const target = next === null ? undefined : DOCK_TABS[next];
    if (!target) return;
    e.preventDefault();
    setTab(target);
    tabRefs.current[target]?.focus();
  };

  return (
    <div role="tablist" aria-label="Panel tabs" className="flex min-w-0 items-center gap-0.5 overflow-x-auto [scrollbar-width:none]">
      {DOCK_TABS.map((id, index) => (
        <button
          key={id}
          ref={(el) => { tabRefs.current[id] = el; }}
          type="button"
          role="tab"
          id={`dock-tab-${id}`}
          aria-selected={active === id}
          aria-controls={active === id ? `dock-panel-${id}` : undefined}
          tabIndex={active === id ? 0 : -1}
          data-dock-tab={id}
          onClick={() => setTab(id)}
          onKeyDown={(e) => onKeyDown(e, index)}
          className="osio-code-btn h-7 shrink-0 px-2 text-xs sm:px-3"
        >
          {TAB_LABEL[id]}
          {id === "output" && conflicts > 0 && (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-[var(--osio-chip-radius)] bg-[var(--osio-warning)] px-1 text-3xs text-[var(--osio-warning-fg)]">{conflicts}</span>
          )}
        </button>
      ))}
    </div>
  );
};

/** The dock, at the bottom or on a side: Terminal / Problems / Output / Ports. The terminal
 *  stays MOUNTED (hidden) on other tabs so its PTY socket and scrollback survive. */
export const WorkbenchDock: React.FC<{ position: DockPosition; maximized?: boolean }> = ({ position, maximized = false }) => {
  const active = useWorkbenchStore((s) => s.dockTab);
  const closeDock = useWorkbenchStore((s) => s.closeDock);
  const height = useWorkbenchStore((s) => s.dockHeight);
  const width = useWorkbenchStore((s) => s.dockWidth);
  const conflicts = useIdeSyncConflicts((s) => conflictCount(s.byPageId));
  const sandboxReachable = isSandboxReachable(useSandboxHealthStore((s) => s.state));
  const vsCodePanel = hasLocalTerminal() || !sandboxReachable;

  return (
    <section
      aria-label="Panel"
      data-testid="workbench-dock"
      data-code-theme="app"
      data-osio-code-chrome
      style={maximized ? undefined : dockSizeStyle(position, height, width)}
      // A card like a pane: it clips the terminal to its corners, sits the same
      // gutter in from the canvas, and the splitter above it is the gap.
      className={`${maximized ? DOCK_MAXIMIZED : `${DOCK_MARGIN[position]} ${DOCK_SIZED}`} flex flex-col overflow-hidden rounded-[var(--osio-radius-pane)] border-[length:var(--osio-dock-border-width)] border-[var(--osio-code-border)] bg-[var(--osio-code-bg)] shadow-[var(--osio-dock-shadow)]`}
    >
      {/* The tabs scroll sideways when the actions would otherwise be pushed out of the card (phone width). */}
      <div className="flex h-9 shrink-0 items-center gap-1 border-b border-[var(--osio-code-border)] bg-[var(--osio-code-header-bg)] px-2 text-xs text-[var(--osio-code-fg-muted)]">
        <DockTabs active={active} conflicts={conflicts} />
        <span className="flex-1" />
        {/* VS Code's own panel carries new, split and kill; there is no box to restart. */}
        {active === "terminal" && !vsCodePanel && <TerminalActions />}
        {active === "terminal" && vsCodePanel && !IS_LOCAL_FILES_EDITION && <ComputerActions />}
        {active === "output" && <OutputActions />}
        <DockPositionMenu />
        <DockMaximizeButton position={position} />
        <Tooltip label="Hide panel" side="bottom">
          <button type="button" aria-label="Hide panel" onClick={closeDock} className={ICON_BTN}>
            <X size={14} />
          </button>
        </Tooltip>
      </div>
      <div
        role="tabpanel"
        id="dock-panel-terminal"
        aria-labelledby="dock-tab-terminal"
        hidden={active !== "terminal"}
        className={active === "terminal" ? "flex min-h-0 flex-1" : "hidden"}
      >
        <TerminalPane />
      </div>
      {active !== "terminal" && (
        <div role="tabpanel" id={`dock-panel-${active}`} aria-labelledby={`dock-tab-${active}`} className="flex min-h-0 flex-1 flex-col">
          {active === "problems" && <IdeProblemsPanel />}
          {active === "output" && <IdeOutputPanel />}
          {active === "debug" && (
            <React.Suspense
              fallback={<div className="min-h-0 flex-1 px-3 py-2 font-mono text-xs text-[var(--osio-code-fg-muted)]">Loading debugger…</div>}
            >
              <DebugPanel />
            </React.Suspense>
          )}
          {active === "ports" && <IdePortsPanel />}
        </div>
      )}
    </section>
  );
};
