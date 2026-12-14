// ASAP Local's Terminal tab: an empty box the desktop's terminal view is laid over (groot ADR 0097
// TP12). It reports where it is, at most once per animation frame, and null when it is hidden,
// covered or unmounted, so the native view never sits over something the page drew.
import React from "react";

import { watchNativeViewSlot } from "@/shared/lib/dom/nativeViewSlot";
import { dockTheme } from "@/features/ide/ui/dockColors";
import { watchAppearance } from "@/features/ide/ui/watchAppearance";
import { hasTerminalView, onTerminalFocusRequest, placeTerminalView, sendTerminalTheme } from "@/widgets/workbench/model/terminalView";

const watchSlot = (slot: HTMLElement) => watchNativeViewSlot(slot, (rect) => placeTerminalView(rect), onTerminalFocusRequest);

// The view is another page in main's hands: it takes the app's theme only from here, now and on
// every change, so a theme picked in Settings repaints the running shells.
function themeFromSlot(slot: HTMLElement): () => void {
  const send = () => { const theme = dockTheme(slot); if (theme) sendTerminalTheme(theme); };
  send();
  return watchAppearance(slot, send);
}

export const TerminalViewSlot: React.FC = () => {
  const slotRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => (slotRef.current ? watchSlot(slotRef.current) : undefined), []);
  React.useEffect(() => (slotRef.current ? themeFromSlot(slotRef.current) : undefined), []);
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
