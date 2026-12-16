/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   workspaceApps.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// The apps a workspace was asked to take, and what it said (asap#281, ruling apps-os AO49-AO54).
// A member shares one of their own apps; the workspace owner or an admin approves or refuses it.
//
// The list changes here are pure, and the store applies a decision the moment it is made: the
// bridge answers afterwards, and a refusal puts that one row back as it was, with the reason
// (AO54). The transport is handed in, so the rules are tested without a bridge.

import { createStore, type StoreApi } from "zustand/vanilla";

import type { PageEntry } from "@/entities/page";

export type ApprovalState = "pending" | "approved" | "refused";
export type ApprovalDecision = "approve" | "refuse";

export interface SharedApp {
  app: Pick<PageEntry, "_id" | "title" | "icon" | "properties">;
  state: ApprovalState;
  /** The approval was for another address: the app is waiting again. */
  addressChanged: boolean;
  requestedBy: string;
  decidedBy: string | null;
  requestedAt: string;
  decidedAt: string | null;
}

export interface SharedPage {
  apps: SharedApp[];
  canDecide: boolean;
  nextCursor: string | null;
}

export interface WorkspaceAppsTransport {
  list: (workspaceId: string, cursor: string | null) => Promise<SharedPage>;
  share: (workspaceId: string, appId: string) => Promise<SharedApp>;
  decide: (workspaceId: string, appId: string, decision: ApprovalDecision) => Promise<SharedApp>;
  remove: (workspaceId: string, appId: string) => Promise<void>;
}

const STATES: ReadonlySet<string> = new Set(["pending", "approved", "refused"]);
const DECIDED: Record<ApprovalDecision, ApprovalState> = { approve: "approved", refuse: "refused" };
const text = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);

/** One row of the bridge's answer, or null when it is not one: a row this cannot read is not shown. */
export function parseSharedApp(value: unknown): SharedApp | null {
  const row = (value ?? {}) as Record<string, unknown>;
  const app = (row.app ?? {}) as Record<string, unknown>;
  const id = text(app._id);
  const state = text(row.state);
  if (!id || !state || !STATES.has(state)) return null;
  return {
    app: { _id: id, title: text(app.title) ?? "Untitled app", icon: text(app.icon) ?? undefined, properties: Array.isArray(app.properties) ? (app.properties as PageEntry["properties"]) : [] },
    state: state as ApprovalState,
    addressChanged: row.addressChanged === true,
    requestedBy: text(row.requestedBy) ?? "",
    decidedBy: text(row.decidedBy),
    requestedAt: text(row.requestedAt) ?? "",
    decidedAt: text(row.decidedAt),
  };
}

export function parseSharedPage(value: unknown): SharedPage {
  const body = (value ?? {}) as Record<string, unknown>;
  const rows = Array.isArray(body.apps) ? body.apps : [];
  return { apps: rows.map(parseSharedApp).filter((row): row is SharedApp => row !== null), canDecide: body.canDecide === true, nextCursor: text(body.nextCursor) };
}

const replaced = (apps: readonly SharedApp[], next: SharedApp): SharedApp[] => apps.map((row) => (row.app._id === next.app._id ? next : row));

/** The list as it reads the moment a decider answers, before the bridge has. */
export function withDecision(apps: readonly SharedApp[], appId: string, decision: ApprovalDecision, by: string, at: string): SharedApp[] {
  return apps.map((row) => (row.app._id === appId ? { ...row, state: DECIDED[decision], addressChanged: false, decidedBy: by, decidedAt: at } : row));
}

/** A row the bridge sent takes the place of the one held, or goes first when it is new. */
export function withShared(apps: readonly SharedApp[], shared: SharedApp): SharedApp[] {
  return apps.some((row) => row.app._id === shared.app._id) ? replaced(apps, shared) : [shared, ...apps];
}

/** The apps a member may open, as desktop tiles: approved ones whose title holds the search. */
export function approvedApps(apps: readonly SharedApp[], query: string): PageEntry[] {
  const wanted = query.trim().toLowerCase();
  return apps.filter((row) => row.state === "approved" && (!wanted || row.app.title.toLowerCase().includes(wanted))).map((row) => row.app as PageEntry);
}

export const withoutApp = (apps: readonly SharedApp[], appId: string): SharedApp[] => apps.filter((row) => row.app._id !== appId);

/** The next page after the ones held. A row already held keeps its place and takes the newer answer. */
export function withPage(apps: readonly SharedApp[], page: readonly SharedApp[]): SharedApp[] {
  const fresh = new Map(page.map((row) => [row.app._id, row]));
  const merged = apps.map((row) => {
    const newer = fresh.get(row.app._id);
    if (newer) fresh.delete(row.app._id);
    return newer ?? row;
  });
  return [...merged, ...fresh.values()];
}

export interface WorkspaceApps {
  apps: SharedApp[];
  canDecide: boolean;
  nextCursor: string | null;
  status: "loading" | "ready" | "error";
  /** Why the list could not be read, or why the last change was put back. */
  message: string | null;
}

export interface WorkspaceAppsState {
  byWorkspace: Record<string, WorkspaceApps>;
  /** The first page, replacing whatever was held. */
  load: (workspaceId: string) => Promise<void>;
  /** The page after the ones held; nothing when there is none or one is already on its way. */
  loadMore: (workspaceId: string) => Promise<void>;
  /** Applied at once; a refusal by the bridge puts the row back and says why. */
  decide: (workspaceId: string, appId: string, decision: ApprovalDecision, by: string) => Promise<boolean>;
  share: (workspaceId: string, appId: string) => Promise<boolean>;
  remove: (workspaceId: string, appId: string) => Promise<boolean>;
}

const EMPTY: WorkspaceApps = { apps: [], canDecide: false, nextCursor: null, status: "loading", message: null };
const reason = (error: unknown, fallback: string): string => (error instanceof Error && error.message ? error.message : fallback);

export function createWorkspaceAppsStore(transport: WorkspaceAppsTransport, now: () => string = () => new Date().toISOString()): StoreApi<WorkspaceAppsState> {
  // One read per workspace at a time: a second ask while a page is on its way would fetch it twice.
  const reading = new Set<string>();
  return createStore<WorkspaceAppsState>((set, get) => {
    const held = (workspaceId: string): WorkspaceApps => get().byWorkspace[workspaceId] ?? EMPTY;
    const put = (workspaceId: string, change: Partial<WorkspaceApps>): void =>
      set((state) => ({ byWorkspace: { ...state.byWorkspace, [workspaceId]: { ...(state.byWorkspace[workspaceId] ?? EMPTY), ...change } } }));
    const edit = (workspaceId: string, change: (apps: SharedApp[]) => SharedApp[], message: string | null = null): void =>
      put(workspaceId, { apps: change(held(workspaceId).apps), message });

    async function read(workspaceId: string, cursor: string | null): Promise<void> {
      if (reading.has(workspaceId)) return;
      reading.add(workspaceId);
      try {
        const page = await transport.list(workspaceId, cursor);
        put(workspaceId, { apps: cursor === null ? page.apps : withPage(held(workspaceId).apps, page.apps), canDecide: page.canDecide, nextCursor: page.nextCursor, status: "ready", message: null });
      } catch (error) {
        put(workspaceId, { status: "error", message: reason(error, "The workspace's apps could not be read.") });
      } finally {
        reading.delete(workspaceId);
      }
    }

    return {
      byWorkspace: {},
      load: async (workspaceId) => {
        if (!get().byWorkspace[workspaceId]) put(workspaceId, {});
        await read(workspaceId, null);
      },
      loadMore: async (workspaceId) => {
        const cursor = held(workspaceId).nextCursor;
        if (cursor !== null) await read(workspaceId, cursor);
      },
      decide: async (workspaceId, appId, decision, by) => {
        const before = held(workspaceId).apps.find((row) => row.app._id === appId);
        if (!before) return false;
        edit(workspaceId, (apps) => withDecision(apps, appId, decision, by, now()));
        try {
          const decided = await transport.decide(workspaceId, appId, decision);
          edit(workspaceId, (apps) => replaced(apps, decided));
          return true;
        } catch (error) {
          edit(workspaceId, (apps) => replaced(apps, before), reason(error, "The decision was not saved."));
          return false;
        }
      },
      share: async (workspaceId, appId) => {
        try {
          const shared = await transport.share(workspaceId, appId);
          edit(workspaceId, (apps) => withShared(apps, shared));
          return true;
        } catch (error) {
          put(workspaceId, { message: reason(error, "The app could not be shared.") });
          return false;
        }
      },
      remove: async (workspaceId, appId) => {
        const index = held(workspaceId).apps.findIndex((row) => row.app._id === appId);
        if (index < 0) return false;
        const before = held(workspaceId).apps[index];
        edit(workspaceId, (apps) => withoutApp(apps, appId));
        try {
          await transport.remove(workspaceId, appId);
          return true;
        } catch (error) {
          edit(workspaceId, (apps) => (apps.some((row) => row.app._id === appId) ? apps : [...apps.slice(0, index), before, ...apps.slice(index)]), reason(error, "The app was not removed."));
          return false;
        }
      },
    };
  });
}

/** What a view shows for a workspace nothing was read for yet. */
export const NO_WORKSPACE_APPS: WorkspaceApps = EMPTY;
