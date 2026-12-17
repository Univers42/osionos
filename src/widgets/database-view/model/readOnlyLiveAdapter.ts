/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   readOnlyLiveAdapter.ts                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/16 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/16 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// A database whose rows are live objects of the app (apps, recent pages, templates): the rows
// are computed from the app's stores each time they are asked for, and nothing is written.
// The kit reloads the whole state on a change, so changes are gathered: any number of them
// between two frames costs one reload (ruling apps-os AO131).
//
// The third copy of this shell would have been the apps database. recentsDatabaseState.ts and
// templatesDatabaseState.ts still carry their own; they add a persistState that reloads to
// discard a view edit, which a locked database does not need.

import type { ChangeEvent, ObjectDatabaseAdapter, NotionState, Page, PageQuery } from "@notion-db/object-database";

export interface LiveRows {
  /** The whole state, computed now. */
  state: () => NotionState;
  /** Calls `changed` whenever the rows may differ; returns what stops it. */
  watch: (changed: () => void) => () => void;
}

/** Runs `flush` once, later. The default is the next frame, so the reload lands with the paint. */
export type Schedule = (flush: () => void) => void;

const nextFrame: Schedule = (flush) => {
  if (typeof globalThis.requestAnimationFrame === "function") globalThis.requestAnimationFrame(() => flush());
  else queueMicrotask(flush);
};

export function createReadOnlyLiveAdapter({ state, watch }: LiveRows, schedule: Schedule = nextFrame): ObjectDatabaseAdapter {
  const subscribers = new Set<(event: ChangeEvent) => void>();
  let stopWatching: (() => void) | null = null;
  let waiting = false;
  const reload = () => {
    if (waiting) return;
    waiting = true;
    schedule(() => {
      waiting = false;
      for (const tell of [...subscribers]) tell({ type: "state-replaced" });
    });
  };
  const pages = (): Page[] => Object.values(state().pages);
  return {
    loadState: async () => state(),
    findPages: async (query: PageQuery) => {
      const scoped = query.databaseId ? pages().filter((page) => page.databaseId === query.databaseId) : pages();
      return typeof query.limit === "number" ? scoped.slice(0, query.limit) : scoped;
    },
    getPage: async (id) => state().pages[id] ?? null,
    // The rows are not this adapter's to change: an edit the kit let through is undone by a reload.
    insertPage: async (databaseId, page) => {
      reload();
      return { ...page, id: "", databaseId };
    },
    patchPage: async (id) => {
      reload();
      const found = state().pages[id];
      if (!found) throw new Error(`No such row: ${id}. The list is read-only; reload it.`);
      return found;
    },
    deletePage: async () => reload(),
    addProperty: async () => undefined,
    removeProperty: async () => undefined,
    changePropertyType: async () => undefined,
    subscribe: (callback) => {
      subscribers.add(callback);
      stopWatching ??= watch(reload);
      return () => {
        subscribers.delete(callback);
        if (subscribers.size > 0) return;
        stopWatching?.();
        stopWatching = null;
      };
    },
  };
}
