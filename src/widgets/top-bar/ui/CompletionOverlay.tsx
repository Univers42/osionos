/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   CompletionOverlay.tsx                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The gray text, drawn over the input rather than inside it: a selected-text completion
// breaks IME composition and undo (ADR 0114 alternatives). The overlay repeats the typed text
// invisibly so the gray starts where the caret is; it is never spoken (LS4, LS5).

import React, { useLayoutEffect, useRef } from "react";
import { cx } from "@osionos/ui/shared/classNames";
import { COMPLETION_INK } from "../model/launcher/completion";

interface CompletionOverlayProps {
  inputRef: React.RefObject<HTMLInputElement | null>;
  query: string;
  gray: string;
  /** The input's box classes that set height, border and side padding. */
  boxClassName: string;
}

export const CompletionOverlay: React.FC<CompletionOverlayProps> = ({ inputRef, query, gray, boxClassName }) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const input = inputRef.current;
    const overlay = overlayRef.current;
    if (!input || !overlay || !gray) return;
    overlay.scrollLeft = input.scrollLeft;
    // Text wider than the box would put the gray somewhere the caret is not: draw none.
    const overflows = input.scrollWidth > input.clientWidth || overlay.scrollWidth > overlay.clientWidth;
    overlay.style.visibility = overflows ? "hidden" : "";
  }, [inputRef, query, gray]);
  if (!gray) return null;
  return (
    <div
      ref={overlayRef}
      aria-hidden
      data-completion-overlay
      className={cx(
        "pointer-events-none absolute inset-y-0 left-0 flex w-full items-center overflow-hidden whitespace-pre border-transparent bg-transparent",
        boxClassName,
      )}
    >
      <span className="invisible">{query}</span>
      <span data-completion-gray style={{ color: `var(${COMPLETION_INK})` }}>{gray}</span>
    </div>
  );
};
