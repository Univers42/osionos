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
export interface HitNode { contains(other: HitNode | null): boolean }
export interface PortalNode extends HitNode {
  id?: string;
  children?: Iterable<PortalNode>;
  getBoundingClientRect(): ViewRect;
}
export interface ParentLike { children?: Iterable<PortalNode> }

export function slotOwnsHit(slot: HitNode, top: HitNode | null): boolean {
  return top !== null && (slot.contains(top) || top.contains(slot));
}

export function samePlacement(a: ViewRect | null, b: ViewRect | null): boolean {
  if (a === b) return true;
  if (a === null || b === null) return false;
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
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
// Caveat: a positioned element inside #root with no marker and no floating-layer role still is
// not seen; per-frame cost is one rect read per portal element.
const STRICT_LAYERS = `${FLOATING_LAYERS},[data-covers-native-views]`;

/** Collects non-empty rects of every element under a direct child of `body` other than `#root`
 *  (React portals), skipping the slot, anything inside it, and its ancestors. */
export function portalLayerRects(body: ParentLike, slot: HitNode, rootId = "root"): ViewRect[] {
  const rects: ViewRect[] = [];
  const stack: PortalNode[] = [];
  for (const child of body.children ?? []) {
    if (child.id !== rootId) stack.push(child);
  }
  while (stack.length > 0) {
    const node = stack.pop();
    if (!node || slot.contains(node)) continue;
    if (!node.contains(slot)) {
      const { x, y, width, height } = node.getBoundingClientRect();
      if (width > 0 && height > 0) rects.push({ x, y, width, height });
    }
    if (node.children) for (const child of node.children) stack.push(child);
  }
  return rects;
}

// A pane under #root is neither in a portal nor around one, so its walk does not depend on the
// pane: one walk per frame (keyed by the frame's timestamp) or per focus move (keyed by the event)
// serves every program pane. Walked once each, four panes over a 500-node menu cost 2.6 ms p95
// per frame (tests/e2e/functional/nativeViewSlotCost.spec.mjs).
// Caveat: a portal that another frame callback or focus listener changes between two panes'
// measures is seen by the later panes one frame late.
let sharedWalk: { key: unknown; rects: ViewRect[] } | null = null;

function portalRectsFor(slot: HTMLElement, key: unknown): ViewRect[] {
  if (key === undefined || document.getElementById("root")?.contains(slot) !== true) return portalLayerRects(document.body, slot);
  if (sharedWalk?.key !== key) sharedWalk = { key, rects: portalLayerRects(document.body, slot) };
  return sharedWalk.rects;
}

function openLayerRects(slot: HTMLElement, strict: boolean, key: unknown): ViewRect[] {
  const rects: ViewRect[] = [];
  const selector = strict ? STRICT_LAYERS : FLOATING_LAYERS;
  for (const layer of document.querySelectorAll<HTMLElement>(selector)) {
    // A layer inside the slot is its own content; one around it is its frame, not an overlay.
    if (slot.contains(layer) || layer.contains(slot)) continue;
    const { x, y, width, height } = layer.getBoundingClientRect();
    if (width > 0 && height > 0) rects.push({ x, y, width, height });
  }
  if (strict) rects.push(...portalRectsFor(slot, key));
  return rects;
}

// PP7(d): a program holds the keyboard once the owner clicks it, so before an ASAP dialog, prompt,
// launcher or secret field takes the focus, a strict (program) pane hides wherever it sits; an
// overlap alone would leave keys typed into a dialog beside the pane going to the program.
// Caveat: a non-modal panel marked role="dialog" (a picker) also hides every program pane, even
// far from it; a focus taker drawn with no dialog role, aria-modal or launcher class is not seen.
const FOCUS_TAKERS = '[role="dialog"],[role="alertdialog"],[aria-modal="true"],.osio-launcher-panel';
const SECRET_FIELD = 'input[type="password"]';

function focusTakerOpen(slot: HTMLElement): boolean {
  const active = document.activeElement;
  if (active && !slot.contains(active) && active.matches(SECRET_FIELD)) return true;
  for (const taker of document.querySelectorAll<HTMLElement>(FOCUS_TAKERS)) {
    if (slot.contains(taker) || taker.contains(slot)) continue;
    const { width, height } = taker.getBoundingClientRect();
    if (width > 0 && height > 0) return true;
  }
  return false;
}

const EVENTS = ["resize", "transitionend", "animationend", "pointerup", "keyup"] as const;

/** Reports the slot's place to `send` at most once per animation frame, null while it is covered
 *  or empty, and null once the returned stop runs. `wake` adds a caller's own re-measure trigger.
 *  Caveat: the slot re-measures on its own resize, a window resize (zoom included), a DOM change
 *  (childList, or hidden/open/inert toggled: the grid hides a kept tab with inert and a style,
 *  never hidden, so a tab switch made from code is seen), a CSS transition or animation ending,
 *  a pointer or key release, and a wake. A move or an overlay driven only by a style change
 *  outside those is caught at the next of them, not at once; until then the view keeps its last
 *  place. `strict` (a program pane) re-measures every frame instead, so a sliver or a style-only
 *  move hides it within one frame (PP9), hides it while a focus taker is open, and re-measures at
 *  once when the focus moves. */
export function watchNativeViewSlot(
  slot: HTMLElement,
  send: (rect: ViewRect | null) => void,
  wake?: (schedule: () => void) => () => void,
  { strict = false }: { strict?: boolean } = {},
): () => void {
  let frame = 0;
  let stopped = false;
  let last: ViewRect | null | undefined;
  const schedule = () => { if (!stopped && !frame) frame = requestAnimationFrame(measure); };
  // `key`: the frame's timestamp or the focus event, shared by every pane measuring for it.
  const measure = (key?: unknown) => {
    frame = 0;
    if (stopped) return;
    const { x, y, width, height } = slot.getBoundingClientRect();
    const ownsPoint = (px: number, py: number) => slotOwnsHit(slot, document.elementFromPoint(px, py));
    const next = strict && focusTakerOpen(slot) ? null : slotPlacement({ x, y, width, height }, ownsPoint, openLayerRects(slot, strict, key));
    if (!strict || last === undefined || !samePlacement(last, next)) {
      last = next;
      send(next);
    }
    if (strict) schedule();
  };
  const resizes = new ResizeObserver(schedule);
  resizes.observe(slot);
  const mutations = new MutationObserver(schedule);
  mutations.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "open", "inert"] });
  // A focus move is measured as it happens, not at the next frame: the pane hides before a key can follow it.
  const measureNow = (event: Event) => { cancelAnimationFrame(frame); measure(event); };
  for (const name of EVENTS) window.addEventListener(name, schedule, true);
  if (strict) window.addEventListener("focusin", measureNow, true);
  const stopWaking = wake?.(schedule);
  schedule();
  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
    resizes.disconnect();
    mutations.disconnect();
    for (const name of EVENTS) window.removeEventListener(name, schedule, true);
    if (strict) window.removeEventListener("focusin", measureNow, true);
    stopWaking?.();
    sharedWalk = null;
    send(null);
  };
}
