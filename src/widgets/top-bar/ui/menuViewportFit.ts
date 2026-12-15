/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   menuViewportFit.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Where a title-bar menu sits so it stays whole inside the window: the panel
// hangs below its trigger (level 0) or beside its parent row (level 1), and
// either can reach past an edge. Kept apart from React so the placement is
// tested as a plain function, like the pointer menus' contextMenuPlace.

import { MENU_EDGE } from "@/shared/ui/molecules/contextMenuPlace";

/** The gap the panel classes leave between anchor and panel (mt-1 / ml-1 / mr-1). */
export const MENU_ANCHOR_GAP = 4;

export interface MenuBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface MenuFit {
  /** Horizontal shift in px, negative towards the left; applied as margin-left. */
  dx: number;
  /** Vertical shift in px for a submenu, negative upwards; applied as margin-top. */
  dy: number;
  /** The submenu opens to the LEFT of its parent row instead of the right. */
  flipX: boolean;
  /** Cap the panel height and scroll inside it; null keeps the natural height. */
  maxHeight: number | null;
}

const NO_FIT: MenuFit = { dx: 0, dy: 0, flipX: false, maxHeight: null };

/** Shift a box's horizontal overflow back inside the edge, towards whichever side has room. */
function shiftX(box: MenuBox, viewWidth: number): number {
  const right = box.left + box.width;
  if (right > viewWidth - MENU_EDGE) return viewWidth - MENU_EDGE - right;
  if (box.left < MENU_EDGE) return MENU_EDGE - box.left;
  return 0;
}

/**
 * How the panel must move to stay MENU_EDGE inside the window. `anchor` is the
 * trigger's box (level 0) or the parent row's box (level 1), read from the
 * unanimated wrapper so the pop-in's first scaled frame cannot skew it.
 */
export function fitMenuToViewport(box: MenuBox, anchor: MenuBox, view: { width: number; height: number }, level: 0 | 1): MenuFit {
  if (level === 0) {
    const overflowBottom = box.top + box.height - (view.height - MENU_EDGE);
    // A title-bar menu never flips above its trigger (the bar is at the top edge); it scrolls.
    const maxHeight = overflowBottom > 0 ? Math.max(view.height - MENU_EDGE - box.top, 0) : null;
    return { ...NO_FIT, dx: shiftX(box, view.width), maxHeight };
  }
  const right = box.left + box.width;
  const flippedLeft = anchor.left - MENU_ANCHOR_GAP - box.width;
  const flipX = right > view.width - MENU_EDGE && flippedLeft >= MENU_EDGE;
  const placed = flipX ? { ...box, left: flippedLeft } : box;
  const overflowBottom = placed.top + box.height - (view.height - MENU_EDGE);
  const dy = Math.max(MENU_EDGE - placed.top, Math.min(0, -overflowBottom));
  const available = view.height - 2 * MENU_EDGE;
  return { dx: shiftX(placed, view.width), dy, flipX, maxHeight: box.height > available ? available : null };
}

/** The panel's layout box before any fit: anchored below the trigger, or beside the parent row. */
export function anchoredMenuBox(anchor: MenuBox, size: { width: number; height: number }, level: 0 | 1, align: "left" | "right"): MenuBox {
  if (level === 0) {
    return {
      left: align === "right" ? anchor.left + anchor.width - size.width : anchor.left,
      top: anchor.top + anchor.height + MENU_ANCHOR_GAP,
      ...size,
    };
  }
  return { left: anchor.left + anchor.width + MENU_ANCHOR_GAP, top: anchor.top, ...size };
}

// Keep the glass canvas outside the scroller. Its transparent overscan joins the trigger.
export function positionMenu(panel: HTMLElement, parent: HTMLElement, level: 0 | 1, align: "left" | "right"): void {
  const anchor = parent.getBoundingClientRect();
  const list = panel.querySelector(":scope > [data-menu-rows]");
  if (!(list instanceof HTMLElement)) return;
  const height = panel.offsetHeight - list.offsetHeight + list.scrollHeight;
  const box = anchoredMenuBox(anchor, { width: panel.offsetWidth, height }, level, align);
  const view = { width: window.innerWidth, height: window.innerHeight };
  const fit = fitMenuToViewport(box, anchor, view, level);
  const left = fit.flipX ? anchor.left - MENU_ANCHOR_GAP - box.width : box.left;
  panel.style.left = `${left + fit.dx - (level === 0 ? anchor.left : 0)}px`;
  panel.style.top = `${box.top + fit.dy - (level === 0 ? anchor.top : 0)}px`;
  panel.style.maxHeight = fit.maxHeight === null ? "" : `${fit.maxHeight}px`;
}
