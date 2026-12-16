// The menu a right-click on a Source Control row opens (asap #236): a changed file's or a commit's. The items
// are scmMenu's; this runs them and gives the focus back to the row on close.
import React from "react";

import { ContextMenu } from "../shared/ui/molecules/ContextMenu";
import { runHostItem } from "./desktopHostActions";
import { clickOpenerOf } from "./filePreview";
import type { ScmCommit, ScmFile } from "./scmModel";
import { SCM_COMMIT_ITEMS, copyCommitId, scmFileMenuItems, type DiscardKind, type ScmCommitItemId, type ScmFileItemId } from "./scmMenu";
import type { ScmWriter } from "./ScmWrite";
import type { EditorSession } from "./session";

type At = { at: { x: number; y: number }; back: HTMLElement };
export type ScmMenuRequest = At & ({ file: ScmFile; staged: boolean; code: string; discard: DiscardKind } | { commit: ScmCommit });

type Props = {
  request: ScmMenuRequest;
  session: EditorSession;
  rootId: string;
  /** null while main takes no git writes or the folder's edits are off: no Stage or Unstage. */
  stager: ScmWriter | null;
  onOpenChanges(file: ScmFile, staged: boolean): void;
  onOpenCommit(commit: ScmCommit): void;
  onNotice(line: string): void;
  onClose(): void;
};

export const COPY_FAILED = "The commit id could not be copied. Try again.";

/** A right-click's position, or the row's own corner when the menu key opened it with no pointer. */
export function menuAt(event: React.MouseEvent<HTMLElement>): At {
  const back = event.currentTarget;
  if (event.clientX !== 0 || event.clientY !== 0) return { at: { x: event.clientX, y: event.clientY }, back };
  const box = back.getBoundingClientRect();
  return { at: { x: box.left + 8, y: box.bottom }, back };
}

type Runs = Omit<Props, "request" | "onClose">;

/** A changed file's items, each run through the op main serves for it; resolves once the op answered. */
export function fileItemRunner({ session, rootId, stager, onOpenChanges, onNotice }: Runs, file: ScmFile, staged: boolean, discard: DiscardKind = null) {
  return async (id: ScmFileItemId): Promise<void> => {
    if (id === "openFile") return clickOpenerOf(session, rootId, onNotice)(file.rel);
    if (id === "openChanges") return onOpenChanges(file, staged);
    if (id === "stage" || id === "unstage") return void (await stager?.run(id === "stage" ? "gitStage" : "gitUnstage", { rels: [file.rel] }));
    // Main asks its owner and moves the current bytes to the Trash first (SR3, SR7).
    if (id === "discard") return void (discard && (await stager?.run("gitDiscard", { rel: file.rel, kind: discard })));
    const line = await runHostItem(session.client, id, { root: rootId, rel: file.rel });
    if (line !== null) onNotice(line);
  };
}

/** A commit's items; a copy the clipboard refused says so. */
export function commitItemRunner({ onNotice, onOpenCommit }: Pick<Runs, "onNotice" | "onOpenCommit">, commit: ScmCommit, clipboard?: Pick<Clipboard, "writeText">) {
  return async (id: ScmCommitItemId): Promise<void> => {
    if (id === "openCommit") return onOpenCommit(commit);
    if (id === "copyCommitId" && !(await copyCommitId(commit.hash, clipboard ?? navigator.clipboard))) onNotice(COPY_FAILED);
  };
}

export const ScmRowMenu: React.FC<Props> = ({ request, onClose, ...runs }) => {
  const close = () => { onClose(); request.back.focus(); };
  if ("commit" in request) {
    const run = commitItemRunner(runs, request.commit);
    return <ContextMenu at={request.at} label="Commit actions" items={SCM_COMMIT_ITEMS} onRun={(id) => void run(id)} onClose={close} />;
  }
  const run = fileItemRunner(runs, request.file, request.staged, request.discard);
  const items = scmFileMenuItems({ staged: request.staged, code: request.code, canStage: runs.stager !== null, discard: request.discard });
  return <ContextMenu at={request.at} label="Change actions" items={items} onRun={(id) => void run(id)} onClose={close} />;
};
