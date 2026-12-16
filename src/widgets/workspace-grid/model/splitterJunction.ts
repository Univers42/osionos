/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   splitterJunction.ts                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 23:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 23:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/** A pane divider's box in viewport pixels. `direction` is its split's, so "row" is an upright
 *  bar; `group` names the split it belongs to. */
export interface DividerBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
  direction: "row" | "column";
  group: number;
}

interface Point {
  x: number;
  y: number;
}

/** How far outside a divider's box the pointer still counts as on its crossing.
 *  Caveat: two flat dividers up to this far apart in height count as one line and move together
 *  (keeping their offset), even when only one was meant; grab the divider away from the crossing
 *  to move it alone. */
export const JUNCTION_REACH_PX = 10;

const holds = (box: DividerBox, point: Point, reach: number) =>
  point.x >= box.left - reach && point.x <= box.right + reach && point.y >= box.top - reach && point.y <= box.bottom + reach;

/** Where the divider's centre line lies, on the axis it moves along. */
const centreLine = (box: DividerBox) => (box.direction === "row" ? (box.left + box.right) / 2 : (box.top + box.bottom) / 2);

const offLine = (box: DividerBox, point: Point) => Math.abs((box.direction === "row" ? point.x : point.y) - centreLine(box));

/** One divider per split, the one whose line is nearest the pointer: two dividers of one split
 *  share its sizes, so they can never be dragged together. */
function nearestPerGroup(candidates: readonly number[], boxes: readonly DividerBox[], point: Point): number[] {
  const nearest = new Map<number, number>();
  for (const index of candidates) {
    const held = nearest.get(boxes[index].group);
    if (held === undefined || offLine(boxes[index], point) < offLine(boxes[held], point)) nearest.set(boxes[index].group, index);
  }
  return [...nearest.values()].sort((a, b) => a - b);
}

/**
 * The dividers one pointer drags from `point`, as indices into `boxes`, the grabbed one first:
 * every divider that crosses it there, and (the middle of a 2×2) the divider that continues it
 * on the far side of the crossing. Away from a crossing the grabbed divider moves alone.
 */
export function junctionMembers(point: Point, grabbed: number, boxes: readonly DividerBox[], reach = JUNCTION_REACH_PX): number[] {
  const own = boxes[grabbed];
  const near = boxes.map((_, index) => index).filter((index) => index !== grabbed && holds(boxes[index], point, reach));
  const crossing = nearestPerGroup(near.filter((index) => boxes[index].direction !== own.direction), boxes, point);
  if (crossing.length === 0) return [grabbed];
  const continues = (index: number) =>
    boxes[index].direction === own.direction && boxes[index].group !== own.group && Math.abs(centreLine(boxes[index]) - centreLine(own)) <= reach;
  return [grabbed, ...crossing, ...nearestPerGroup(near.filter(continues), boxes, point)];
}

/** Which end of a divider touches the crossing at `point`, or null when it runs through it. */
export function endAtCrossing(box: DividerBox, point: Point, reach = JUNCTION_REACH_PX): "start" | "end" | null {
  const [from, to, at] = box.direction === "row" ? [box.top, box.bottom, point.y] : [box.left, box.right, point.x];
  if (at <= from + reach) return "start";
  return at >= to - reach ? "end" : null;
}
