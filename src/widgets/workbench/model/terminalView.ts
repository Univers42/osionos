// ASAP Local's terminal is a view the desktop's main process lays over the dock (groot ADR 0097).
// The page holds no shell: through the bridge it can only say where the panel is, or that it is
// hidden (null), and ask for focus once the view is there. This file is the only one that touches
// the bridge; a test pins its callers (TP12, TO6 kept).
export type TerminalRect = { x: number; y: number; width: number; height: number };
type TerminalViewBridge = { placeTerminal?: (rect: TerminalRect | null) => void; showTerminal?: () => void };

const bridge = (): TerminalViewBridge | undefined => (globalThis as { osionosDesktop?: TerminalViewBridge }).osionosDesktop;

export const hasTerminalView = (): boolean => typeof bridge()?.placeTerminal === "function";

let lastSent: string | null | undefined;
let focusWanted = false;
const wakers = new Set<() => void>();

/** Tells the desktop where the terminal goes (CSS pixels of the viewport), or null to hide it. */
export function placeTerminalView(rect: TerminalRect | null): void {
  const desktop = bridge();
  if (!desktop?.placeTerminal) return;
  const key = rect && `${rect.x},${rect.y},${rect.width},${rect.height}`;
  if (key !== lastSent) {
    lastSent = key;
    desktop.placeTerminal(rect);
  }
  // WHY after the place: main ignores a show while the view is hidden, and IPC keeps this order.
  if (rect && focusWanted) {
    focusWanted = false;
    desktop.showTerminal?.();
  }
}

/** The owner clicked something that means "the terminal": focus it as soon as it has a place. */
export function requestTerminalFocus(): void {
  if (!hasTerminalView()) return;
  focusWanted = true;
  for (const wake of wakers) wake();
}

/** The placeholder re-measures when a focus request arrives. Returns the unsubscribe. */
export function onTerminalFocusRequest(wake: () => void): () => void {
  wakers.add(wake);
  return () => { wakers.delete(wake); };
}

// The native view draws above every DOM element (spike U4), so anything the page draws over the
// slot (palette, menu, dialog, backdrop, toast) would be hidden under the shell: the view hides
// instead. `ownsPoint` says whether the slot is the topmost element at a viewport point.
// Caveat: nine samples (corners inset 4 px, edge midpoints, centre). An overlay smaller than the
// gaps between them, or one with pointer-events: none (a tooltip), is not seen and stays under
// the view.

// The hit at a sample point belongs to the slot when it is the slot, inside it, or one of its
// ancestors: an ancestor answers where the slot is clipped (the dock's rounded corner, seen live
// on Linux 2026-12-12), and an overlay is never an ancestor of what it covers.
// Caveat: the view is a square, so at a clipped corner it draws over the dock's rounding.
interface HitNode { contains(other: HitNode | null): boolean }
export function slotOwnsHit(slot: HitNode, top: HitNode | null): boolean {
  return top !== null && (slot.contains(top) || top.contains(slot));
}
const INSET = 4;
export function slotPlacement(rect: TerminalRect, ownsPoint: (x: number, y: number) => boolean): TerminalRect | null {
  if (rect.width <= 2 * INSET || rect.height <= 2 * INSET) return null;
  const xs = [rect.x + INSET, rect.x + rect.width / 2, rect.x + rect.width - INSET];
  const ys = [rect.y + INSET, rect.y + rect.height / 2, rect.y + rect.height - INSET];
  for (const x of xs) for (const y of ys) if (!ownsPoint(x, y)) return null;
  return rect;
}
