/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   blockDomFocus.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/04/28 20:16:19 by dlesieur          #+#    #+#             */
/*   Updated: 2026/05/13 13:52:58 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * "start"/"end" collapse the caret to the block edge. `{ edge, x }` places it on
 * the FIRST ("first") or LAST ("last") visual line at viewport column `x` — the
 * goal-column carried across a block boundary so arrow-key navigation keeps the
 * same column line-to-line through the page (a real text-editor feel), instead
 * of snapping to line start/end.
 */
import { setInlineEditorSelectionOffsets } from "@osionos/markdown-engine/dom";
import { hitTestCaretRange } from "./caretGeometry";

export type CaretEdge = { edge: "first" | "last"; x: number };
/** Text offset in the rendered block, counted the way getInlineEditorSelectionOffsets counts. */
export type CaretOffset = { offset: number };
export type CaretPlacement = "start" | "end" | CaretEdge | CaretOffset;
export const VIRTUAL_BLOCK_FOCUS_EVENT = "osionos:block-focus-request";

/** Collapse an edge-placement to the coarse start/end used by cell/textarea targets. */
function placementEdge(placement: CaretPlacement): "start" | "end" {
  if (placement === "start" || placement === "end") return placement;
  if ("offset" in placement) return placement.offset === 0 ? "start" : "end";
  return placement.edge === "first" ? "start" : "end";
}

function requestVirtualBlockFocus(blockId: string, placement: CaretPlacement) {
  if (typeof document === "undefined") return;
  document.dispatchEvent(
    new CustomEvent(VIRTUAL_BLOCK_FOCUS_EVENT, {
      detail: { blockId, placement },
    }),
  );
}

/**
 * The editor surface (pane) that owns `node`. Block-navigation DOM lookups scope
 * to it so a duplicate block id in ANOTHER mounted pane (split view, or a
 * background tab kept mounted) can never capture the caret — an unscoped
 * `document.querySelector` returns the first match, i.e. the wrong pane. Falls
 * back to the document when there is no `.osionos-page` ancestor.
 */
export function paneRootOf(node: Node | null | undefined): ParentNode {
  return paneOf(node) ?? document;
}

function paneOf(node: Node | Element | null | undefined): ParentNode | null {
  const el = typeof (node as Element | null)?.closest === "function" ? (node as Element) : (node?.parentElement ?? null);
  return el?.closest<HTMLElement>(".osionos-page") ?? null;
}

/**
 * The pane the person acts in, for scoping an imperative focus: the one holding the focused
 * element, else the one holding the selection's anchor, else the document. The focus decides
 * first because pressing a button leaves the selection where it was: on a second new page, the
 * "Click here to start writing" press left it in the first page's tab (kept mounted, hidden), the
 * new line was looked up there and never focused (asap #298). A focus outside any pane, such as a
 * menu drawn in a portal, leaves the decision to the selection.
 */
export function actingPaneRoot(focused: Element | null, anchor: Node | null, fallback: ParentNode = document): ParentNode {
  return paneOf(focused) ?? paneOf(anchor) ?? fallback;
}

/** The pane the person acts in now (actingPaneRoot over the live focus and selection). */
export function selectionPaneRoot(): ParentNode {
  const sel = globalThis.getSelection?.();
  return actingPaneRoot(document.activeElement, sel && sel.rangeCount ? sel.anchorNode : null);
}

function resolveEditableBlock(
  blockId: string,
  placement: CaretPlacement,
  root: ParentNode = document,
): HTMLElement | null {
  const block = root.querySelector(`[data-block-id="${blockId}"]`);
  if (!block) {
    return null;
  }

  const tableCell = resolveTableCell(block as HTMLElement, placementEdge(placement));
  if (tableCell) return tableCell;

  // Priority: contenteditable → textarea → input → direct child button → wrapper
  const editable =
    (block.querySelector("[contenteditable]") as HTMLElement | null) ??
    (block.querySelector("textarea") as HTMLElement | null) ??
    (block.querySelector("input") as HTMLElement | null) ??
    (block.querySelector(":scope > button") as HTMLElement | null) ??
    (block as HTMLElement);

  // Ensure the fallback wrapper element is focusable
  if (editable === block && !block.hasAttribute("tabindex")) {
    (block as HTMLElement).setAttribute("tabindex", "-1");
  }

  return editable;
}

function resolveTableCell(block: HTMLElement, edge: "start" | "end"): HTMLElement | null {
  if (block.dataset.blockType !== "table_block") return null;
  const cellFrames = Array.from(block.querySelectorAll<HTMLElement>("[data-table-cell]"));
  if (cellFrames.length === 0) return null;

  if (edge === "start") return cellFrames[0].querySelector<HTMLElement>("[contenteditable]");

  const lastRowCell = cellFrames.reduce<HTMLElement | null>((candidate, frame) => {
    const address = parseTableCellAddress(frame.dataset.tableCell);
    const candidateAddress = parseTableCellAddress(candidate?.dataset.tableCell);
    if (!address) return candidate;
    if (!candidateAddress || address.rowIndex > candidateAddress.rowIndex) return frame;
    if (address.rowIndex === candidateAddress.rowIndex && address.columnIndex === 0) return frame;
    return candidate;
  }, null);

  return lastRowCell?.querySelector<HTMLElement>("[contenteditable]") ?? null;
}

function parseTableCellAddress(value: string | undefined): { rowIndex: number; columnIndex: number } | null {
  const [row, column] = value?.split(":") ?? [];
  const rowIndex = Number(row);
  const columnIndex = Number(column);
  if (!Number.isInteger(rowIndex) || !Number.isInteger(columnIndex)) return null;
  return { rowIndex, columnIndex };
}

// Place the caret at goal-column `x` on the block's first/last visual line, so
// vertical navigation across blocks keeps the same column. Returns false (→
// caller falls back to start/end) only when the sampled hit-test finds no caret
// position inside the target (see hitTestCaretRange for the sampling strategy).
function placeCaretAtGoalX(target: HTMLElement, placement: CaretEdge, selection: Selection): boolean {
  const range = hitTestCaretRange(target, placement.edge, placement.x);
  if (!range) return false;
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
  return true;
}

function placeCaret(target: HTMLElement, placement: CaretPlacement) {
  const edge = placementEdge(placement);
  // Textarea and input: use selectionStart/selectionEnd
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement) {
    const pos = typeof placement === "object" && "offset" in placement
      ? Math.min(placement.offset, target.value.length)
      : edge === "end" ? target.value.length : 0;
    target.selectionStart = pos;
    target.selectionEnd = pos;
    return;
  }

  // ContentEditable: use Selection API
  if (!target.isContentEditable) return;

  const selection = globalThis.getSelection();
  if (!selection) return;

  if (typeof placement === "object" && "offset" in placement) {
    setInlineEditorSelectionOffsets(target, { start: placement.offset, end: placement.offset });
    return;
  }
  if (typeof placement === "object" && placeCaretAtGoalX(target, placement, selection)) return;

  const range = document.createRange();
  range.selectNodeContents(target);
  range.collapse(edge !== "end");
  selection.removeAllRanges();
  selection.addRange(range);
}

/**
 * Make the live contenteditable authoritative for `blockId` RIGHT NOW, caret at
 * the end of `text`.
 *
 * A markdown-shortcut conversion ("# " -> heading) rewrites the block's content
 * in the store, but that only reaches the DOM on React's NEXT commit. Every
 * keystroke dispatched inside that window lands in the still-marker-bearing node
 * and is read back into the draft — which is how the marker got stranded
 * ("Heading#", "[]Todo item") and, once stranded, broke every later slash command
 * on that block (the text no longer ends with "/"). Writing the node in the SAME
 * tick as the conversion closes the window; the snapshot can never be stale
 * because no keystroke can interleave inside one event handler.
 *
 * Returns false when the block has no contenteditable yet (not rendered, or a
 * void/textarea block) — the caller then falls back to the async focus path.
 */
export function commitEditableBlockText(
  blockId: string,
  text: string,
  root: ParentNode = document,
): boolean {
  const editable = root.querySelector<HTMLElement>(
    `[data-block-id="${blockId}"] [contenteditable="true"]`,
  );
  if (!editable) return false;

  if (editable.textContent !== text) editable.textContent = text;
  placeCaret(editable, "end");
  return true;
}

/**
 * Focus `blockId` only if the caret is NOT already inside it — deferred one frame,
 * so the check sees the post-commit DOM.
 *
 * The unconditional `focusEditableBlock` re-places the caret from a rAF/timeout
 * retry loop. When a conversion REUSES the same contenteditable node (paragraph ->
 * heading), focus was never lost, so that deferred placement fires AFTER the user's
 * next keystrokes and snaps the caret back to offset 0 — the typed text comes out
 * scrambled ("eadingH"). Conversions that genuinely remount the node (paragraph ->
 * code/divider) DO lose focus, and those still get focused here.
 */
export function refocusBlockIfLost(
  blockId: string,
  placement: CaretPlacement = "end",
  root: ParentNode = document,
) {
  requestAnimationFrame(() => {
    const block = root.querySelector(`[data-block-id="${blockId}"]`);
    const active = document.activeElement;
    if (block && active && block.contains(active)) return; // caret is already home — don't stomp it
    focusEditableBlock(blockId, placement, root);
  });
}

/**
 * Outside a kept tab: a pane keeps its recent tabs mounted under an inert wrapper, so a
 * document-wide query can find the hidden Home page's block first and focus nothing.
 */
const LIVE_TAB = ":not([inert] *)";

/**
 * Focus `blockId` and place the caret, as soon as the block is in the DOM.
 *
 * The first attempt is a microtask: a key handler that wrote the store before calling this
 * has its React sync flush queued in an earlier microtask, so the new block is committed by
 * then. A frame or a timer alone is too late — Chrome dispatches a key the user pressed
 * meanwhile before either, and that key landed in the PREVIOUS block
 * (tests/e2e/perf/enterFocus.spec.mjs: 12 of 30 keys misplaced, 2026-10-13). The frame and
 * timer attempts still run for callers that write the store after calling this, but once the
 * caret is placed they only act if focus fell to <body> (the node was replaced): they never
 * move a caret the user has since typed past.
 */
export function focusEditableBlock(
  blockId: string,
  placement: CaretPlacement = "start",
  root: ParentNode = document,
  remainingFrames = 10,
) {
  let requestedVirtualScroll = false;
  let placed = false;
  const retry = () => {
    requestAnimationFrame(focusAttempt);
    globalThis.setTimeout(focusAttempt, 0);
  };
  const focusAttempt = () => {
    if (placed && document.activeElement && document.activeElement !== document.body) return;
    const editable = resolveEditableBlock(blockId, placement, root);
    if (!editable) {
      if (!requestedVirtualScroll) {
        requestedVirtualScroll = true;
        requestVirtualBlockFocus(blockId, placement);
      }
      if (remainingFrames > 0) {
        remainingFrames -= 1;
        retry();
      }
      return;
    }

    // Chrome's focus() centres an off-screen target: each Enter past the bottom
    // edge jumped the page 322 px, caret mid-screen (#329). nearest = one line.
    editable.focus({ preventScroll: true });
    editable.scrollIntoView({ block: "nearest", behavior: "auto" });
    placeCaret(editable, placement);

    if (document.activeElement === editable) {
      placed = true;
    } else if (remainingFrames > 0) {
      remainingFrames -= 1;
      retry();
    }
  };

  // Only when the block is already there: a miss is left to the frame/timer attempts, which
  // own the virtual-scroll request and the retry budget.
  queueMicrotask(() => {
    if (resolveEditableBlock(blockId, placement, root)) focusAttempt();
  });
  retry();
}

/**
 * Focuses the first rendered block editor and places the caret at the start.
 * Returns false when no rendered block is available yet.
 */
export function focusFirstEditableBlock(
  placement: CaretPlacement = "start",
): boolean {
  const firstRenderedBlock = document.querySelector<HTMLElement>(`[data-block-id]${LIVE_TAB}`);
  const blockId = firstRenderedBlock?.dataset.blockId;

  if (!blockId) {
    return false;
  }

  focusEditableBlock(blockId, placement);
  return true;
}

/**
 * Focuses the page editor start position, bootstrapping the empty editor state
 * first when the page has no rendered blocks yet.
 */
export function focusPageEditorStart(
  placement: CaretPlacement = "start",
  remainingFrames = 10,
): boolean {
  if (focusFirstEditableBlock(placement)) {
    return true;
  }

  const emptyEditorTrigger = document.querySelector<HTMLElement>(
    `[data-page-editor-empty-trigger]${LIVE_TAB}`,
  );

  if (!emptyEditorTrigger) {
    return false;
  }

  emptyEditorTrigger.click();

  // The new block can take focus itself before the first frame: placing the caret "at the
  // start" then lands behind keys typed since, and they end up in front of the first one
  // (body "handoff body lineZq " under load, 2026-12-06).
  const retryFocus = () => {
    if (document.activeElement?.matches(`[role="textbox"][aria-multiline="true"]${LIVE_TAB}`)) return;
    if (focusFirstEditableBlock(placement)) {
      return;
    }

    if (remainingFrames <= 0) {
      return;
    }

    remainingFrames -= 1;
    requestAnimationFrame(retryFocus);
  };

  requestAnimationFrame(retryFocus);
  return true;
}
