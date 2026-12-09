/**
 * The files-only Local edition (groot ADR 0092) keeps pages as .omd files the owner may edit in
 * another program. The desktop shell watches the folders and names the pages that changed on
 * disk (never the app's own writes); this re-reads them through the paths every other remote
 * change already takes: the additive hydrate for the tree, fetchPageContent for a loaded body
 * (it keeps unpublished keystrokes and warns on a same-time edit, and evicts a deleted page).
 * Without the desktop bridge (web, other editions) it does nothing.
 */
import { usePageStore } from "@/store/usePageStore";
import { getActivePageJwt } from "@/shared/api/client";
import { hydrateWorkspace } from "./hydratePages";

export interface PagesChanged { workspaceId: string; changed: string[]; removed: string[] }
type Subscribe = (listener: (change: PagesChanged) => void) => () => void;

// Caveat: a bulk change (a sync client dropping thousands of files) re-reads only the first
// MAX_BODY_REFETCH loaded bodies; the rest refresh when they are opened again.
const MAX_BODY_REFETCH = 50;

export function applyPagesChanged(change: PagesChanged): void {
  const jwt = getActivePageJwt();
  if (!jwt) return;
  void hydrateWorkspace(change.workspaceId, jwt).catch(() => undefined);
  const store = usePageStore.getState();
  const loaded = [...change.changed, ...change.removed].filter((id) => store.pageById(id)?.content !== undefined);
  for (const id of loaded.slice(0, MAX_BODY_REFETCH)) void store.fetchPageContent(id, jwt);
}

export function watchLocalFiles(): () => void {
  const subscribe = (globalThis as { osionosDesktop?: { onPagesChanged?: Subscribe } }).osionosDesktop?.onPagesChanged;
  return subscribe ? subscribe(applyPagesChanged) : () => undefined;
}
