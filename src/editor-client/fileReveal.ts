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

export function requestFocus(): void {
  pending ??= "focus";
  notifyListeners();
  // A focus ask no editor took is dropped: taken when an editor mounts later, it would pull focus
  // from wherever the person went since (the 0.6.81 give-back bug, asap #284).
  if (pending === "focus") pending = null;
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
    const show = () => {
      const instance = editorRef.current;
      if (!instance || !pending) return;
      const at = takeReveal();
      if (at) {
        instance.setPosition({ lineNumber: at.line, column: at.col });
        instance.revealLineInCenter(at.line);
      }
      instance.focus();
    };
    show();
    return onReveal(show);
  }, [editorRef]);
}
