import { createVerticalAutoScroller, type AutoScrollZone } from "./verticalAutoScroller";

// A native drag held at a scroller's edge does not scroll it inside the desktop's frames
// (measured: 8 s at 6 px from a tree's bottom edge, scrollTop stayed 0), so a row below the
// fold could not be reached. VS Code's tree scrolls within ~24 px of its edge; so does this.
const TREE_EDGE_ZONE: AutoScrollZone = { zonePx: 24, maxSpeed: 16 };

function scrollerAround(start: Element | null): HTMLElement | null {
  for (let at = start; at; at = at.parentElement) {
    const { overflowY } = getComputedStyle(at);
    if ((overflowY === "auto" || overflowY === "scroll") && at.scrollHeight > at.clientHeight) return at as HTMLElement;
  }
  return null;
}

type DragPoint = Pick<DragEvent, "target" | "clientY">;
type DragExit = Pick<DragEvent, "currentTarget" | "relatedTarget">;

/** Handlers for an area whose nearest scroller should follow a drag held near its top or
 *  bottom edge. Scrolling stops on drop, dragend, or when the drag leaves the area. */
export function createDragEdgeScroll(zone: AutoScrollZone = TREE_EDGE_ZONE) {
  let current: { scroller: HTMLElement; auto: ReturnType<typeof createVerticalAutoScroller> } | null = null;
  const stop = () => {
    current?.auto.stop();
    current = null;
  };
  return {
    onDragOverCapture(event: DragPoint) {
      const scroller = scrollerAround(event.target as Element | null);
      if (current && current.scroller !== scroller) stop();
      if (!scroller) return;
      current ??= { scroller, auto: createVerticalAutoScroller(scroller, zone) };
      current.auto.update(event.clientY);
    },
    onDragLeave(event: DragExit) {
      const area = event.currentTarget as Node | null;
      if (!area?.contains(event.relatedTarget as Node | null)) stop();
    },
    onDropCapture: stop,
    onDragEndCapture: stop,
  };
}
