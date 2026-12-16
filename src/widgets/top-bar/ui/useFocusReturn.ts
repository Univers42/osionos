/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useFocusReturn.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/11/26 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useRef, type FocusEvent, type RefObject } from "react";
import { useBlockSelection } from "@/features/block-editor/model/blockSelectionStore";
import type { MenuAction } from "../model/menuTypes";
import { forgetRememberedFrame, rememberEditableFocus, restoreRememberedEditable, restoreRememberedFrame } from "../model/menus/editableFocus";

/** True while blocks are selected: focusing a block would clear that selection (BlockEditorSurface focusin). */
function hasBlockSelection(): boolean {
  return useBlockSelection.getState().ids.length > 0;
}

export interface FocusReturn {
  /** Spread on the container: remembers the editable focus left when the menu took it. */
  captureProps: {
    onPointerDownCapture: () => void;
    onFocusCapture: (event: FocusEvent<HTMLElement>) => void;
  };
  /** Close-then-run protocol for a chosen row; see the doc of the hook. */
  activate: (item: MenuAction) => void;
  /** Escape: back into the file frame the menu was opened from; false leaves focus to the trigger. */
  escapeBack: () => boolean;
}

/**
 * Remembers the editable (block, contenteditable or text field) that held
 * focus before the menubar took it, with its selection, in the shared
 * editableFocus module the menu model reads. Rows that mark `refocusEditor`
 * get the editable and its selection BEFORE `run`, since native copy/cut/
 * undo act on the focused element's selection. Every other row runs first and
 * focus returns on the next frame, never into a block while blocks are
 * selected: focusin there clears the marquee selection that Edit › Copy/Cut/
 * Delete act on. When no editable or frame takes focus back and focus sits on <body>,
 * it lands on `fallbackRef` (the opener). A file frame the menu was opened from
 * gets focus back before any row runs (a dialog the row opens returns there on
 * close) and on Escape, so typing goes back into the file (asap #284).
 */
export function useFocusReturn(containerRef: RefObject<HTMLElement | null>, fallbackRef?: RefObject<HTMLElement | null>): FocusReturn {
  // A pointer entry captures the selection on pointerdown, intact; the focus
  // event it causes must not re-read it after mousedown collapsed it.
  const pointerEntry = useRef(false);

  const remember = (from: EventTarget | null, keepSelection = false): void => {
    if (from instanceof Node && containerRef.current?.contains(from)) return;
    rememberEditableFocus(from, keepSelection);
  };

  const refocus = (): void => {
    if (!hasBlockSelection() && !restoreRememberedEditable()) restoreRememberedFrame();
  };

  const restoreAfterRun = (): void => {
    const active = document.activeElement;
    if (active !== document.body && !containerRef.current?.contains(active)) return;
    refocus();
    if (document.activeElement === document.body) fallbackRef?.current?.focus({ preventScroll: true });
  };

  return {
    captureProps: {
      onPointerDownCapture: () => {
        pointerEntry.current = true;
        remember(document.activeElement);
      },
      onFocusCapture: (event) => {
        const viaPointer = pointerEntry.current;
        pointerEntry.current = false;
        if (event.relatedTarget) remember(event.relatedTarget, viaPointer);
        else if (!viaPointer) forgetRememberedFrame();
      },
    },
    activate: (item) => {
      // A file frame gets focus back before the row runs: a dialog the row opens then returns there on close.
      if (item.refocusEditor) refocus();
      else restoreRememberedFrame();
      item.run();
      requestAnimationFrame(restoreAfterRun);
    },
    escapeBack: restoreRememberedFrame,
  };
}
