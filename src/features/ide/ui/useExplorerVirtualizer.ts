/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useExplorerVirtualizer.ts                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/13 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/13 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";
import { defaultRangeExtractor, useVirtualizer, type Range } from "@tanstack/react-virtual";

import { renderRowKey, type RenderRow } from "../model/explorerRows";
import { EXPLORER_ROW_HEIGHT_PX } from "./WorkspaceExplorerRow";

// Ponytail: lines mounted beyond each edge of the viewport. A fling faster than this many
// lines per frame paints blank space for a frame until the virtualizer catches up; raise it
// if that shows, at the cost of more mounted rows.
const EXPLORER_OVERSCAN_LINES = 12;

/** The default range is contiguous, so a line outside it lies before or after it. */
function withLine(indexes: number[], line: number): number[] {
  if (line < 0) return indexes;
  if (indexes.length === 0) return [line];
  if (line < indexes[0]) return [line, ...indexes];
  if (line > indexes[indexes.length - 1]) return [...indexes, line];
  return indexes;
}

/** The nearest ancestor that scrolls vertically: the sidebar's <nav>, which the tree shares
 *  with Recents above it. */
function scrollingAncestor(el: HTMLElement | null): HTMLElement | null {
  for (let node = el?.parentElement ?? null; node; node = node.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(node).overflowY)) return node;
  }
  return null;
}

/** The tree's top inside the ancestor's scrolled content: what the virtualizer must skip.
 *  Caveat: re-measured when a child of the ancestor or the ancestor itself resizes; content
 *  that moves without either resizing leaves it stale until the next resize, and lines up to
 *  the overscan (EXPLORER_OVERSCAN_LINES) still cover an offset that is that far off. */
function useAncestorScroll(scrollRef: React.RefObject<HTMLDivElement | null>, enabled: boolean) {
  const scrollerRef = React.useRef<HTMLElement | null>(null);
  const [scrollMargin, setScrollMargin] = React.useState(0);
  React.useLayoutEffect(() => {
    const el = scrollRef.current;
    const scroller = enabled ? scrollingAncestor(el) : null;
    scrollerRef.current = scroller;
    if (!el || !scroller) return undefined;
    const measure = () => setScrollMargin(el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    for (const child of scroller.children) observer.observe(child);
    return () => observer.disconnect();
  }, [scrollRef, enabled]);
  return { scrollerRef, scrollMargin };
}

/** Mounts only the lines in view (plus overscan). With `ownScroll` the tree scrolls the
 *  element `scrollRef` is put on; without it, it stays in its parent's flow and the
 *  virtualizer follows the nearest scrolling ancestor (rows bench 2026-12-09: the sidebar
 *  mounted all 5 001 lines of a 5 000-row database, 55 006 elements). `keepMounted` (the
 *  tabbable line, -1 for none) stays mounted wherever it is, so keyboard focus survives
 *  scrolling it out of view and focus() can reach it. Heights are measured per line: a
 *  wrapped error message or the inline input is taller. */
export function useExplorerVirtualizer(rows: readonly RenderRow[], keepMounted: number, ownScroll = true) {
  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const { scrollerRef, scrollMargin } = useAncestorScroll(scrollRef, !ownScroll);
  const rangeExtractor = React.useCallback((range: Range) => withLine(defaultRangeExtractor(range), keepMounted), [keepMounted]);
  const getItemKey = React.useCallback((index: number) => {
    const row = rows[index];
    return row ? renderRowKey(row) : index;
  }, [rows]);
  // React Compiler skips this hook because of the tanstack virtualizer (library
  // limitation, informational) — the same sanctioned use as PageBlocksRenderer; the
  // row model it reads is benchmarked in tests/bench/explorer-rows.bench.ts.
  // eslint-disable-next-line react-hooks/incompatible-library -- the library returns unmemoizable functions; no local fix (osionos#341)
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => (ownScroll ? scrollRef.current : scrollerRef.current),
    estimateSize: () => EXPLORER_ROW_HEIGHT_PX,
    getItemKey,
    overscan: EXPLORER_OVERSCAN_LINES,
    rangeExtractor,
    scrollMargin,
  });
  return { scrollRef, virtualizer };
}
