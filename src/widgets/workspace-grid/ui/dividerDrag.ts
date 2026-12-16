/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   dividerDrag.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 23:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 23:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { movedSizes } from "../model/dividerSizes";
import { findSplit } from "../model/layoutTree";
import { useWorkspaceLayout } from "../model/workspaceLayout";
import { clearJunctionMarks } from "./junctionMark";

// One pointer dragging one pane divider, or every divider of a crossing. The frame path is
// DOM-only: a pointer move records the sizes each split should have, and one animation frame
// writes flexBasis onto the cells beside each divider. The store (its tree clone, the React
// render, the save) is touched once, when the drag ends.
// One governor paces every divider of the drag, so the dividers of a crossing are always written
// in the same frame. Each write makes the panes lay out again; when that blows the frame budget
// (dashboards, databases) the gap between writes doubles, so the pointer stays responsive at the
// fastest rate the content can afford. Light panes converge to a write every frame.
// Caveat: the governor reads the cost of a write as the time to the next frame, so a frame made
// late by anything else (a busy tab, the system) also widens the gap, for a few frames.

interface Member {
  divider: HTMLElement;
  splitId: string;
  index: number;
  upright: boolean;
  span: number;
  start: readonly number[];
  pending: number[] | null;
}

interface Drag {
  grabbed: HTMLElement;
  pointerId: number;
  from: { x: number; y: number };
  members: Member[];
  frame: number;
  lastWrite: number;
  lastTick: number;
  minGap: number;
  costPending: boolean;
  dirty: boolean;
}

const SLOW_FRAME_MS = 34;
const WIDEST_GAP_MS = 250;
const END_EVENTS = ["pointerup", "pointercancel", "lostpointercapture"] as const;

let drag: Drag | null = null;

const sizesOf = (splitId: string) => findSplit(useWorkspaceLayout.getState().root, splitId)?.sizes ?? null;

/** What the drag needs to know of one divider, read from its element and the store as they are now. */
function memberOf(divider: HTMLElement): Member | null {
  const splitId = divider.dataset.splitId ?? "";
  const index = Number(divider.dataset.dividerIndex);
  const start = sizesOf(splitId);
  const split = divider.parentElement;
  if (!start || !split || !(index >= 0 && index + 1 < start.length)) return null;
  const upright = divider.dataset.paneSplitter === "row";
  return { divider, splitId, index, upright, span: upright ? split.clientWidth : split.clientHeight, start: [...start], pending: null };
}

function writeCells(member: Member, sizes: readonly number[]): void {
  const before = member.divider.previousElementSibling;
  const after = member.divider.nextElementSibling;
  if (before instanceof HTMLElement) before.style.flexBasis = `${sizes[member.index]}%`;
  if (after instanceof HTMLElement) after.style.flexBasis = `${sizes[member.index + 1]}%`;
}

function tick(now: number): void {
  const live = drag;
  if (!live) return;
  if (live.costPending) {
    // The first frame after a write carries the cost of its layout.
    live.minGap = now - live.lastTick > SLOW_FRAME_MS ? Math.min(WIDEST_GAP_MS, live.minGap * 2 + 16) : Math.max(0, live.minGap / 2 - 4);
    live.costPending = false;
  }
  if (live.dirty && (live.lastWrite < 0 || now - live.lastWrite >= live.minGap)) {
    for (const member of live.members) if (member.pending && member.divider.isConnected) writeCells(member, member.pending);
    live.dirty = false;
    live.lastWrite = now;
    live.costPending = true;
  }
  live.lastTick = now;
  live.frame = requestAnimationFrame(tick);
}

function onMove(event: PointerEvent): void {
  const live = drag;
  if (!live) return;
  for (const member of live.members) {
    if (member.span <= 0) continue;
    const moved = member.upright ? event.clientX - live.from.x : event.clientY - live.from.y;
    const sizes = movedSizes(member.start, member.index, (moved / member.span) * 100);
    if (sizes) member.pending = sizes;
  }
  live.dirty = true;
  if (!live.frame) live.frame = requestAnimationFrame(tick);
}

/** The one way a drag ends: release, cancel and a lost capture all come here, and a second call
 *  finds nothing to do. Saves every split the drag moved, once. */
function endDrag(): void {
  const live = drag;
  if (!live) return;
  drag = null;
  if (live.frame) cancelAnimationFrame(live.frame);
  live.grabbed.removeEventListener("pointermove", onMove);
  for (const name of END_EVENTS) live.grabbed.removeEventListener(name, endDrag);
  if (live.grabbed.hasPointerCapture(live.pointerId)) live.grabbed.releasePointerCapture(live.pointerId);
  document.body.style.removeProperty("cursor");
  document.body.style.removeProperty("user-select");
  delete document.body.dataset.paneResizing;
  clearJunctionMarks();
  const moved = live.members.filter((member) => member.pending && member.divider.isConnected);
  useWorkspaceLayout.getState().resize(moved.map((member) => ({ splitId: member.splitId, sizes: member.pending ?? member.start })));
  // A split that changed under the drag refused its sizes: its cells go back to what was kept.
  for (const member of moved) {
    const kept = sizesOf(member.splitId);
    if (kept && member.index + 1 < kept.length) writeCells(member, kept);
  }
}

export const isDividerDragging = () => drag !== null;

/** Ends the drag in progress when `divider` is one of its dividers (it is leaving the page). */
export function endDividerDragOf(divider: HTMLElement): void {
  if (drag?.members.some((member) => member.divider === divider)) endDrag();
}

/** Starts dragging `dividers` (the grabbed one first) from the pointer that pressed on it. */
export function beginDividerDrag(dividers: readonly HTMLElement[], event: PointerEvent): void {
  const grabbed = dividers[0];
  const members = dividers.map(memberOf).filter((member) => member !== null);
  if (drag || !grabbed || members.length === 0) return;
  drag = {
    grabbed, pointerId: event.pointerId, from: { x: event.clientX, y: event.clientY }, members,
    frame: 0, lastWrite: -1, lastTick: 0, minGap: 0, costPending: false, dirty: false,
  };
  grabbed.setPointerCapture(event.pointerId);
  grabbed.addEventListener("pointermove", onMove);
  for (const name of END_EVENTS) grabbed.addEventListener(name, endDrag);
  const upright = members[0].upright ? "col-resize" : "row-resize";
  document.body.style.cursor = members.length > 1 ? "move" : upright;
  document.body.style.userSelect = "none";
  // Flags the drag for CSS: off-screen layout cells skip layout entirely (content-visibility)
  // while panes are being reshaped, which is where most of a heavy dashboard's reflow cost lives.
  document.body.dataset.paneResizing = "true";
}
