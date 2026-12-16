/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   PaneSplitter.tsx                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/08 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/08 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React, { useEffect, useRef } from "react";
import { useDragSession } from "@/store/dragSession";
import { beginDividerDrag, endDividerDragOf, isDividerDragging } from "./dividerDrag";
import { clearJunctionMarks, dividersAt, markJunction, markJunctionAt } from "./junctionMark";

interface Props {
  direction: "row" | "column";
  /** The split this divider belongs to, and the child it follows: the drag reads the split's
   *  sizes from the store when it starts, never from a render. */
  splitId: string;
  index: number;
}

/** Draggable divider between two panes. Pointer capture keeps the drag alive even over the
 *  graph canvas and iframes. Where it meets other dividers, pointing there marks the crossing
 *  and one drag moves them all (dividerDrag). */
export const PaneSplitter: React.FC<Props> = ({ direction, splitId, index }) => {
  const ref = useRef<HTMLDivElement>(null);
  // The splitter sits at z-20 (above each pane's z-10 drop-capture layer). During an
  // external tab/page drag it must NOT intercept the drag, or a drop near a divider
  // (e.g. the bottom edge of a stacked pane) is rejected and the split never happens.
  const dragActive = useDragSession((s) => s.dragKind !== null);
  useEffect(() => {
    if (dragActive) clearJunctionMarks();
  }, [dragActive]);
  // A divider that leaves the page mid-drag (its pane was closed) ends the drag it is part of.
  useEffect(() => {
    const divider = ref.current;
    return () => {
      if (divider) endDividerDragOf(divider);
    };
  }, []);

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    const dividers = dividersAt(event.currentTarget, { x: event.clientX, y: event.clientY });
    markJunction(dividers);
    beginDividerDrag(dividers, event.nativeEvent);
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (event.buttons === 0 && !isDividerDragging()) markJunctionAt(event.currentTarget, { x: event.clientX, y: event.clientY });
  }

  return (
    <div
      ref={ref}
      role="separator"
      data-pane-splitter={direction}
      data-split-id={splitId}
      data-divider-index={index}
      aria-orientation={direction === "row" ? "vertical" : "horizontal"}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerLeave={() => { if (!isDividerDragging()) clearJunctionMarks(); }}
      className={[
        // The splitter IS the gap between two cards. Its hit area is never under
        // --osio-splitter-hit-min (the ::before) even when the gap is 0; the hairline
        // (::after) is the seam at gap 0 and otherwise shows on hover, on drag, or while the
        // divider is part of a marked crossing.
        "relative shrink-0 z-20 bg-transparent before:absolute after:absolute after:bg-[var(--osio-pane-seam)] hover:after:bg-[var(--osio-accent)]/60 active:after:bg-[var(--osio-accent)]/60 data-[junction]:after:bg-[var(--osio-accent)]/60 data-[junction]:cursor-move data-[junction-bead]:z-[21] after:transition-colors after:duration-(--osio-dur-fast)",
        direction === "row"
          ? "w-[var(--osio-frame-gap)] cursor-col-resize before:inset-y-0 before:left-1/2 before:w-[max(100%,var(--osio-splitter-hit-min))] before:-translate-x-1/2 after:inset-y-0 after:left-1/2 after:w-px"
          : "h-[var(--osio-frame-gap)] cursor-row-resize before:inset-x-0 before:top-1/2 before:h-[max(100%,var(--osio-splitter-hit-min))] before:-translate-y-1/2 after:inset-x-0 after:top-1/2 after:h-px",
        dragActive ? "pointer-events-none" : "",
      ].join(" ")}
    >
      <span className="osio-junction-bead" aria-hidden="true" />
    </div>
  );
};
