/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   workspaceAppsApi.ts                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The bridge routes behind workspaceApps.ts (scripts/bridge-app-approvals.mjs), and the one
// store the app reads them through. Asked only while the bridge reports `appApprovals`:
// without it the routes answer 404, and Chrome logs each 404.

import { useEffect } from "react";
import { useStore } from "zustand";

import { api, getActivePageJwt } from "@/shared/api/client";

import { appApprovals } from "./appApprovalsFlag";
import { NO_WORKSPACE_APPS, createWorkspaceAppsStore, parseSharedApp, parseSharedPage, type SharedApp, type WorkspaceApps, type WorkspaceAppsState, type WorkspaceAppsTransport } from "./workspaceApps";

const jwt = (): string | undefined => getActivePageJwt() ?? undefined;
const route = (workspaceId: string, appId?: string, tail = ""): string =>
  `/api/workspaces/${encodeURIComponent(workspaceId)}/apps${appId ? `/${encodeURIComponent(appId)}` : ""}${tail}`;

function shared(body: unknown): SharedApp {
  const row = parseSharedApp((body as { shared?: unknown } | null)?.shared);
  if (!row) throw new Error("The server's answer could not be read.");
  return row;
}

const transport: WorkspaceAppsTransport = {
  list: async (workspaceId, cursor) => parseSharedPage(await api.get<unknown>(`${route(workspaceId)}${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`, jwt())),
  share: async (workspaceId, appId) => shared(await api.post<unknown>(route(workspaceId), { appId }, jwt())),
  decide: async (workspaceId, appId, decision) => shared(await api.post<unknown>(route(workspaceId, appId, "/decision"), { decision }, jwt())),
  remove: async (workspaceId, appId) => {
    await api.delete<unknown>(route(workspaceId, appId), jwt());
  },
};

export const workspaceAppsStore = createWorkspaceAppsStore(transport);

export const useWorkspaceAppsStore = <T,>(select: (state: WorkspaceAppsState) => T): T => useStore(workspaceAppsStore, select);

/**
 * A workspace's shared apps, read again each time a view of them opens, so an approval taken
 * back shows on the next visit. Nothing is asked of a bridge that has no approvals.
 * `whole` keeps reading until the last page: the desktop shelf shows every approved app.
 * ponytail: the shelf reads every page to draw one screen; a search route on the bridge when a
 * workspace holds thousands of approved apps.
 */
export function useWorkspaceApps(workspaceId: string | undefined, whole = false): WorkspaceApps {
  const served = appApprovals.useServed();
  const held = useWorkspaceAppsStore((state) => (workspaceId ? state.byWorkspace[workspaceId] : undefined));
  useEffect(() => {
    if (served && workspaceId) void workspaceAppsStore.getState().load(workspaceId);
  }, [served, workspaceId]);
  const next = held?.nextCursor ?? null;
  useEffect(() => {
    if (whole && workspaceId && next !== null) void workspaceAppsStore.getState().loadMore(workspaceId);
  }, [whole, workspaceId, next]);
  return held ?? NO_WORKSPACE_APPS;
}
