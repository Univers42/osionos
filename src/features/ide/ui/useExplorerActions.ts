/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useExplorerActions.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/13 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/10/13 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import React from "react";

import { isInterruptedOutcome, isSharedPathRefusal, type MakePrivateOutcome } from "../../../editor-client/useMakePrivate";
import { fileKindOf } from "../model/explorerRows";
import { nameForNewFile } from "../model/newFileName";
import { describeError, type useExplorerTree } from "../model/useExplorerTree";
import type { WorkspaceFileOps } from "../model/workspaceFileOps";
import { baseName, joinRel, parentOf, validateName } from "../model/workspacePath";
import type { ExplorerPending } from "./explorerContext";

type Params = {
  plainFiles?: boolean;
  ops: WorkspaceFileOps;
  tree: Pick<ReturnType<typeof useExplorerTree>, "refresh" | "setOpen">;
  onOpen: (relPath: string, kind: "page" | "code") => void;
  makePrivate?: (rel: string) => Promise<MakePrivateOutcome>;
};

export type ExplorerRepairable = { rel: string; retry(): Promise<void> };

/** Runs `makePrivate` for a refused Explorer write and retries the original `work` once on success. */
export async function applyExplorerMakePrivate(
  repairable: ExplorerRepairable,
  makePrivate: (rel: string) => Promise<MakePrivateOutcome>,
  setNotice: (line: string | null) => void,
  setRepairable: (next: ExplorerRepairable | null) => void,
): Promise<MakePrivateOutcome> {
  const outcome = await makePrivate(repairable.rel);
  if (outcome === "retry") {
    await repairable.retry();
    return outcome;
  }
  if (outcome === "keep") return outcome;
  setNotice(outcome.line);
  if (!isInterruptedOutcome(outcome)) setRepairable(null);
  return outcome;
}

/** Every mutation the explorer offers. A failed op becomes `notice` (never thrown
 *  into the void) and the tree is re-listed either way, so the screen shows what
 *  the provider really holds. */
export function useExplorerActions({ ops, tree, onOpen, plainFiles = false, makePrivate }: Params) {
  const [pending, setPending] = React.useState<ExplorerPending | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [repairable, setRepairable] = React.useState<ExplorerRepairable | null>(null);

  const run = async (verb: string, name: string, rel: string, work: () => Promise<unknown>): Promise<void> => {
    setRepairable(null);
    try {
      await work();
      setNotice(null);
    } catch (error) {
      setNotice(`Could not ${verb} "${name}": ${describeError(error)}`);
      if (makePrivate && isSharedPathRefusal(error)) {
        setRepairable({ rel, retry: () => run(verb, name, rel, work) });
      }
    }
    await tree.refresh();
  };

  const startCreate = (parent: string, kind: "file" | "dir"): void => {
    if (parent !== "") tree.setOpen(parent, true);
    setPending({ type: "create", parent, kind });
  };

  const submitCreate = (name: string): void => {
    if (pending?.type !== "create") return;
    const { parent, kind } = pending;
    setPending(null);
    const rel = joinRel(parent, kind === "dir" ? name : nameForNewFile(name, plainFiles));
    void run("create", name, rel, async () => {
      // Validated here, not just in ops: "a/b" would otherwise create a nested path from a name field.
      const valid = validateName(name);
      if (kind === "dir") return ops.createDir(joinRel(parent, valid));
      const fileRel = joinRel(parent, nameForNewFile(valid, plainFiles));
      await ops.createFile(fileRel);
      onOpen(fileRel, fileKindOf(fileRel));
    });
  };

  const submitRename = (rel: string, name: string): void => {
    setPending(null);
    if (name !== baseName(rel)) {
      void run("rename", baseName(rel), joinRel(parentOf(rel), name), () => ops.rename(rel, name));
    }
  };

  const moveTo = (fromRel: string, targetDir: string): void => {
    void run("move", baseName(fromRel), joinRel(targetDir, baseName(fromRel)), () => ops.move(fromRel, targetDir));
  };

  const confirmDelete = (rel: string): void => {
    setPending(null);
    void run("delete", baseName(rel), rel, () => ops.remove(rel));
  };

  const dismissNotice = (): void => { setNotice(null); setRepairable(null); };
  const tell = (line: string | null): void => { setNotice(line); setRepairable(null); };
  const onMakePrivate = repairable && makePrivate
    ? () => { void applyExplorerMakePrivate(repairable, makePrivate, setNotice, setRepairable); }
    : undefined;

  return {
    pending, setPending, notice, dismissNotice, tell, onMakePrivate,
    startCreate, submitCreate, submitRename, moveTo, confirmDelete,
  };
}
