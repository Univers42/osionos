// The two things a web tab does without being asked (ruling 2026-12-16): it loads again when its
// owner comes back to a tab whose view the desktop closed, and it asks once more for a page that
// died of the network. The rules are browserPaneView's; this file only feeds them what happened.
import { useEffect, useRef, useState } from "react";

import type { BrowserBackend, BrowserState } from "@/shared/lib/webTab";
import { useTabShown } from "@/widgets/workspace-grid/model/tabShown";

import { retryStep, returnMemory, returnOpens, type RetryMemory, type ReturnMemory } from "./browserPaneView";

interface AutoReloadFacts {
  tabId: string;
  state: BrowserState | null;
  open: (text: string) => Promise<boolean>;
  backend: Pick<BrowserBackend, "act">;
}

/** True while a closed view is loading again for its owner's return. */
export function useAutoReload({ tabId, state, open, backend }: AutoReloadFacts): boolean {
  const shown = useTabShown();
  const [memory, setMemory] = useState<ReturnMemory>({ armed: 0, opening: 0 });
  const next = returnMemory(memory, returnOpens(state), shown);
  // Adjusting state while rendering: React re-renders before committing.
  if (next !== memory) setMemory(next);
  // WR-2: one open for one close, even when the effect runs twice for one render.
  const opened = useRef(0);
  const url = state?.url ?? "";
  useEffect(() => {
    if (!next.opening || opened.current === next.opening || !url) return;
    opened.current = next.opening;
    void open(url);
  }, [next.opening, url, open]);

  const retry = useRef<RetryMemory>({ spentFor: null, wasShown: shown });
  useEffect(() => {
    const step = (cameOnline: boolean) => {
      const answer = retryStep(retry.current, state, shown, cameOnline);
      retry.current = answer.memory;
      if (answer.reload) backend.act(tabId, "reload");
    };
    step(false);
    // Caveat: `online` says an interface is up, not that the site answers; the one retry may fail
    // again, and then the Reload button is all there is.
    const online = () => step(true);
    globalThis.addEventListener("online", online);
    return () => globalThis.removeEventListener("online", online);
  }, [state, shown, backend, tabId]);
  return next.opening !== 0;
}
