/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useMakePrivate.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/15 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/15 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// Sends `makePrivate` for a machine folder's `PermissionDenied:shared-path` refusal (MC15-MC23),
// maps main's closed answer set to fixed sentences, and retries the refused write once on success.
import React from "react";

import { isFsError, type FsError } from "../features/ide/vfs/errors";
import type { MakePrivateRepair, NodeFsClient } from "../features/ide/vfs/nodeFsClient";

export type { MakePrivateRepair };
export type MakePrivateClient = Pick<NodeFsClient, "request">;
export type MakePrivateOutcome = "retry" | "keep" | { line: string };

export const MAKE_PRIVATE_REPAIR_LINES: Readonly<Record<MakePrivateRepair, string>> = {
  admin: "ASAP is signed in to that machine as its administrator (root), so it will not change folders there.",
  root: "A folder on the way belongs to that machine's administrator, so only they can make it private.",
  other: "A folder on the way belongs to another account on that machine, so only it can make it private.",
  "still-shared": "Even made private, a folder on the way would still let another account replace it.",
  server: "That machine does not let ASAP change a folder's permissions.",
};

const STILL_SHARED_LINE = "Some folders could not be made private, so ASAP still will not write here.";

/** The sentences one side says them in: a machine refuses the write, this computer only warns (R265). */
export type MakePrivateWords = { repairs: Readonly<Record<MakePrivateRepair, string>>; stillShared: string };
const MACHINE_WORDS: MakePrivateWords = { repairs: MAKE_PRIVATE_REPAIR_LINES, stillShared: STILL_SHARED_LINE };
const INTERRUPTED_LINE = "Another question is still open. Answer it, then try again.";
const READ_ONLY_LINE = "This folder is read-only.";
const CANNOT_REPAIR_FALLBACK = "This folder could not be made private.";

/** Unwraps an `FsError` even when `wordingRefusals` wrapped it as `Error.cause`. */
export function fsErrorOf(error: unknown): FsError | null {
  if (isFsError(error)) return error;
  if (typeof error === "object" && error !== null && "cause" in error) {
    const cause = (error as { cause?: unknown }).cause;
    if (isFsError(cause)) return cause;
  }
  return null;
}

/** True when a write failed because a folder on the way is writable by other accounts. */
export function isSharedPathRefusal(error: unknown): boolean {
  const fs = fsErrorOf(error);
  return fs !== null && fs.code === "PermissionDenied" && fs.detail === "shared-path";
}

function wireFields(answer: unknown): { code: unknown; why: unknown; repair: unknown } | null {
  if (isFsError(answer)) {
    return { code: answer.code, why: answer.detail, repair: (answer as { repair?: unknown }).repair };
  }
  if (typeof answer === "object" && answer !== null) {
    const record = answer as { error?: unknown; why?: unknown; repair?: unknown };
    if (typeof record.error === "string") return { code: record.error, why: record.why, repair: record.repair };
  }
  return null;
}

/** Maps main's `makePrivate` answer (or rejected `FsError`) to retry, keep, or a fixed sentence. */
export function makePrivateOutcome(answer: unknown, words: MakePrivateWords = MACHINE_WORDS): MakePrivateOutcome {
  if (typeof answer === "object" && answer !== null) {
    const record = answer as { ok?: unknown; private?: unknown };
    if (record.ok === true && record.private === true) return "retry";
    if (record.ok === true && record.private === false) return "keep";
  }
  const fields = wireFields(answer);
  if (!fields) return { line: CANNOT_REPAIR_FALLBACK };
  if (fields.code === "Interrupted") return { line: INTERRUPTED_LINE };
  if (fields.code === "ReadOnly") return { line: READ_ONLY_LINE };
  if (fields.code === "PermissionDenied" && fields.why === "shared-path") return { line: words.stillShared };
  if (fields.code === "PermissionDenied" && fields.why === "cannot-repair") {
    const line = typeof fields.repair === "string" && Object.hasOwn(words.repairs, fields.repair)
      ? words.repairs[fields.repair as MakePrivateRepair]
      : CANNOT_REPAIR_FALLBACK;
    return { line };
  }
  return { line: CANNOT_REPAIR_FALLBACK };
}

/** True when another box was open, so the person can press Make private… again after answering it. */
export function isInterruptedOutcome(outcome: MakePrivateOutcome): boolean {
  return typeof outcome === "object" && outcome.line === INTERRUPTED_LINE;
}

/** Sends `makePrivate` for `{ root, rel }` and maps the answer to an outcome. */
export async function requestMakePrivate(client: MakePrivateClient, root: string, rel: string, words?: MakePrivateWords): Promise<MakePrivateOutcome> {
  const answer: unknown = await client.request("makePrivate", { root, rel }).catch((error: unknown) => error);
  return makePrivateOutcome(answer, words);
}

export type FileMakePrivateOptions = {
  client: MakePrivateClient;
  machine: boolean;
  root: string;
  rel: string;
  sharedPath: boolean;
  setSharedPath(next: boolean): void;
  setLockedBy(line: string | null): void;
  save(): Promise<void> | void;
};

/** Runs `makePrivate` for the File tab's save bar and retries `save` once on success. */
export async function requestFileMakePrivate(
  options: Omit<FileMakePrivateOptions, "machine" | "sharedPath">,
): Promise<MakePrivateOutcome> {
  const outcome = await requestMakePrivate(options.client, options.root, options.rel);
  if (outcome === "retry") {
    options.setSharedPath(false);
    await options.save();
    return outcome;
  }
  if (outcome === "keep") return outcome;
  options.setLockedBy(outcome.line);
  if (!isInterruptedOutcome(outcome)) options.setSharedPath(false);
  return outcome;
}

/** Offers `onMakePrivate` on the save bar only for a `shared-path` refusal on a machine root. */
export function useMakePrivate(options: FileMakePrivateOptions): (() => void) | undefined {
  const { client, machine, root, rel, sharedPath, setSharedPath, setLockedBy, save } = options;
  const onMakePrivate = React.useCallback(() => {
    void requestFileMakePrivate({ client, root, rel, setSharedPath, setLockedBy, save });
  }, [client, root, rel, setSharedPath, setLockedBy, save]);
  return machine && sharedPath ? onMakePrivate : undefined;
}

/** The Explorer's `makePrivate`, only for a machine folder's frame. */
export function useExplorerMakePrivate(client: MakePrivateClient, machine: boolean, root: string): ((rel: string) => Promise<MakePrivateOutcome>) | undefined {
  return React.useMemo(() => (machine ? (rel: string) => requestMakePrivate(client, root, rel) : undefined), [client, machine, root]);
}
