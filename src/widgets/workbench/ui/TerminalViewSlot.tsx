// ASAP Local's Terminal tab: an empty box the desktop's terminal view is laid over (groot ADR 0097
// TP12). It reports where it is, at most once per animation frame, and null when it is hidden,
// covered or unmounted, so the native view never sits over something the page drew.
import React from "react";

import { hasTerminalView, onTerminalFocusRequest, placeTerminalView, slotPlacement } from "@/widgets/workbench/model/terminalView";

// Caveat: the slot re-measures on its own resize, a window resize (zoom included), a DOM change
// (childList, or hidden/open toggled), a CSS transition or animation ending, a pointer or key
// release, and a focus request. A move or an overlay driven only by a style change outside those
// is caught at the next of them, not at once; until then the view keeps its last place.
function watchSlot(slot: HTMLElement): () => void {
  let frame = 0;
  const measure = () => {
    frame = 0;
    const { x, y, width, height } = slot.getBoundingClientRect();
    const ownsPoint = (px: number, py: number) => {
      const top = document.elementFromPoint(px, py);
      return top !== null && slot.contains(top);
    };
    placeTerminalView(slotPlacement({ x, y, width, height }, ownsPoint));
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
  const resizes = new ResizeObserver(schedule);
  resizes.observe(slot);
  const mutations = new MutationObserver(schedule);
  mutations.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "open"] });
  const events = ["resize", "transitionend", "animationend", "pointerup", "keyup"] as const;
  for (const name of events) window.addEventListener(name, schedule, true);
  const stopWaking = onTerminalFocusRequest(schedule);
  schedule();
  return () => {
    cancelAnimationFrame(frame);
    resizes.disconnect();
    mutations.disconnect();
    for (const name of events) window.removeEventListener(name, schedule, true);
    stopWaking();
    placeTerminalView(null);
  };
}

export const TerminalViewSlot: React.FC = () => {
  const slotRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => (slotRef.current ? watchSlot(slotRef.current) : undefined), []);
  return (
    <div
      ref={slotRef}
      data-testid="terminal-view-slot"
      className="min-h-0 min-w-0 flex-1 px-3 py-2 font-mono text-xs text-[var(--osio-code-fg-muted)]"
    >
      {hasTerminalView() ? "Starting terminal…" : "This version of the desktop app has no terminal in the panel."}
    </div>
  );
};
