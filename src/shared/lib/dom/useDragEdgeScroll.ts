import { useEffect, useMemo } from "react";

import { createDragEdgeScroll } from "./dragEdgeScroll";

/** Spread onto an area so a drag held near its scroller's edge scrolls it (see dragEdgeScroll). */
export function useDragEdgeScroll() {
  const handlers = useMemo(() => createDragEdgeScroll(), []);
  useEffect(() => handlers.onDragEndCapture, [handlers]);
  return handlers;
}
