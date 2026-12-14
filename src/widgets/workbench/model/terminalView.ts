// ASAP Local's terminal is a view the desktop's main process lays over the dock (groot ADR 0097).
// The page holds no shell: through the bridge it can only say where the panel is, or that it is
// hidden (null), and ask for focus once the view is there. This file is the only one that touches
// the bridge; a test pins its callers (TP12, TO6 kept).
import type { CodeTheme } from "@/features/ide/model/codeTheme";
import type { ViewRect } from "@/shared/lib/dom/nativeViewSlot";

type TerminalViewBridge = { placeTerminal?: (rect: ViewRect | null) => void; showTerminal?: () => void; themeTerminal?: (theme: CodeTheme) => void };

const bridge = (): TerminalViewBridge | undefined => (globalThis as { osionosDesktop?: TerminalViewBridge }).osionosDesktop;

export const hasTerminalView = (): boolean => typeof bridge()?.placeTerminal === "function";

let lastSent: string | null | undefined;
let focusWanted = false;
const wakers = new Set<() => void>();

/** Tells the desktop where the terminal goes (CSS pixels of the viewport), or null to hide it. */
export function placeTerminalView(rect: ViewRect | null): void {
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

let themeSent: string | null = null;

/** Paints the view in the app's code theme; a desktop older than the channel keeps its own. Only
 *  a change crosses: the appearance watcher fires on every attribute the root takes. */
export function sendTerminalTheme(theme: CodeTheme): void {
  const desktop = bridge();
  if (!desktop?.themeTerminal) return;
  const key = JSON.stringify(theme);
  if (key === themeSent) return;
  themeSent = key;
  desktop.themeTerminal(theme);
}
