/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useFocusBack.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026-12-15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026-12-15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// When the app page takes focus (launcher, popover, any input), the frame's active element falls
// to BODY; handing focus back with iframe.focus() focuses the frame but leaves the editor behind,
// so the next keys go nowhere and the file looks blocked (measured on packaged 0.6.80, Linux
// 2026-12-15). Like VS Code's window, a frame that regains focus with nothing focused gives it
// to the editor the person is looking at — never to a hidden tab's editor.
import React from "react";

export type FocusBackState = { active: Element | null; body: Element | null; shown: boolean };

/** Focus goes back only when the frame holds nothing (body or no active element) and this editor is the shown one. */
export function shouldFocusBack({ active, body, shown }: FocusBackState): boolean {
  return shown && (active === null || active === body);
}

type FocusView = { addEventListener(type: "focus", run: () => void): void; removeEventListener(type: "focus", run: () => void): void };

export interface FocusBackDeps {
  view: FocusView;
  frame(run: () => void): number;
  cancel(id: number): void;
  state(): FocusBackState;
  focus(): void;
}

/** Watches the frame's own focus and gives it back to the shown editor; the returned stop ends the watch. */
export function watchFocusBack({ view, frame, cancel, state, focus }: FocusBackDeps): () => void {
  let pending: number | null = null;
  const run = () => {
    pending = null;
    // The state is read here, not at the event: a press inside the frame can place the caret
    // after the focus event, and that press already put the caret where the person clicked.
    if (shouldFocusBack(state())) focus();
  };
  const onFocus = () => {
    if (pending !== null) cancel(pending);
    // Chromium focuses the frame before the page's iframe.focus() returns, so a focus taken
    // inside the event can be undone by the rest of the page's focus sequence; one frame lets
    // it settle.
    // Caveat: one frame is the observed ordering, not a guarantee — a focus sequence that
    // outlives the frame can still undo the focus.
    pending = frame(run);
  };
  view.addEventListener("focus", onFocus);
  return () => {
    view.removeEventListener("focus", onFocus);
    if (pending !== null) cancel(pending);
  };
}

/** Gives this editor its focus back when the frame regains focus with nothing focused; a hidden editor never takes it. */
export function useFocusBack(hostRef: React.RefObject<HTMLDivElement | null>, focusEditor: () => void): void {
  React.useEffect(() => watchFocusBack({
    view: window,
    frame: (run) => requestAnimationFrame(run),
    cancel: (id) => cancelAnimationFrame(id),
    state: () => {
      const host = hostRef.current;
      return { active: document.activeElement, body: document.body, shown: host !== null && host.getClientRects().length > 0 };
    },
    focus: focusEditor,
  }), [hostRef, focusEditor]);
}