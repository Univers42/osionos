// Where a problem's file opens (ruling 2026-12-14 workbench, U2): the Problems panel lists every
// uri in the diagnostics store and asks one resolver for its label and its open(). A workspace
// page uri opens the page; a disk: uri opens the file tab from this computer that reported it.
import { usePageStore } from "@/store/usePageStore";
import type { IdeDiagnostic } from "./diagnosticsStore";
import { useIdeRevealBus } from "./ideRevealBus";
import { fileProblemTarget } from "@/features/machines/model/fileDiagnostics";

export type ProblemTarget = { label: string; detail: string; open(at?: { line: number; character: number }): void };
export type ProblemResolver = (uri: string) => ProblemTarget | null;
export type PageByPath = ReadonlyMap<string, { id: string; title: string }>;

const PAGE_URI_PREFIX = "file:///workspace/";

export function pageProblemTarget(uri: string, pages: PageByPath, workspaceId: string): ProblemTarget | null {
  if (!uri.startsWith(PAGE_URI_PREFIX)) return null;
  const rel = uri.slice(PAGE_URI_PREFIX.length);
  const page = pages.get(rel);
  if (!page) return null;
  return {
    label: rel.slice(rel.lastIndexOf("/") + 1),
    detail: rel,
    open(at) {
      if (at) useIdeRevealBus.getState().request({ pageId: page.id, line: at.line + 1, col: at.character + 1 });
      usePageStore.getState().openPage({ id: page.id, workspaceId, kind: "page", title: page.title });
    },
  };
}

export function defaultProblemTarget(uri: string, pages: PageByPath, workspaceId: string): ProblemTarget | null {
  return uri.startsWith("disk://") ? fileProblemTarget(uri) : pageProblemTarget(uri, pages, workspaceId);
}

/** `stale`: some of the file's problems were kept from a check that is not running (WB48). */
export type ProblemGroup = { uri: string; target: ProblemTarget; diags: readonly IdeDiagnostic[]; stale: boolean };

// A uri no resolver owns still lists its problems; clicking it opens nothing.
const unresolved = (uri: string): ProblemTarget => ({ label: uri.slice(uri.lastIndexOf("/") + 1), detail: uri, open: () => {} });

export function problemGroups(byUri: Readonly<Record<string, readonly IdeDiagnostic[]>>, resolve: ProblemResolver): ProblemGroup[] {
  return Object.entries(byUri)
    .filter(([, diags]) => diags.length > 0)
    .map(([uri, diags]) => ({ uri, target: resolve(uri) ?? unresolved(uri), diags, stale: diags.some((diag) => diag.stale === true) }))
    .sort((a, b) => a.target.detail.localeCompare(b.target.detail));
}
