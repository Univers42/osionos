import type { ExplorerPending } from "./explorerContext";

type Starts = { setPending(next: ExplorerPending | null): void; confirmDelete(rel: string): void; tell?(line: string): void };
type StartOptions = { confirmsDelete: boolean; held?: string | null };

/** How the tree starts a flow from a key or a menu. Where the host
 *  confirms deletes itself (`confirmsDelete: false`, main's box on the desktop), a delete is sent
 *  at once instead of opening the tree's own question. While `held` names why rename and delete
 *  wait (ruling LF60), F2 and Delete tell that reason instead of starting; create is never held.
 *  Answers whether the flow started, so the caller knows whether focus will move. */
export function pendingStarter(opts: StartOptions, actions: Starts): (next: ExplorerPending | null) => boolean {
  return (next) => {
    if (opts.held && (next?.type === "rename" || next?.type === "delete")) {
      actions.tell?.(opts.held);
      return false;
    }
    if (!opts.confirmsDelete && next?.type === "delete") actions.confirmDelete(next.rel);
    else actions.setPending(next);
    return true;
  };
}
