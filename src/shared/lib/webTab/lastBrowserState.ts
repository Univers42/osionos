// The last state each web tab's view reported (ADR 0110). The view outlives its pane: moving a
// tab to another pane or splitting remounts the pane while main's view stays live, and the
// bridge has no state getter. A remounted pane starts from this entry, so it shows the page
// rather than Load, and pressing Load can no longer reload a page that is already there.
// Caveat: an entry is dropped only by the backend's close. A report main sends after close
// adds the entry back and it stays for the life of the page (one small object per such tab).
import type { BrowserBackend, BrowserState } from "./browserBackend";

const lastStates = new Map<string, BrowserState>();

export function lastBrowserState(tabId: string): BrowserState | null {
  return lastStates.get(tabId) ?? null;
}

/** `backend` with every state it reports remembered by tab, and the memory dropped on close. */
export function rememberingStates(backend: BrowserBackend): BrowserBackend {
  backend.onState((state) => { lastStates.set(state.tabId, state); });
  return {
    ...backend,
    close: (tabId) => {
      lastStates.delete(tabId);
      backend.close(tabId);
    },
  };
}
