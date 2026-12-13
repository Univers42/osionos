/**
 * The files-only Local edition (groot ADR 0092) keeps pages as .omd files the owner may edit in
 * another program. The desktop shell watches the folders and names the pages that changed on
 * disk (never the app's own writes); this re-reads them through the paths every other remote
 * change already takes: the additive hydrate for the tree, fetchPageContent for a loaded body
 * (it keeps unpublished keystrokes and warns on a same-time edit, and evicts a deleted page).
 * Without the desktop bridge (web, other editions) it does nothing.
 */
import { useUserStore } from "@/features/auth";
import { derivePageState } from "@/store/pageStore.helpers";
import { usePageStore } from "@/store/usePageStore";
import { getActivePageJwt } from "@/shared/api/client";
import { hydrateWorkspace } from "./hydratePages";

/** `membership`: a folder on this computer became, or stopped being, a workspace (groot ADR 0100, LF46). */
export interface PagesChanged { workspaceId: string; changed: string[]; removed: string[]; membership?: "attached" | "detached" }
type Subscribe = (listener: (change: PagesChanged) => void) => () => void;

// Caveat: a bulk change (a sync client dropping thousands of files) re-reads only the first
// MAX_BODY_REFETCH loaded bodies; the rest refresh when they are opened again.
const MAX_BODY_REFETCH = 50;

// A detached folder's pages leave the store at once (their tabs close with them, useLayoutPagePrune);
// the files stay on the disk, so nothing here deletes or publishes anything.
function forgetWorkspace(workspaceId: string): void {
  usePageStore.setState((state) => {
    const { [workspaceId]: gone, ...pages } = state.pages;
    if (!gone) return state;
    const open = state.activePage && gone.some((page) => page._id === state.activePage?.id);
    return { ...derivePageState(pages, state), activePage: open ? null : state.activePage };
  });
}

function relistWorkspaces(): Promise<void> {
  const user = useUserStore.getState();
  return user.activeUserId ? user.refreshWorkspaces(user.activeUserId).catch(() => undefined) : Promise.resolve();
}

export function applyPagesChanged(change: PagesChanged): void {
  const jwt = getActivePageJwt();
  if (!jwt) return;
  if (change.membership === "detached") {
    forgetWorkspace(change.workspaceId);
    void relistWorkspaces();
    return;
  }
  if (change.membership === "attached") {
    void relistWorkspaces().then(() => hydrateWorkspace(change.workspaceId, jwt)).catch(() => undefined);
    return;
  }
  void hydrateWorkspace(change.workspaceId, jwt).catch(() => undefined);
  const store = usePageStore.getState();
  const loaded = [...change.changed, ...change.removed].filter((id) => store.pageById(id)?.content !== undefined);
  for (const id of loaded.slice(0, MAX_BODY_REFETCH)) void store.fetchPageContent(id, jwt);
}

export function watchLocalFiles(): () => void {
  const subscribe = (globalThis as { osionosDesktop?: { onPagesChanged?: Subscribe } }).osionosDesktop?.onPagesChanged;
  return subscribe ? subscribe(applyPagesChanged) : () => undefined;
}
