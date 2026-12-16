/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   focusReturn.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { returnFocus } from "@/shared/lib/dom/returnFocus";

// Where focus goes back to when the launcher is dismissed: the element that had
// it before the open, with its caret. The kit Modal's own restore cannot do this —
// it records document.activeElement after its first commit, which is already the
// launcher input (the input is focused in the open's frame, LC2).

interface SavedFocus {
  element: HTMLElement;
  selection: { start: number | null; end: number | null } | null;
  range: Range | null;
}

let saved: SavedFocus | null = null;

/** Records the focused element and its caret; call before the launcher takes focus. */
export function captureFocus(): void {
  // A DOM-less runtime (the canvas test stubs document only) has nothing to restore.
  if (typeof document === "undefined" || typeof HTMLElement === "undefined") return;
  const element = document.activeElement;
  if (!(element instanceof HTMLElement) || element === document.body) {
    saved = null;
    return;
  }
  const isField = element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement;
  const domSelection = element.isContentEditable ? document.getSelection() : null;
  saved = {
    element,
    selection: isField ? safeSelection(element) : null,
    range: domSelection && domSelection.rangeCount > 0 ? domSelection.getRangeAt(0).cloneRange() : null,
  };
}

// An <input type="email"> throws on selectionStart; it simply has no caret to keep.
function safeSelection(field: HTMLInputElement | HTMLTextAreaElement): SavedFocus["selection"] {
  try {
    return { start: field.selectionStart, end: field.selectionEnd };
  } catch {
    return null;
  }
}

/** A row ran: its action decides where focus goes, so the saved element is dropped. */
export function forgetFocus(): void {
  saved = null;
}

/** Puts focus and caret back, when the element is still in the document. */
export function restoreFocus(): void {
  const target = saved;
  saved = null;
  if (target) refocus(target);
}

/** A restore that outlives forgetFocus: a launcher row that runs an editor command needs the caret back first. */
export function savedFocusRestorer(): () => void {
  const target = saved;
  return () => { if (target) refocus(target); };
}

/** The editor text selected when the launcher opened, and the page it sits in (H5 `{selection}`). */
export function capturedSelection(): { text: string; pageId: string | null } | null {
  const range = saved?.range;
  const text = range?.toString().trim();
  if (!range || !text) return null;
  const start = range.startContainer;
  const host = start instanceof Element ? start : start.parentElement;
  return { text, pageId: host?.closest("[data-page-id]")?.getAttribute("data-page-id") ?? null };
}

function refocus(target: SavedFocus): void {
  if (!target.element.isConnected) return;
  returnFocus(target.element);
  const { element, selection, range } = target;
  if (selection && (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) {
    try {
      element.setSelectionRange(selection.start, selection.end);
    } catch {
      // A field whose type changed meanwhile has no caret; focus alone is the restore.
    }
  }
  if (range && range.startContainer.isConnected) {
    const domSelection = document.getSelection();
    domSelection?.removeAllRanges();
    domSelection?.addRange(range);
  }
}
