import type { ExplorerPending } from "./explorerContext";

type Starts = { setPending(next: ExplorerPending | null): void; confirmDelete(rel: string): void };

/** How the tree starts a flow from a key or a menu. Where the host
 *  confirms deletes itself (`confirmsDelete: false`, main's box on the desktop), a delete is sent
 *  at once instead of opening the tree's own question. */
export function pendingStarter(opts: { confirmsDelete: boolean }, actions: Starts): (next: ExplorerPending | null) => void {
  if (opts.confirmsDelete) return actions.setPending;
  return (next) => (next?.type === "delete" ? actions.confirmDelete(next.rel) : actions.setPending(next));
}
