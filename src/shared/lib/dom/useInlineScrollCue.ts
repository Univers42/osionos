import { useLayoutEffect, type RefObject } from "react";

import { revealInline, syncInlineScrollCue } from "./wholeRowScroll";

/**
 * Keeps `ref`'s horizontal fade cue current and brings `activeSelector`'s match into
 * view whenever `revealKey` changes, so the active tab of a crowded strip is never
 * the one left clipped.
 */
export function useInlineScrollCue(ref: RefObject<HTMLElement | null>, revealKey: unknown, activeSelector: string) {
  useLayoutEffect(() => {
    const region = ref.current;
    if (!region) return;
    const active = region.querySelector<HTMLElement>(activeSelector);
    if (active) revealInline(region, active);
    syncInlineScrollCue(region);
    const sync = () => syncInlineScrollCue(region);
    const resize = new ResizeObserver(sync);
    resize.observe(region);
    region.addEventListener("scroll", sync, { passive: true });
    return () => {
      resize.disconnect();
      region.removeEventListener("scroll", sync);
    };
  }, [ref, revealKey, activeSelector]);
}
