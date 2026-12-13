// A page that lives in a "This computer" folder opened as a workspace (groot ADR 0100, LF45). The
// files frame names it by the id the local page API serves; the app opens a tab only for an id its
// own store knows, so the frame can point at a page and never make one up.
import { useUserStore } from "@/features/auth/model/useUserStore";
import { hydratePagesFromBaas } from "@/store/sync/hydratePages";
import { usePageStore } from "@/store/usePageStore";

interface KnownPage { workspaceId: string; title: string }

export interface DiskPageDeps {
  pageOf(pageId: string): KnownPage | undefined;
  /** Re-reads the workspaces and their pages: a folder attached a moment ago is not in the store yet. */
  learn(): Promise<void>;
  open(pageId: string, page: KnownPage): void;
}

const fromStores: DiskPageDeps = {
  pageOf: (pageId) => usePageStore.getState().pageById(pageId),
  learn: async () => {
    const user = useUserStore.getState();
    if (!user.activeUserId) return;
    await user.refreshWorkspaces(user.activeUserId);
    await hydratePagesFromBaas();
  },
  open: (pageId, page) => usePageStore.getState().openPage({ id: pageId, workspaceId: page.workspaceId, kind: "page", title: page.title }),
};

export async function openDiskPage(pageId: string, deps: DiskPageDeps = fromStores): Promise<boolean> {
  if (!deps.pageOf(pageId)) await deps.learn();
  const page = deps.pageOf(pageId);
  if (!page) return false;
  deps.open(pageId, page);
  return true;
}
