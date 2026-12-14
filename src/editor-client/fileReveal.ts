// The line a problem clicked in the app asks this file frame to show (ruling 2026-12-14 workbench,
// U2). One slot: the frame shows one file, an ask may land before its editor is up, and only the
// latest ask matters.
import React from "react";

import type { editor } from "../features/ide/model/monacoRuntime";

export type RevealAt = { line: number; col: number };

let pending: RevealAt | null = null;
const listeners = new Set<() => void>();

export function requestReveal(at: RevealAt): void {
  pending = at;
  for (const listener of listeners) listener();
}

export function takeReveal(): RevealAt | null {
  const at = pending;
  pending = null;
  return at;
}

export function onReveal(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Moves the editor's cursor to each asked line (1-based) and centres it. */
export function useFileReveal(editorRef: React.RefObject<editor.IStandaloneCodeEditor | null>): void {
  React.useEffect(() => {
    const show = () => {
      const instance = editorRef.current;
      const at = instance ? takeReveal() : null;
      if (!instance || !at) return;
      instance.setPosition({ lineNumber: at.line, column: at.col });
      instance.revealLineInCenter(at.line);
      instance.focus();
    };
    show();
    return onReveal(show);
  }, [editorRef]);
}
