/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   completion.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Inline completion (ADR 0114 LS1, LS2, LS7): the gray text after the caret, and when it may
// be drawn at all. Pure, so the launcher's input only asks and draws.

import type { PaletteMode } from "../paletteModes.ts";

/** The gray text's colour token. fg-muted, not fg-subtle: subtle drops to 4.51:1 on some
 *  panels, too close to the 4.5:1 floor (LS6, held by launcher-completion-contrast.test.ts). */
export const COMPLETION_INK = "--osio-fg-muted";

const fold = (text: string): string => text.normalize("NFC").toLowerCase();

/** What `candidate` adds after `typed`, or "" when it does not start with it. The typed text
 *  keeps the owner's case: only the candidate's own characters after the prefix are returned. */
export function grayTextFor(typed: string, candidate: string): string {
  const head = typed.normalize("NFC");
  const whole = candidate.normalize("NFC");
  if (head.length === 0 || whole.length <= head.length) return "";
  return fold(whole.slice(0, head.length)) === fold(head) ? whole.slice(head.length) : "";
}

export interface CompletionInputState {
  readonly value: string;
  readonly selectionStart: number | null;
  readonly selectionEnd: number | null;
  readonly composing: boolean;
  readonly mode: PaletteMode;
}

// Caveat: strong right-to-left letters by block (Hebrew, Arabic, Syriac, Thaana, NKo and their
// presentation forms, plus the RTL supplementary planes). A rarer RTL script outside these
// blocks would still draw gray text on the right of LTR-ordered input; extend the class then.
const RIGHT_TO_LEFT = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF\u{10800}-\u{10FFF}\u{1E800}-\u{1EFFF}]/u;

/** Gray text is drawn only in plain search, caret at the end, nothing selected, no IME, LTR. */
export function completionAllowed(state: CompletionInputState): boolean {
  const end = state.value.length;
  return state.mode === "search"
    && end > 0
    && !state.composing
    && state.selectionStart === end
    && state.selectionEnd === end
    && !RIGHT_TO_LEFT.test(state.value);
}

export type CompletionSource = "local" | "web" | "ai";

const RANK: Record<CompletionSource, number> = { local: 3, web: 2, ai: 1 };

export interface CompletionAnswer {
  readonly queryId: number;
  readonly source: CompletionSource;
  readonly text: string;
  readonly gray: string;
}

export interface CompletionShown {
  readonly queryId: number;
  readonly text: string;
  readonly source: CompletionSource | null;
  readonly gray: string;
}

export interface CompletionGate {
  /** A new typed text: its id, and whatever was drawn for the old text is dropped. */
  begin: (text: string) => number;
  /** Whether the answer is drawn: its id is current and no higher source already drew. */
  offer: (answer: CompletionAnswer) => boolean;
  current: () => CompletionShown;
  clear: () => void;
}

export function createCompletionGate(): CompletionGate {
  let shown: CompletionShown = { queryId: 0, text: "", source: null, gray: "" };
  return {
    begin(text) {
      shown = { queryId: shown.queryId + 1, text, source: null, gray: "" };
      return shown.queryId;
    },
    offer(answer) {
      if (answer.queryId !== shown.queryId || answer.text !== shown.text || answer.gray.length === 0) return false;
      if (shown.source !== null && RANK[shown.source] >= RANK[answer.source] && shown.source !== answer.source) return false;
      shown = { queryId: answer.queryId, text: answer.text, source: answer.source, gray: answer.gray };
      return true;
    },
    current: () => shown,
    clear() {
      shown = { ...shown, source: null, gray: "" };
    },
  };
}

/** LS27: the gray text of the first later-source candidate (web, then AI) that extends `typed`. */
export function firstGray(typed: string, candidates: readonly string[]): string {
  for (const candidate of candidates) {
    const gray = grayTextFor(typed, candidate);
    if (gray) return gray;
  }
  return "";
}
