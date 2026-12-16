/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   editableFocus.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { returnFocus } from "@/shared/lib/dom/returnFocus";

// The editable the menubar remembers: the element that held focus before the
// menu took it, and the selection it held. The menu model reads this when a
// row renders (`disabled`) and when it runs, so opening a menu never disables
// the rows that act on the editor or field the user was in — the bug this
// module exists for: the menu stealing focus made Edit look dead.

/** A remembered editable: its element and the selection to hand back. */
export interface RememberedEditable {
  element: HTMLElement;
  /** input/textarea caret range; null for a contenteditable. */
  field: { start: number; end: number } | null;
  /** contenteditable selection; null for a field or a collapsed caret. */
  range: Range | null;
}

const EDITABLE = 'input, textarea, [contenteditable="true"], [data-block-id]';

let remembered: RememberedEditable | null = null;
// A frame can take focus back without enabling Edit rows for a page selection.
let rememberedFrame: HTMLElement | null = null;

/** The element itself when it is (or sits inside) an editable; null otherwise. */
export function editableOrNull(element: EventTarget | null): HTMLElement | null {
  return element instanceof HTMLElement && element.closest(EDITABLE) ? element : null;
}

/** True for the fields whose selection lives in selectionStart/End, not the DOM. */
export function isField(element: HTMLElement): element is HTMLInputElement | HTMLTextAreaElement {
  return element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement;
}

// An <input type="email"> throws on selectionStart; it has no caret to keep.
function fieldSelection(element: HTMLInputElement | HTMLTextAreaElement): RememberedEditable["field"] {
  try {
    return { start: element.selectionStart ?? 0, end: element.selectionEnd ?? 0 };
  } catch {
    return null;
  }
}

function selectionOf(element: HTMLElement): Pick<RememberedEditable, "field" | "range"> {
  if (isField(element)) return { field: fieldSelection(element), range: null };
  const selection = element.ownerDocument.getSelection();
  const inside = selection && selection.rangeCount > 0 && element.contains(selection.anchorNode);
  return { field: null, range: inside ? selection.getRangeAt(0).cloneRange() : null };
}

/**
 * Remember the editable focus left for the menu; a non-editable clears it.
 * `keepSelection` serves the pointer path: pointerdown already read the
 * selection intact, and the focus event that follows would re-read it after
 * the browser collapsed it on mousedown.
 */
export function rememberEditableFocus(from: EventTarget | null, keepSelection = false): void {
  rememberedFrame = from instanceof HTMLElement && from.tagName === "IFRAME" ? from : null;
  const element = rememberedFrame ? null : editableOrNull(from);
  if (!element) {
    remembered = null;
    return;
  }
  const previous = remembered;
  const selection = keepSelection && previous?.element === element
    ? { field: previous.field, range: previous.range }
    : selectionOf(element);
  remembered = { element, ...selection };
}

/** Focus entered the menu from nowhere (Tab from the page, F10): there is no frame to go back to. */
export function forgetRememberedFrame(): void {
  rememberedFrame = null;
}

/** Hands focus back to the file frame the menu was opened from, once; false when there is none. */
export function restoreRememberedFrame(): boolean {
  const frame = rememberedFrame;
  rememberedFrame = null;
  if (!frame?.isConnected) return false;
  returnFocus(frame);
  return true;
}

/** The remembered editable, while it is still in the document. */
export function rememberedEditable(): RememberedEditable | null {
  return remembered?.element.isConnected ? remembered : null;
}

/** True when the remembered editable holds a non-collapsed text selection. */
export function hasRememberedTextSelection(): boolean {
  const target = rememberedEditable();
  if (!target) return false;
  if (target.field) return target.field.start !== target.field.end;
  return target.range !== null && !target.range.collapsed;
}

/**
 * Hand focus and the remembered selection back; false when nothing is
 * remembered. Caveat: a range whose text nodes React replaced meanwhile is
 * dropped (its containers are gone); focus alone is restored then.
 */
export function restoreRememberedEditable(): boolean {
  const target = rememberedEditable();
  if (!target) return false;
  const { element, field, range } = target;
  element.focus({ preventScroll: true });
  if (field && isField(element)) {
    try {
      element.setSelectionRange(field.start, field.end);
    } catch {
      // A field whose type changed meanwhile has no caret; focus alone is the restore.
    }
  }
  if (range && range.startContainer.isConnected) {
    const selection = element.ownerDocument.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }
  return true;
}
