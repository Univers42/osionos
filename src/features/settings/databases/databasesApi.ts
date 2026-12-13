/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   databasesApi.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The bridge calls of Settings → Databases (H6). Every call asks the capability first:
// a bridge without OSIONOS_H6_ATTACH answers 404, and Chrome logs each 404 (#293).
// The DSN leaves in the attach body once and is never kept here.

import { bridgeServes } from "@/shared/api/bridgeCapabilities";
import { ApiError, api, getActivePageJwt } from "@/shared/api/client";
import { lockedErrorMessage } from "@/shared/api/keychainLock";
import { parseAttachedDatabases, parseFolderAttach, type FolderAttachResult, type AttachInput, type AttachedDatabase, type ProbeResult } from "./databaseAttach";

export type DatabasesOutcome<T> =
  | { kind: "ok"; value: T }
  | { kind: "disabled" }
  | { kind: "locked"; message: string }
  | { kind: "error"; message: string };

const jwt = (): string | undefined => getActivePageJwt() ?? undefined;

export function folderAttachConflictReason(error: unknown): string {
  if (error instanceof ApiError && error.status === 409) {
    const reason = error.message.trim().replace(/\s+/g, " ");
    return reason || "The folder dialog could not be opened.";
  }
  const result = failure(error);
  return result.kind === "error" || result.kind === "locked" ? result.message : "Attaching databases is not available.";
}

/** Bridge messages are fixed strings (it never relays upstream text), so they are safe to show. */
function failure(error: unknown): { kind: "disabled" } | { kind: "locked"; message: string } | { kind: "error"; message: string } {
  const locked = lockedErrorMessage(error);
  if (locked !== null) return { kind: "locked", message: locked };
  if (error instanceof ApiError && error.status === 404 && error.code !== "not_found") return { kind: "disabled" };
  return { kind: "error", message: error instanceof Error && error.message ? error.message : "The request failed." };
}

async function call<T, Extra = never>(
  run: () => Promise<T>,
  onFailure?: (error: unknown) => Extra,
): Promise<DatabasesOutcome<T> | Extra> {
  if ((await bridgeServes("h6Attach")) !== true) return { kind: "disabled" };
  try {
    return { kind: "ok", value: await run() };
  } catch (error) {
    return onFailure ? onFailure(error) : failure(error);
  }
}

export const listAttached = (workspaceId: string): Promise<DatabasesOutcome<AttachedDatabase[]>> =>
  call(async () => parseAttachedDatabases(await api.get<unknown>(`/api/databases?plane=external&workspaceId=${encodeURIComponent(workspaceId)}`, jwt())));

export const attachDatabase = (workspaceId: string, input: AttachInput): Promise<DatabasesOutcome<null>> =>
  call(async () => {
    await api.post<unknown>("/api/databases", { workspaceId, engine: input.engine, name: input.name.trim(), dsn: input.dsn.trim() }, jwt());
    return null;
  });

export const testDatabase = (id: string): Promise<DatabasesOutcome<ProbeResult>> =>
  call(() => api.post<ProbeResult>(`/api/databases/${encodeURIComponent(id)}/test`, {}, jwt()));

export const detachDatabase = (id: string): Promise<DatabasesOutcome<null>> =>
  call(async () => {
    await api.delete<unknown>(`/api/databases/${encodeURIComponent(id)}`, jwt());
    return null;
  });

export const attachFolder = (): Promise<DatabasesOutcome<FolderAttachResult> | { kind: "declined" }> =>
  call(
    async () => parseFolderAttach(await api.post<unknown>("/api/databases/folder", {}, jwt())),
    (error) => error instanceof ApiError && error.status === 403
      ? { kind: "declined" as const }
      : error instanceof ApiError && error.status === 409
        ? { kind: "error" as const, message: folderAttachConflictReason(error) }
        : failure(error),
  );
