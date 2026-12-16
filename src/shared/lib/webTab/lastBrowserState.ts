// The last state each web tab's view reported (ADR 0111). The view outlives its pane: moving a
// tab to another pane or splitting remounts the pane while main's view stays live, and the
// bridge has no state getter. A remounted pane starts from this entry, so it shows the page
// rather than Load, and pressing Load can no longer reload a page that is already there.
// Caveat: an entry is dropped only by the backend's close. A report main sends after close
// adds the entry back and it stays for the life of the page (one small object per such tab).
import { useSyncExternalStore } from "react";

import type { BrowserBackend, BrowserState } from "./browserBackend";

const lastStates = new Map<string, BrowserState>();
// Listeners by tab: a report wakes the readers of that tab only, however many tiles are drawn.
const watchers = new Map<string, Set<() => void>>();

/** What a frozen view's tab and tile say (ruling apps-os AO37). */
export const PAUSED_LABEL = "Paused, no updates";

export function watchBrowserState(tabId: string, listener: () => void): () => void {
  const set = watchers.get(tabId) ?? new Set();
  watchers.set(tabId, set.add(listener));
  return () => {
    set.delete(listener);
    if (set.size === 0 && watchers.get(tabId) === set) watchers.delete(tabId);
  };
}

const tell = (tabId: string) => watchers.get(tabId)?.forEach((listener) => listener());

/** Whether main froze the tab's view: it keeps its page and stops running until it is shown. */
export const isBrowserPaused = (tabId: string): boolean => lastStates.get(tabId)?.paused === true;

export function useBrowserPaused(tabId: string): boolean {
  const read = () => isBrowserPaused(tabId);
  return useSyncExternalStore((listener) => watchBrowserState(tabId, listener), read, read);
}

export function lastBrowserState(tabId: string): BrowserState | null {
  return lastStates.get(tabId) ?? null;
}

/** `backend` with every state it reports remembered by tab, and the memory dropped on close. */
export function rememberingStates(backend: BrowserBackend): BrowserBackend {
  backend.onState((state) => {
    lastStates.set(state.tabId, state);
    tell(state.tabId);
  });
  return {
    ...backend,
    close: (tabId) => {
      lastStates.delete(tabId);
      tell(tabId);
      backend.close(tabId);
    },
  };
}
