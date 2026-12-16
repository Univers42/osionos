/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useMakeWritable.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Asks main whether an OS-read-only file can be made writable by its owner (os-permissions-change
// FC1, FC8, FC16) and runs `makeFileWritable` when asked, refreshing the stat immediately and
// saving a dirty buffer once the tab's OS lock lifts.
import React from "react";

import { isFsError } from "../features/ide/vfs/errors";
import type { NodeFsClient } from "../features/ide/vfs/nodeFsClient";

const MAKE_WRITABLE_REFUSED = "Could not make this file writable.";

export type MakeWritableClient = Pick<NodeFsClient, "request">;

export type MakeWritableOptions = {
  client: MakeWritableClient;
  root: string;
  rel: string;
  osReadOnly: boolean;
  refresh(): void;
  allowEdits(): Promise<void> | void;
  save(): Promise<void> | void;
  isDirty(): boolean;
  tell(line: string | null): void;
};

/** True only when main answered `{ ok: true, unlockable: true }` (FC1: false, missing, malformed or errors all hide the button). */
export function isUnlockableAnswer(answer: unknown): boolean {
  if (typeof answer !== "object" || answer === null) return false;
  const record = answer as { ok?: unknown; unlockable?: unknown };
  return record.ok === true && record.unlockable === true;
}

function isReadOnlyRefusal(answer: unknown): boolean {
  if (isFsError(answer)) return answer.code === "ReadOnly";
  if (typeof answer !== "object" || answer === null) return false;
  return (answer as { error?: unknown }).error === "ReadOnly";
}

function isWritableSuccess(answer: unknown): boolean {
  if (typeof answer !== "object" || answer === null) return false;
  const record = answer as { ok?: unknown; readOnly?: unknown };
  return record.ok === true && record.readOnly === false;
}

function isCancelledAnswer(answer: unknown): boolean {
  if (typeof answer !== "object" || answer === null) return false;
  const record = answer as { ok?: unknown; changed?: unknown };
  return record.ok === true && record.changed === false;
}

/** Runs `makeFileWritable` once and returns whether a dirty buffer should save once the re-stat says writable. */
export async function requestMakeWritable(
  options: Pick<MakeWritableOptions, "client" | "root" | "rel" | "refresh" | "allowEdits" | "tell">,
): Promise<"unlocked" | "done"> {
  const answer: unknown = await options.client.request("makeFileWritable", { root: options.root, rel: options.rel })
    .catch((error: unknown) => error);
  if (isWritableSuccess(answer)) {
    options.refresh();
    return "unlocked";
  }
  if (isCancelledAnswer(answer)) return "done";
  if (isReadOnlyRefusal(answer)) {
    await options.allowEdits();
    return "done";
  }
  options.tell(MAKE_WRITABLE_REFUSED);
  return "done";
}

/** The one save a Make writable… owes (L9): taken once the re-stat says writable, and only while the buffer is dirty. */
export function takeUnlockSave(pending: { current: boolean }, osReadOnly: boolean, isDirty: () => boolean): boolean {
  if (osReadOnly || !pending.current) return false;
  pending.current = false;
  return isDirty();
}

/** Offers `onMakeWritable` while `osReadOnly` is true and main says `unlockable` for this file. */
export function useMakeWritable(options: MakeWritableOptions): (() => void) | undefined {
  const { client, root, rel, osReadOnly, refresh, allowEdits, save, isDirty, tell } = options;
  const [unlockable, setUnlockable] = React.useState(false);
  const pendingSave = React.useRef(false);

  React.useEffect(() => { pendingSave.current = false; }, [root, rel]);

  React.useEffect(() => {
    setUnlockable(false);
    if (!osReadOnly) return undefined;
    let cancelled = false;
    void client.request("unlockable", { root, rel }).then(
      (answer) => { if (!cancelled) setUnlockable(isUnlockableAnswer(answer)); },
      () => { if (!cancelled) setUnlockable(false); },
    );
    return () => { cancelled = true; };
  }, [client, root, rel, osReadOnly]);

  // `save` turns back while its render saw the file read-only, so the owed save runs from the render
  // that sees it writable. One ref, one effect: a gate rebuilt on each new `save` dropped it (review).
  React.useEffect(() => {
    if (takeUnlockSave(pendingSave, osReadOnly, isDirty)) void save();
  }, [osReadOnly, save, isDirty]);

  const makeWritable = React.useCallback(() => {
    void requestMakeWritable({
      client, root, rel, allowEdits, tell,
      refresh: () => {
        pendingSave.current = true;
        refresh();
      },
    });
  }, [client, root, rel, refresh, allowEdits, tell]);

  return osReadOnly && unlockable ? makeWritable : undefined;
}
