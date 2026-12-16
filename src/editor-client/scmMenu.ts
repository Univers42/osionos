// Source Control's right-click menus (asap #236), as VS Code's: a changed file's and a commit's. Every item
// runs an op main serves (open, gitDiff, gitShow, gitStage/gitUnstage, gitDiscard, the host items), so nothing
// here names a path outside root + rel (LF25). Discard asks main, which asks its owner (ruling scm-row-menus).
import { agentOs, revealLabel, type HostOs } from "../shared/lib/hostOs";
import type { ContextMenuItem } from "../shared/ui/molecules/ContextMenu";

export type ScmFileItemId = "openFile" | "openChanges" | "stage" | "unstage" | "discard" | "copyPath" | "copyRelPath" | "reveal";
export type ScmCommitItemId = "openCommit" | "copyCommitId";
/** What Discard does to a row (SR1): a tracked change goes back, an untracked file goes; null: none. */
export type DiscardKind = "changed" | "untracked" | null;

/** What the row shows: `code` is its letter in its group (D: gone from the working tree in that group). */
type FileAt = { staged: boolean; code: string; canStage: boolean; discard?: DiscardKind; os?: HostOs };

/** SR1: only the Changes and Untracked groups; never a staged or a conflict row. */
export const discardKindOf = (group: "conflicts" | "staged" | "changes" | "untracked"): DiscardKind =>
  group === "changes" ? "changed" : group === "untracked" ? "untracked" : null;

export function scmFileMenuItems({ staged, code, canStage, discard = null, os = agentOs() }: FileAt): ContextMenuItem<ScmFileItemId>[] {
  const onDisk = code !== "D";
  const items: (ContextMenuItem<ScmFileItemId> | false)[] = [
    onDisk && { id: "openFile", label: "Open File", group: 0 },
    { id: "openChanges", label: "Open Changes", group: 0 },
    canStage && (staged ? { id: "unstage", label: "Unstage Changes", group: 1 } : { id: "stage", label: "Stage Changes", group: 1 }),
    canStage && discard !== null && { id: "discard", label: "Discard Changes…", group: 1, destructive: true },
    { id: "copyPath", label: "Copy Path", group: 2 },
    { id: "copyRelPath", label: "Copy Relative Path", group: 2 },
    onDisk && { id: "reveal", label: revealLabel(os), group: 2 },
  ];
  return items.filter((item): item is ContextMenuItem<ScmFileItemId> => item !== false);
}

export const SCM_COMMIT_ITEMS: readonly ContextMenuItem<ScmCommitItemId>[] = [
  { id: "openCommit", label: "Open Changes", group: 0 },
  { id: "copyCommitId", label: "Copy Commit Id", group: 1 },
];

// main's gitLog answers git's own full hash; anything else is not copied as one.
const COMMIT_ID = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/u;

/** Writes a commit's full id to the clipboard; false when it is not one or the clipboard refused. */
export async function copyCommitId(hash: string, clipboard: Pick<Clipboard, "writeText"> | undefined = navigator.clipboard): Promise<boolean> {
  if (!COMMIT_ID.test(hash) || !clipboard) return false;
  return clipboard.writeText(hash).then(() => true, () => false);
}
