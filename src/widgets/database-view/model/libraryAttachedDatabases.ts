/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   libraryAttachedDatabases.ts                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/29 18:00:00 by dlesieur          #+#    #+#             */
/*                                                                            */
/* ************************************************************************** */

import { lockedErrorMessage } from "@/shared/api/keychainLock";
import type { LibraryItemRow } from "./libraryDatabaseModel";
import type { LiveSourceMount, LiveSourceTable } from "./liveMountTables";
import { subscribeLiveMountCatalog } from "./liveMountCatalog";

const PREFIX = "library-attached:";
const TABLE_PREFIX = `${PREFIX}table:`;

export function isAttachedRow(id: string): boolean {
  return id.startsWith(PREFIX);
}

export function attachedCatalog(sources: readonly LiveSourceMount[]) {
  const rows: LibraryItemRow[] = [];
  const children = new Map<string, LiveSourceTable[]>();
  const tables = new Map<string, LiveSourceTable>();
  for (const { mount, error, tables: entries } of sources) {
    if (error !== undefined) continue;
    const parent = `${PREFIX}mount:${mount.dbId}`;
    rows.push({ id: parent, name: mount.name, icon: "🔌", category: "Database", scope: "Attached", at: null });
    children.set(parent, entries);
    for (const entry of entries) {
      const id = TABLE_PREFIX + entry.id;
      tables.set(id, entry);
      rows.push({ id, name: entry.table, icon: "▦", category: "Table", location: mount.name, at: null });
    }
  }
  return { rows, children, tables, empty: sources.length === 0 };
}

type Catalog = ReturnType<typeof attachedCatalog>;

// Caveat: only the current viewer's catalog is retained. Switching workspaces
// discards even a successful read, so returning may briefly hide attached rows.
interface CatalogRequest { key: string; catalog?: Catalog; lockedMessage?: string; loading: boolean }
let current: CatalogRequest | undefined;
const listeners = new Set<() => void>();

export function lockedAttachedMessage(): string | null {
  return current?.lockedMessage ?? null;
}

export function subscribeAttached(listener: () => void): () => void {
  const notify = () => listener();
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

export function noAttachedDatabases(): boolean {
  return current?.catalog?.empty === true;
}

export function attachedChildren(parent: string) {
  return (current?.catalog?.children.get(parent) ?? []).map(({ id, table }) => ({
    id: TABLE_PREFIX + id, title: table, icon: "▦", pageId: TABLE_PREFIX + id,
  }));
}

/** A database row has no page of its own: opening it opens its first table. */
export function attachedOpenTarget(catalog: Pick<Catalog, "tables" | "children">, id: string) {
  return catalog.tables.get(id) ?? catalog.children.get(id)?.[0];
}

export function openAttachedRow(id: string, open: (databaseId: string, title: string) => void): void {
  const table = current?.catalog && attachedOpenTarget(current.catalog, id);
  if (table) open(table.id, table.table);
}

export function refreshAttached(): void {
  if (!current) return;
  current = undefined;
  for (const listener of listeners) listener();
}

async function loadCatalog(request: CatalogRequest): Promise<void> {
  try {
    const { listLiveSources } = await import("./liveMountTables");
    if (current !== request) return;
    const sources = await listLiveSources();
    if (current !== request) return;
    const next = attachedCatalog(sources);
    if (request.catalog?.empty === next.empty && JSON.stringify(request.catalog.rows) === JSON.stringify(next.rows)) return;
    request.catalog = next;
    for (const listener of listeners) listener();
  } catch (error) {
    const locked = lockedErrorMessage(error);
    if (locked !== null) {
      request.lockedMessage = locked;
      if (timer) {
        clearInterval(timer);
        timer = undefined;
      }
      for (const listener of listeners) listener();
    }
    // A registry failure is not evidence that the workspace has no mounts.
  } finally {
    request.loading = false;
  }
}

export function attachedRows(userId: string, workspaceId: string): LibraryItemRow[] {
  const key = JSON.stringify([userId, workspaceId]);
  if (current?.key !== key) {
    current = { key, loading: true };
    void loadCatalog(current);
  }
  return current.catalog?.rows ?? [];
}

let mounted = 0;
let timer: ReturnType<typeof setInterval> | undefined;

// Caveat: the poll can still miss a registry change while the 60 s interval
// is in flight; it also covers a database attached by another window.
export function watchAttachedCatalog(): () => void {
  mounted += 1;
  const offInvalidation = subscribeLiveMountCatalog(() => {
    if (!current || current.loading) {
      refreshAttached();
      return;
    }
    current.loading = true;
    void loadCatalog(current);
  });
  if (!current?.lockedMessage) {
    timer ??= setInterval(() => {
      if (!current || current.loading || current.lockedMessage) return;
      current.loading = true;
      void loadCatalog(current);
    }, 60_000);
  }
  return () => {
    offInvalidation();
    mounted -= 1;
    if (mounted) return;
    clearInterval(timer);
    timer = undefined;
    current = undefined;
  };
}
