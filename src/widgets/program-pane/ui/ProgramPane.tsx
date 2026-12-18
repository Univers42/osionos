/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ProgramPane.tsx                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/17 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/17 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// A program tab's pane (groot ruling PH1–PH12): main draws the program's own window over the slot
// wherever the slot is visible and hides it while the page covers it (the shared occlusion check,
// PH7). The program gets the keyboard when the owner clicks it, through the window manager (PP7h).
import React, { useEffect, useRef, useState } from "react";

import { watchNativeViewSlot } from "@/shared/lib/dom/nativeViewSlot";
import { programFailure, programsBridge, useProgramPhases, type ProgramPhase } from "@/shared/lib/programs/programBridge";
import type { WorkspaceTab } from "@/widgets/workspace-grid/model/layoutTree";

const ProgramSlot: React.FC<{ tabId: string; title: string }> = ({ tabId, title }) => {
  const slotRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const slot = slotRef.current;
    const bridge = programsBridge();
    if (!slot || !bridge) return undefined;
    return watchNativeViewSlot(slot, (rect) => bridge.place(tabId, rect), undefined, { strict: true });
  }, [tabId]);
  return (
    <div ref={slotRef} role="region" aria-label={`Program: ${title}`} data-native-view-slot
      className="h-full w-full bg-[var(--osio-bg-page)]" />
  );
};

// Main waits up to 15 s for the window, so the pane counts the seconds. Hidden from assistive
// technology: inside the status region a ticking number would be read out every second.
const SecondsSince: React.FC<{ since: number }> = ({ since }) => {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return <span aria-hidden="true">{` ${Math.max(0, Math.floor((now - since) / 1000))} s`}</span>;
};

/** The pane for a phase; none means the program is no longer held for this tab. */
export const ProgramPaneView: React.FC<{ tab: WorkspaceTab; phase: ProgramPhase | undefined }> = ({ tab, phase }) => {
  const title = tab.title ?? "This program";
  // Held or hidden, the slot keeps its place in the tree, so a toggle never remounts its watcher.
  if (phase?.phase === "held" || phase?.phase === "hidden") {
    return (
      <div className="flex h-full w-full flex-col">
        <div role="status" className="px-3 text-xs text-[var(--osio-fg-muted)] empty:hidden">
          {phase.phase === "hidden" ? `${title} is hidden: ASAP could not place it over this pane.`
            : phase.fixedSize ? `${title} keeps its own size, so it sits in the middle of this pane.` : null}
        </div>
        <div className="min-h-0 flex-1">
          <ProgramSlot tabId={tab.tabId} title={title} />
        </div>
      </div>
    );
  }
  const text = phase?.phase === "starting" ? `Starting ${title}…` : programFailure(title, phase?.phase === "failed" ? phase.reason : "not_running");
  return (
    <div role="status" className="flex h-full items-center justify-center p-6 text-center text-sm text-[var(--osio-fg-muted)]">
      <p className="max-w-md">{text}{phase?.phase === "starting" ? <SecondsSince since={phase.since} /> : null}</p>
    </div>
  );
};

export const ProgramPane: React.FC<{ tab: WorkspaceTab }> = ({ tab }) => (
  <ProgramPaneView tab={tab} phase={useProgramPhases((all) => all[tab.tabId])} />
);
