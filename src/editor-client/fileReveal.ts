// The line a problem clicked in the app asks this file frame to show (ruling 2026-12-14 workbench,
// U2). The editor may still be mounting. A pending reveal also gives it focus, so a request
// for focus alone must preserve the latest line.
import React from "react";

import type { editor } from "../features/ide/model/monacoRuntime";

export type RevealAt = { line: number; col: number };

let pending: RevealAt | "focus" | null = null;
const listeners = new Set<() => void>();

export function requestReveal(at: RevealAt): void {
  pending = at;
  notifyListeners();
}

// A focus ask no editor took waits for the file still loading (asap #292: a file opened from the
// tree took no typing), but only while this frame holds the focus: a blur drops it (dropFocusAsk),
// and an editor mounting later takes it only if nothing in the frame was focused since. Otherwise it
// would pull focus from wherever the person went (the 0.6.81 give-back bug, asap #284).
export function requestFocus(): void {
  pending ??= "focus";
  notifyListeners();
}

/** The frame lost the focus: a focus ask still waiting for an editor is dropped. */
export function dropFocusAsk(): void {
  if (pending === "focus") pending = null;
}

type FocusScope = Pick<Document, "hasFocus" | "activeElement" | "body">;

/** Whether a waiting focus ask may be taken now: `mounting` is an editor that came up after the ask. */
export function mayTakeFocus(mounting: boolean, scope: FocusScope = document): boolean {
  if (pending !== "focus") return true;
  return scope.hasFocus() && (!mounting || !scope.activeElement || scope.activeElement === scope.body);
}

function notifyListeners(): void {
  for (const listener of listeners) listener();
}

export function takeReveal(): RevealAt | null {
  const at = pending;
  pending = null;
  return at === "focus" ? null : at;
}

export function onReveal(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** The app can hand focus back without moving the caret or scrolling to a line. */
export function useFileReveal(editorRef: React.RefObject<editor.IStandaloneCodeEditor | null>): void {
  React.useEffect(() => {
    const show = (mounting: boolean) => {
      const instance = editorRef.current;
      if (!instance || !pending) return;
      if (!mayTakeFocus(mounting)) return dropFocusAsk();
      const at = takeReveal();
      if (at) {
        instance.setPosition({ lineNumber: at.line, column: at.col });
        instance.revealLineInCenter(at.line);
      }
      instance.focus();
    };
    show(true);
    return onReveal(() => show(false));
  }, [editorRef]);
}
