// "Reveal in Explorer View" (ruling workbench WB3): open every folder above a file, then focus its row
// once the listing that holds it has loaded. Focusing a row also scrolls the virtual list to it.
import React from "react";

/** The folders above `rel`, outermost first: "a/b/c.ts" → ["a", "a/b"]. */
export function ancestorsOf(rel: string): string[] {
  const parts = rel.split("/").slice(0, -1);
  return parts.map((_, index) => parts.slice(0, index + 1).join("/"));
}

// Caveat: a file deleted between the request and its folder's listing never gets a row, so the request
// waits until the next reveal replaces it; nothing is focused meanwhile, which is the honest outcome.
export function useExplorerReveal(setOpen: (dir: string, open: boolean) => void, rowIndex: ReadonlyMap<string, number>, focusRow: (rel: string) => void) {
  const pending = React.useRef<string | null>(null);
  React.useEffect(() => {
    const rel = pending.current;
    if (rel === null || !rowIndex.has(rel)) return;
    pending.current = null;
    focusRow(rel);
  }, [rowIndex, focusRow]);
  return React.useCallback((rel: string): void => {
    for (const dir of ancestorsOf(rel)) setOpen(dir, true);
    if (rowIndex.has(rel)) focusRow(rel);
    else pending.current = rel;
  }, [setOpen, rowIndex, focusRow]);
}
