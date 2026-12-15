/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   editorArm.ts                                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";

import { EDITOR_HOST, EDITOR_OPEN, EDITOR_REVEAL, EDITOR_REVEAL_LINE } from "../features/machines/model/editorFrameProtocol";
import { nextArm, observeVisibility, visibilityOf, type ArmDeps } from "./armGate";

type Visibility = "unknown" | "visible" | "hidden";
type Phase = "UNARMED" | "ARMED" | "PENDING_BLUR" | "os" | "cover";
type FocusAnswer = { focused: boolean; sinceFocusMs: number | null };
export type EditorArm = {
  phase: Phase;
  visibility: Visibility;
  file: string | null;
  checking?: "retry" | "resume";
};
export type EditorArmEvent =
  | { type: "press"; trusted: boolean }
  | { type: "visibility"; value: Visibility; focused: boolean }
  | { type: "main"; answer: FocusAnswer | null }
  | { type: "open"; key: string }
  | { type: "blur" | "focus" | "input" | "pageMessage" | "hidden" };

export const initialEditorArm: EditorArm = { phase: "UNARMED", visibility: "unknown", file: null };

function change(state: EditorArm, phase: Phase, checking?: EditorArm["checking"]): EditorArm {
  return { file: state.file, visibility: state.visibility, phase, checking };
}

// Caveat: U2 saw focus gaps below 0.4 ms and local requests of a few ms. A busy host
// can miss these bounds, and an X11 blur arriving after the retry looks like an in-app move.
const RESUME_MS = 250;
const RETRY_MS = 50;
const DEADLINE_MS = 500;

function mainAnswer(state: EditorArm, answer: FocusAnswer | null): EditorArm {
  if (state.checking === "resume") {
    const age = answer?.sinceFocusMs;
    const recent = typeof age === "number" && age >= 0 && age <= RESUME_MS;
    return change(state, answer?.focused && recent && state.visibility === "visible" ? "ARMED" : "UNARMED");
  }
  if (state.phase !== "PENDING_BLUR") return state;
  if (answer?.focused === false) return change(state, "os");
  if (answer?.focused && !state.checking) return change(state, "PENDING_BLUR", "retry");
  return change(state, "UNARMED");
}

function visibility(state: EditorArm, value: Visibility, focused: boolean): EditorArm {
  const next = { ...state, visibility: value };
  if (value === "unknown") return change(next, "UNARMED");
  if (state.phase === "cover" || (state.phase === "ARMED" && value === "hidden")) {
    if (!focused) return change(next, "UNARMED");
    return change(next, value === "visible" ? "ARMED" : "cover");
  }
  return value === state.visibility ? state : next;
}

export function nextEditorArm(state: EditorArm, event: EditorArmEvent): EditorArm {
  const { phase } = state;
  const paused = phase === "os" || phase === "cover" || phase === "PENDING_BLUR";
  switch (event.type) {
    case "press": {
      if (phase === "ARMED") return state;
      const gate = nextArm({ visible: state.visibility === "visible", armed: false }, { type: "pointerdown", trusted: event.trusted });
      return gate.armed ? change(state, "ARMED") : state;
    }
    case "visibility": return visibility(state, event.value, event.focused);
    case "main": return mainAnswer(state, event.answer);
    // Only a file frame asks main; the tree frame's arm (its own gate) just drops.
    case "blur": return change(state, phase === "ARMED" && state.file !== null ? "PENDING_BLUR" : "UNARMED");
    // A click into an unfocused frame arms on pointerdown, then the frame takes focus: that focus keeps it.
    case "focus":
      if (phase === "ARMED") return state;
      return phase === "os" && !state.checking ? change(state, "os", "resume") : change(state, "UNARMED");
    case "input": return phase === "cover" ? change(state, "UNARMED") : state;
    case "pageMessage": return paused ? change(state, "UNARMED") : state;
    case "open": {
      // The first key can arrive after the press that focused this frame.
      const drop = paused || (state.file !== null && state.file !== event.key);
      return { ...(drop ? change(state, "UNARMED") : state), file: event.key };
    }
    case "hidden": return change(state, "UNARMED");
  }
}

type Dependencies = {
  askMain(): Promise<Record<string, unknown> | null>;
  now(): number;
  view?: ArmDeps["view"];
  page?: ArmDeps["page"] & Pick<Document, "documentElement" | "hasFocus">;
  observe?: ArmDeps["observe"];
  schedule?: (run: () => void, ms: number) => () => void;
};

function scheduleTimer(run: () => void, ms: number) {
  const timer = setTimeout(run, ms);
  return () => clearTimeout(timer);
}

function checkFocus({ askMain, now, schedule = scheduleTimer }: Dependencies, send: (event: EditorArmEvent) => void) {
  const deadline = now() + DEADLINE_MS;
  let active = true;
  let cancelRetry: (() => void) | undefined;
  const fail = () => send({ type: "main", answer: null });
  const cancelDeadline = schedule(fail, DEADLINE_MS);
  async function ask() {
    if (!active) return;
    if (now() >= deadline) return fail();
    let result: Record<string, unknown> | null;
    try {
      result = await askMain();
    } catch {
      if (active) fail();
      return;
    }
    if (!active) return;
    const focused = result?.focused;
    const sinceFocusMs = result?.sinceFocusMs;
    if (now() >= deadline || typeof focused !== "boolean") return fail();
    if (sinceFocusMs !== null && typeof sinceFocusMs !== "number") return fail();
    send({ type: "main", answer: { focused, sinceFocusMs } });
  }
  void ask();
  return {
    retry() { cancelRetry = schedule(() => { void ask(); }, RETRY_MS); },
    stop() { active = false; cancelDeadline(); cancelRetry?.(); },
  };
}

function listen(deps: Dependencies, send: (event: EditorArmEvent) => void) {
  const { view = window, page = document, observe = observeVisibility } = deps;
  const pointer = (event: Event) => send({ type: "press", trusted: event.isTrusted });
  const input = (event: Event) => { if (event.isTrusted) send({ type: "input" }); };
  const blur = (event: Event) => { if (event.target === view) send({ type: "blur" }); };
  const focus = (event: Event) => { if (event.target === view) send({ type: "focus" }); };
  const hidden = () => { if (page.visibilityState === "hidden") send({ type: "hidden" }); };
  const inputs = ["keydown", "beforeinput", "paste", "drop", "compositionstart"];
  for (const name of inputs) view.addEventListener(name, input, true);
  view.addEventListener("pointerdown", pointer, true);
  view.addEventListener("blur", blur, true);
  view.addEventListener("focus", focus, true);
  page.addEventListener("visibilitychange", hidden, true);
  const stop = observe(page.documentElement, (entry) => {
    const visible = visibilityOf(entry);
    send({ type: "visibility", value: visible === null ? "unknown" : visible ? "visible" : "hidden", focused: page.hasFocus() });
  });
  return () => {
    stop();
    for (const name of inputs) view.removeEventListener(name, input, true);
    view.removeEventListener("pointerdown", pointer, true);
    view.removeEventListener("blur", blur, true);
    view.removeEventListener("focus", focus, true);
    page.removeEventListener("visibilitychange", hidden, true);
  };
}

const interrupts = new Set<string>([EDITOR_OPEN, EDITOR_HOST, EDITOR_REVEAL, EDITOR_REVEAL_LINE]);

export function createEditorArm(deps: Dependencies) {
  let state = initialEditorArm;
  let check: ReturnType<typeof checkFocus> | undefined;
  const subscribers = new Set<() => void>();
  function send(event: EditorArmEvent) {
    const previous = state;
    state = nextEditorArm(previous, event);
    if (state === previous) return;
    if (previous.phase !== state.phase || previous.checking !== state.checking) {
      if (state.checking === "retry") check?.retry();
      else {
        check?.stop();
        check = state.phase === "PENDING_BLUR" || state.checking === "resume" ? checkFocus(deps, send) : undefined;
      }
    }
    for (const notify of subscribers) notify();
  }
  const stop = listen(deps, send);
  return {
    getSnapshot: () => state,
    subscribe(notify: () => void) {
      subscribers.add(notify);
      return () => { subscribers.delete(notify); };
    },
    open(key: string) { send({ type: "open", key }); },
    pageMessage(type: string) { if (interrupts.has(type)) send({ type: "pageMessage" }); },
    dispose() { stop(); check?.stop(); subscribers.clear(); },
  };
}

export const EditorArmContext = React.createContext<ReturnType<typeof createEditorArm> | null>(null);

const noSubscription = () => () => undefined;

export function useFileArm(gated: boolean, key: string) {
  const store = React.useContext(EditorArmContext);
  const subscribe = store?.subscribe ?? noSubscription;
  const getPhase = React.useCallback((): Phase => {
    if (!gated) return "ARMED";
    const state = store?.getSnapshot();
    return state?.file === key ? state.phase : "UNARMED";
  }, [store, gated, key]);
  const phase = React.useSyncExternalStore(subscribe, getPhase);
  return { phase, getPhase, subscribe };
}
