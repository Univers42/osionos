/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   junctionMark.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 23:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 23:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { endAtCrossing, junctionMembers, type DividerBox } from "../model/splitterJunction";

// The grid every pane divider lives in (WorkspaceGrid); dividers elsewhere, the dock's, never join.
const GRID = "[data-osio-pane-grid]";
const DIVIDER = "[data-pane-splitter]";

interface Point {
  x: number;
  y: number;
}

function boxesOf(dividers: readonly HTMLElement[]): DividerBox[] {
  const groups = new Map<Element | null, number>();
  return dividers.map((divider) => {
    const split = divider.parentElement;
    if (!groups.has(split)) groups.set(split, groups.size);
    const { left, top, right, bottom } = divider.getBoundingClientRect();
    return { left, top, right, bottom, direction: divider.dataset.paneSplitter === "row" ? "row" : "column", group: groups.get(split) ?? 0 };
  });
}

/** The dividers a pointer at `point` on `grabbed` drags: `grabbed` first, then every divider that
 *  meets it there. */
export function dividersAt(grabbed: HTMLElement, point: Point): HTMLElement[] {
  const grid = grabbed.closest(GRID);
  if (!grid) return [grabbed];
  const dividers = [...grid.querySelectorAll<HTMLElement>(DIVIDER)];
  return junctionMembers(point, dividers.indexOf(grabbed), boxesOf(dividers)).map((index) => dividers[index]);
}

let marked: HTMLElement[] = [];
let queued: { divider: HTMLElement; point: Point } | null = null;
let frame = 0;

/** Takes every crossing mark off, and drops a lookup still waiting for its frame. */
export function clearJunctionMarks(): void {
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  queued = null;
  for (const divider of marked) {
    delete divider.dataset.junction;
    delete divider.dataset.junctionBead;
  }
  marked = [];
}

/** Marks the dividers of one crossing: both seams light, and the divider that ends there shows
 *  the bead on that end. Fewer than two dividers is no crossing and marks nothing. */
export function markJunction(members: readonly HTMLElement[]): void {
  clearJunctionMarks();
  if (members.length < 2) return;
  const boxes = boxesOf(members);
  const upright = boxes.find((box) => box.direction === "row");
  const flat = boxes.find((box) => box.direction === "column");
  if (!upright || !flat) return;
  const crossing = { x: (upright.left + upright.right) / 2, y: (flat.top + flat.bottom) / 2 };
  marked = [...members];
  let beadShown = false;
  members.forEach((divider, index) => {
    divider.dataset.junction = "";
    const end = beadShown ? null : endAtCrossing(boxes[index], crossing);
    if (!end) return;
    divider.dataset.junctionBead = end;
    beadShown = true;
  });
}

/** Marks the crossing under a resting pointer, at most once a frame however many moves arrive. */
export function markJunctionAt(divider: HTMLElement, point: Point): void {
  queued = { divider, point };
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    const last = queued;
    queued = null;
    if (last?.divider.isConnected) markJunction(dividersAt(last.divider, last.point));
  });
}
