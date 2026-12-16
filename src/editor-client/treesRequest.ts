// The "This computer" header's Refresh and Collapse All, applied by the folders frame to each tree it
// shows, folded ones too: a folded section's tree stays mounted under `hidden` (ExplorerStack).
import React from "react";

import type { TreesAct } from "../features/machines/model/editorFrameProtocol";

type TreeActs = { refresh(): void; collapseAll(): void };

export function applyTreesRequest(act: TreesAct, trees: Iterable<TreeActs>): void {
  for (const tree of trees) {
    if (act === "refresh") tree.refresh();
    else tree.collapseAll();
  }
}

export type TreesRequest = { act: TreesAct; n: number };

/** Applies each new request once; a refresh also lists the folders again, so a removed one goes. */
export function useTreesRequest(request: TreesRequest | null, trees: { current: Map<string, TreeActs> }, loadRoots: () => void): void {
  React.useEffect(() => {
    if (!request) return;
    if (request.act === "refresh") loadRoots();
    applyTreesRequest(request.act, trees.current.values());
  }, [request, trees, loadRoots]);
}
