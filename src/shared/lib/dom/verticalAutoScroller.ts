/** How close to an edge the pointer must be, and the speed reached at the edge (px a frame). */
export interface AutoScrollZone {
  zonePx: number;
  maxSpeed: number;
}

const BLOCK_EDITOR_ZONE: AutoScrollZone = { zonePx: 72, maxSpeed: 28 };

/** Scroll speed for a pointer `pointer` px below the top of an area `end` px tall: negative
 *  near the top, positive near the bottom, zero between, growing linearly toward the edge. */
export function autoScrollSpeed(pointer: number, end: number, zone: AutoScrollZone = BLOCK_EDITOR_ZONE): number {
  const { zonePx, maxSpeed } = zone;
  if (pointer < zonePx) return -Math.ceil(Math.min(1, (zonePx - pointer) / zonePx) * maxSpeed);
  if (pointer > end - zonePx) return Math.ceil(Math.min(1, (pointer - (end - zonePx)) / zonePx) * maxSpeed);
  return 0;
}

/** Auto-scroll while dragging near the vertical edges of `container` (the window by default).
 *  One object serves one drag: after `stop()` it never scrolls again. */
export function createVerticalAutoScroller(
  container: HTMLElement | null = null,
  zone: AutoScrollZone = BLOCK_EDITOR_ZONE,
): { update: (clientY: number) => void; stop: () => void } {
  let pointerY = 0;
  let frame = 0;
  let active = true;

  const tick = () => {
    frame = 0;
    if (!active) return;
    const top = container?.getBoundingClientRect().top ?? 0;
    const height = container?.clientHeight ?? document.documentElement.clientHeight;
    const speed = autoScrollSpeed(pointerY - top, height, zone);
    if (!speed) return;
    (container ?? globalThis).scrollBy(0, speed);
    frame = requestAnimationFrame(tick);
  };

  return {
    update(clientY: number) {
      pointerY = clientY;
      if (active && !frame) frame = requestAnimationFrame(tick);
    },
    stop() {
      active = false;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    },
  };
}
