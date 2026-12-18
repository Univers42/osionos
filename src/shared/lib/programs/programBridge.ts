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

import { BRAND } from "@/shared/config/brand";
import type { ViewRect } from "@/shared/lib/dom/nativeViewSlot";

export type ProgramOpening = { ok: true } | { ok: false; reason: string };

export interface ProgramsBridge {
  available(): Promise<{ available: boolean; reason?: string }>;
  open(tabId: string, appId: string): Promise<ProgramOpening>;
  place(tabId: string, rect: ViewRect | null): void;
  close(tabId: string): Promise<unknown>;
  onState(listener: (change: { tabId: string; state: string; fixedSize?: boolean }) => void): () => void;
  /** Newer desktops: main shows its own box and writes the owner's answer; the page never sets it. */
  chooseOptIn?(): Promise<{ ok: boolean; on?: boolean }>;
}

type Scope = { osionosDesktop?: { programs?: ProgramsBridge } };
export const programsBridge = (scope: Scope = globalThis as Scope): ProgramsBridge | null => scope.osionosDesktop?.programs ?? null;

/** `reason` names why not: "off" (the owner has not turned programs inside on), a platform or
 *  window manager main cannot hold a window on, "refused", or "not_admitted" (a release without the
 *  gate; an older one answers "off" there). Empty when available. */
export type ProgramAvailability = { available: boolean; reason: string };

// A session that can never hold a program does not change during a run; anything else may (X11 up
// late, a window manager measured, the opt-in edited by hand), so only a yes or a session reason
// is kept, and main is asked again on the next click.
const SESSION_REASONS = new Set(["not_linux", "wayland", "not_x11_session", "no_display"]);
const lasting = (answer: ProgramAvailability) => answer.available || SESSION_REASONS.has(answer.reason);

// Caveat: a kept yes outlives an opt-in turned off by hand; the next open is then refused by main
// and its tab says it could not open inside, until a restart or the Settings switch asks again.
const asked = new WeakMap<ProgramsBridge, Promise<ProgramAvailability>>();

/** Whether this desktop can hold a program in a tab, and why not; asked on a program click or the
 *  Settings row, never at launch (once on, the answer opens an X11 connection in main). Clicks
 *  made while an ask is pending share it. */
export function programAvailability(bridge: ProgramsBridge): Promise<ProgramAvailability> {
  const kept = asked.get(bridge);
  if (kept) return kept;
  const answer: Promise<ProgramAvailability> = bridge.available().then(
    (reply) => ({ available: reply?.available === true, reason: typeof reply?.reason === "string" ? reply.reason : "" }),
    () => ({ available: false, reason: "refused" }),
  );
  asked.set(bridge, answer);
  void answer.then((settled) => { if (!lasting(settled) && asked.get(bridge) === answer) asked.delete(bridge); });
  return answer;
}

/** Whether this desktop can ask the owner to turn programs inside on. */
export const canChooseProgramsInside = (bridge: ProgramsBridge | null = programsBridge()): boolean => typeof bridge?.chooseOptIn === "function";

/** Main's own box asks the owner; the owner's answer (true: on), or null when nothing was asked or
 *  the box failed. The cached availability is forgotten either way, so the next click asks again. */
export async function chooseProgramsInside(bridge: ProgramsBridge | null = programsBridge()): Promise<boolean | null> {
  if (!bridge || typeof bridge.chooseOptIn !== "function") return null;
  const reply = await bridge.chooseOptIn().catch(() => null);
  asked.delete(bridge);
  return reply?.ok === true ? reply.on === true : null;
}

/** A program tab's phase: starting until main holds the window, hidden when unplaceable, or why it is not in the tab. */
// fixedSize (MD11): the program refused the pane's size, so main centred it in the pane.
export type ProgramPhase = { phase: "starting"; since: number } | { phase: "held"; fixedSize?: true } | { phase: "hidden" } | { phase: "failed"; reason: string };

export const useProgramPhases = create<Record<string, ProgramPhase>>(() => ({}));

export const setProgramPhase = (tabId: string, phase: ProgramPhase | null) =>
  useProgramPhases.setState((all) => {
    const next = { ...all };
    if (phase) next[tabId] = phase;
    else delete next[tabId];
    return next;
  }, true);

const FAILURE: Readonly<Record<string, string>> = {
  opened_outside: "opened in its own window: ASAP could not tell which new window was its own, so it left it on the desktop. Close it, then open it again from Apps.",
  launch_failed: "did not start. Open it again from Apps; if it still does not start, open it from your computer's own launcher to see why.",
  gone: "is no longer on this computer.",
  no_launcher: "cannot start: this computer has no launcher for it (gio or gtk-launch).",
  busy: "is already open in another tab.",
  not_running: "is not running in this tab any more.",
  hold_failed: "opened in its own window: ASAP could not hold it, so it left it on the desktop.",
  no_new_window: "started but showed no window. It may be running in the system tray; if it is still starting, its window opens on the desktop.",
  // LP12/LP13: main names only what it saw: the launched process ended, or it started through another program.
  ended_without_window: "stopped before it showed a window. Open it again from Apps; if it stops again, open it from your computer's own launcher to see why.",
  handoff: "opened in its own window: it starts through another program (Flatpak, or a launcher that hands it on), so ASAP cannot prove which window is its own.",
  // S10, macOS: main's refusals before docking (MD14), a program handed back, and the dock's own state.
  fullscreen: "opened in its own window because ASAP is in full screen. Leave full screen to keep programs inside a tab.",
  stage_manager: "opened in its own window because Stage Manager is on. Turn Stage Manager off in Control Center to keep programs inside a tab.",
  two_displays: "opened in its own window because the ASAP window lies across two displays. Move it onto one display to keep programs inside a tab.",
  another_space: "went back to its own window because ASAP moved to another desktop (Space). Open it again from Apps to put it back in this tab.",
  not_trusted: "opened in its own window: macOS does not let ASAP move other programs' windows. Turn on osionos (the name macOS lists) in System Settings → Privacy & Security → Accessibility.",
  helper_off: "opened in its own window: keeping programs inside a tab stopped working several times, so it turned itself off. Restart ASAP to try again.",
};

/** What the tab says when the program is not inside it. */
export const programFailure = (title: string, reason: string): string => `${title} ${FAILURE[reason] ?? "could not open inside ASAP."}`;

const OUTSIDE: Readonly<Record<string, string>> = {
  off: "programs inside a tab are off on this desktop.",
  old: "this version of ASAP cannot hold programs inside a tab.",
  not_admitted: "this release of ASAP does not offer programs inside a tab yet.",
  // A Mac answers this for an unadmitted release, and for "off" (the page cannot tell them apart).
  not_linux: "this computer does not offer programs inside a tab, or they are off in Settings.",
  not_trusted: "macOS does not let ASAP move other programs' windows. Turn on osionos (the name macOS lists) in System Settings → Privacy & Security → Accessibility.",
  helper_off: "keeping programs inside a tab stopped working several times, so it turned itself off. Restart ASAP to try again.",
  wayland: "ASAP cannot hold another program's window on a Wayland session.",
  not_x11_session: "ASAP holds programs inside a tab on an X11 session only.",
  no_display: "ASAP found no X11 display to hold programs on.",
  x11_failed: "ASAP could not reach the X11 display.",
  no_wm: "ASAP found no window manager to work with.",
  wm_not_measured: "ASAP holds programs inside a tab only under KWin, the window manager it was tested with.",
  focus_policy_not_measured: "ASAP was not tested with this window manager's focus setting.",
  refused: "this ASAP window is not allowed to hold programs.",
  no_window: "ASAP had no window to hold a program in.",
};

/** Why a program opened in its own window, in words; a reason the page does not know is never shown. */
export const programOutside = (title: string, reason: string): string =>
  `${title} opened in its own window: ${OUTSIDE[reason] ?? "ASAP cannot hold it inside a tab here."}`;

/** What the Settings switch shows: main's opt-in, and why programs still open outside while it is
 *  on; "cannot" where this session never holds one, so a switch would change nothing. */
export type ProgramsInsideState =
  | { kind: "unknown" }
  | { kind: "off" }
  | { kind: "on"; why: string | null }
  | { kind: "cannot"; why: string };

// Main answers these before it reads the opt-in (desktop-program-views.js loadedFor, chooseOptIn);
// every other reason but "off" comes after it, so it means on, and outside for now.
// "not_admitted": a release without the gate, where a press would do nothing (D3).
const NEVER_HERE = new Set(["not_linux", "wayland", "not_x11_session", "refused", "not_admitted"]);
const whyOutside = (reason: string): string => {
  const why = OUTSIDE[reason] ?? "ASAP cannot hold programs inside a tab here.";
  return why.charAt(0).toUpperCase() + why.slice(1);
};

export function programsInsideState(answer: ProgramAvailability): ProgramsInsideState {
  if (answer.available) return { kind: "on", why: null };
  if (answer.reason === "off") return { kind: "off" };
  if (answer.reason === "") return { kind: "unknown" };
  if (NEVER_HERE.has(answer.reason)) return { kind: "cannot", why: whyOutside(answer.reason) };
  return { kind: "on", why: whyOutside(answer.reason) };
}

/** The switch's state from main; a desktop without the switch is not asked, since nothing shows it. */
export const readProgramsInside = (bridge: ProgramsBridge): Promise<ProgramsInsideState> =>
  canChooseProgramsInside(bridge) ? programAvailability(bridge).then(programsInsideState) : Promise.resolve({ kind: "unknown" });

/** The one line the Apps desktop shows after a program opened outside: why, or the offer. */
export type ProgramNotice = { reason: string; text: string; offer: boolean };

export const useProgramNotice = create<{ notice: ProgramNotice | null }>(() => ({ notice: null }));

// A reason the owner dismissed stays quiet for the run, so a Mac does not repeat "not offered here" on every click.
const quiet = new Set<string>();

export function showProgramNotice(notice: ProgramNotice): void {
  if (!quiet.has(notice.reason)) useProgramNotice.setState({ notice });
}

export function dismissProgramNotice(): void {
  const shown = useProgramNotice.getState().notice;
  if (shown) quiet.add(shown.reason);
  useProgramNotice.setState({ notice: null });
}

/** The offer's button. Main's box asks: a yes says when it takes effect, a no quiets the offer for
 *  the run, a closed box leaves the line as it was. */
export async function acceptProgramsOffer(bridge: ProgramsBridge | null = programsBridge()): Promise<void> {
  const on = await chooseProgramsInside(bridge);
  if (on === true) useProgramNotice.setState({ notice: { reason: "on", text: `From your next click, a program opens inside ${BRAND.name} where this desktop can hold it.`, offer: false } });
  else if (on === false) dismissProgramNotice();
}
