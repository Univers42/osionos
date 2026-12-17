/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   programBridge.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/17 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/17 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// A program from this computer shown inside its tab (groot ruling PH1–PH12): the desktop holds the
// program's own window over the tab's slot, on Linux X11 only. The page names a program by its id
// and a tab by its id; where the program's window is, main alone decides.
import { create } from "zustand";

import type { ViewRect } from "@/shared/lib/dom/nativeViewSlot";

export type ProgramOpening = { ok: true } | { ok: false; reason: string };

export interface ProgramsBridge {
  available(): Promise<{ available: boolean; reason?: string }>;
  open(tabId: string, appId: string): Promise<ProgramOpening>;
  place(tabId: string, rect: ViewRect | null): void;
  close(tabId: string): Promise<unknown>;
  onState(listener: (change: { tabId: string; state: string }) => void): () => void;
}

type Scope = { osionosDesktop?: { programs?: ProgramsBridge } };
export const programsBridge = (scope: Scope = globalThis as Scope): ProgramsBridge | null => scope.osionosDesktop?.programs ?? null;

const asked = new WeakMap<ProgramsBridge, Promise<boolean>>();

/** Whether this desktop can hold a program in a tab; asked once per bridge, false without one. */
export function programTabsAvailable(bridge: ProgramsBridge | null = programsBridge()): Promise<boolean> {
  if (!bridge) return Promise.resolve(false);
  let answer = asked.get(bridge);
  if (!answer) {
    answer = bridge.available().then((reply) => reply?.available === true, () => false);
    asked.set(bridge, answer);
  }
  return answer;
}

/** A program tab's phase: starting until main holds the window, hidden when unplaceable, or why it is not in the tab. */
export type ProgramPhase = { phase: "starting" } | { phase: "held" } | { phase: "hidden" } | { phase: "failed"; reason: string };

export const useProgramPhases = create<Record<string, ProgramPhase>>(() => ({}));

export const setProgramPhase = (tabId: string, phase: ProgramPhase | null) =>
  useProgramPhases.setState((all) => {
    const next = { ...all };
    if (phase) next[tabId] = phase;
    else delete next[tabId];
    return next;
  }, true);

const FAILURE: Readonly<Record<string, string>> = {
  opened_outside: "opened in its own window: ASAP could not tell which new window was its own, so it left it on the desktop.",
  launch_failed: "did not start.",
  gone: "is no longer on this computer.",
  no_launcher: "cannot start: this computer has no launcher for it (gio or gtk-launch).",
  busy: "is already open in another tab.",
  not_running: "is not running in this tab any more.",
  no_class: "opened in its own window: it does not name its windows, so ASAP cannot hold it safely.",
  hold_failed: "opened in its own window: ASAP could not hold it, so it left it on the desktop.",
};

/** What the tab says when the program is not inside it. */
export const programFailure = (title: string, reason: string): string => `${title} ${FAILURE[reason] ?? "could not open inside ASAP."}`;
