/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   nativeViewSlot.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */
// A native view the desktop's main process lays over a DOM placeholder (the terminal, groot ADR
// 0097; the web tab, ADR 0111 BD12). The native view draws above every DOM element (spike U4), so
// anything the page draws over the slot (palette, menu, dialog, backdrop, toast) would be hidden
// under it: the view hides instead. This is the one occlusion detector both views share.
export type ViewRect = { x: number; y: number; width: number; height: number };

// The hit at a sample point belongs to the slot when it is the slot, inside it, or one of its
// ancestors: an ancestor answers where the slot is clipped (the dock's rounded corner, seen live
// on Linux 2026-12-12), and an overlay is never an ancestor of what it covers.
// Caveat: the view is a square, so at a clipped corner it draws over the rounding.
interface HitNode { contains(other: HitNode | null): boolean }
export function slotOwnsHit(slot: HitNode, top: HitNode | null): boolean {
  return top !== null && (slot.contains(top) || top.contains(slot));
}

// A real mouse click lands on the native view wherever its rect is, not only at a sample point:
// on the owner's Mac (0.6.81) a panel overlapping the slot between samples kept every click for
// the terminal while keys still reached the page. So an open floating layer hides the view on
// any overlap of at least a pixel on both axes, judged by its rect alone.
function layerOverlaps(rect: ViewRect, layer: ViewRect): boolean {
  return Math.min(rect.x + rect.width, layer.x + layer.width) - Math.max(rect.x, layer.x) >= 1
    && Math.min(rect.y + rect.height, layer.y + layer.height) - Math.max(rect.y, layer.y) >= 1;
}

// `ownsPoint` says whether the slot is the topmost element at a viewport point; `layers` are the
// open floating layers' rects.
// Caveat: nine samples (corners inset 4 px, edge midpoints, centre) still decide for anything the
// layer selector misses: a small overlay between them stays under the view. A matched layer is
// judged by its rect alone, so one painted under the slot or fully transparent still hides it.
const INSET = 4;
export function slotPlacement(rect: ViewRect, ownsPoint: (x: number, y: number) => boolean, layers: readonly ViewRect[] = []): ViewRect | null {
  if (rect.width <= 2 * INSET || rect.height <= 2 * INSET) return null;
  if (layers.some((layer) => layerOverlaps(rect, layer))) return null;
  const xs = [rect.x + INSET, rect.x + rect.width / 2, rect.x + rect.width - INSET];
  const ys = [rect.y + INSET, rect.y + rect.height / 2, rect.y + rect.height - INSET];
  for (const x of xs) for (const y of ys) if (!ownsPoint(x, y)) return null;
  return rect;
}

// The floating layers the page draws over the slot: menus, listboxes, dialogs, tooltips, toasts
// (a status that announces itself with aria-live), the glass popup and the one-bar launcher panel.
const FLOATING_LAYERS = '[role="menu"],[role="listbox"],[role="dialog"],[role="tooltip"],[role="status"][aria-live],[data-glass-popup],.osio-launcher-panel';

function openLayerRects(slot: HTMLElement): ViewRect[] {
  const rects: ViewRect[] = [];
  for (const layer of document.querySelectorAll<HTMLElement>(FLOATING_LAYERS)) {
    // A layer inside the slot is its own content; one around it is its frame, not an overlay.
    if (slot.contains(layer) || layer.contains(slot)) continue;
    const { x, y, width, height } = layer.getBoundingClientRect();
    if (width > 0 && height > 0) rects.push({ x, y, width, height });
  }
  return rects;
}

const EVENTS = ["resize", "transitionend", "animationend", "pointerup", "keyup"] as const;

/** Reports the slot's place to `send` at most once per animation frame, null while it is covered
 *  or empty, and null once the returned stop runs. `wake` adds a caller's own re-measure trigger.
 *  Caveat: the slot re-measures on its own resize, a window resize (zoom included), a DOM change
 *  (childList, or hidden/open/inert toggled: the grid hides a kept tab with inert and a style,
 *  never hidden, so a tab switch made from code is seen), a CSS transition or animation ending,
 *  a pointer or key release, and a wake. A move or an overlay driven only by a style change
 *  outside those is caught at the next of them, not at once; until then the view keeps its last
 *  place. */
export function watchNativeViewSlot(
  slot: HTMLElement,
  send: (rect: ViewRect | null) => void,
  wake?: (schedule: () => void) => () => void,
): () => void {
  let frame = 0;
  const measure = () => {
    frame = 0;
    const { x, y, width, height } = slot.getBoundingClientRect();
    const ownsPoint = (px: number, py: number) => slotOwnsHit(slot, document.elementFromPoint(px, py));
    send(slotPlacement({ x, y, width, height }, ownsPoint, openLayerRects(slot)));
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
  const resizes = new ResizeObserver(schedule);
  resizes.observe(slot);
  const mutations = new MutationObserver(schedule);
  mutations.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "open", "inert"] });
  for (const name of EVENTS) window.addEventListener(name, schedule, true);
  const stopWaking = wake?.(schedule);
  schedule();
  return () => {
    cancelAnimationFrame(frame);
    resizes.disconnect();
    mutations.disconnect();
    for (const name of EVENTS) window.removeEventListener(name, schedule, true);
    stopWaking?.();
    send(null);
  };
}
