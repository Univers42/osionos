/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   workspaceMounts.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/10/13 00:00:00 by dlesieur          #+#+    #+#             */
/*   Updated: 2026/10/13 00:00:00 by dlesieur          ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { createMountTable } from "./mountTable";
import { createPageProvider } from "./pageProvider";
import { createSandboxProvider } from "./sandboxProvider";
import { bridgeFsTransport } from "./bridgeTransport";
import { pageFileFacade, sectionedPageFileFacade } from "@/features/page-file/model/pageFileFacadeStore";
import { IS_LOCAL_FILES_EDITION } from "@/shared/api/client";
import { useSandboxHealthStore, isSandboxOnline } from "@/features/ide/model/sandboxHealthStore";
import { subscribeFsEvents } from "@/features/ide/model/ideFsEvents";
import type { MountTable, FsProvider } from "./types";

/** The one scheme every workbench consumer resolves: `workspace://<workspaceId>/<path>`. */
export const WORKSPACE_SCHEME = "workspace";

/** `workspace://<ws>/<rel>` with each segment URI-encoded (vpath.buildVPath form). */
export function workspaceUri(workspaceId: string, relPath: string): string {
  const segments = relPath.split("/").filter(Boolean).map((s) => encodeURIComponent(s));
  return `${WORKSPACE_SCHEME}://${workspaceId}/${segments.join("/")}`;
}

/** The sandbox is this workspace's backend only while the health snapshot is
 *  "online" AND names this workspace — a snapshot for another workspace (or a
 *  stale one) must not hand the workspace's tree to a foreign sandbox. */
function isOnlineHere(workspaceId: string): boolean {
  const health = useSandboxHealthStore.getState();
  return isSandboxOnline(health.state) && health.workspaceId === workspaceId;
}

/** The explorer shows Private / Shared folders only while the page tree is its backend. */
export function isPageBacked(workspaceId: string): boolean {
  return !isOnlineHere(workspaceId);
}

/** In the files-only Local edition every page is the owner's own file, so there is nothing
 *  to split into Private and Shared: the explorer shows the folder as it is on disk. */
export function hasSectionFolders(workspaceId: string): boolean {
  return isPageBacked(workspaceId) && !IS_LOCAL_FILES_EDITION;
}

interface SwitchingWatch {
  workspaceId: string;
  current: () => FsProvider;
  path: Parameters<FsProvider["watch"]>[0];
  onEvent: Parameters<FsProvider["watch"]>[1];
  signal: AbortSignal;
}

/** Each backend's watch resolves only on abort, so a flip needs an inner controller:
 *  aborting it ends the old backend's watch and the loop re-establishes on the new one.
 *  lastOnline is per watch: the shared `online` is advanced by ANY call to current(),
 *  which could hide the flip. A rejecting backend watch ends this watch with its error;
 *  the health subscription and the caller's abort listener are released either way. */
function switchingWatch({ workspaceId, current, path, onEvent, signal }: SwitchingWatch): Promise<void> {
  let inner: AbortController | null = null;
  let stopped = false;
  let lastOnline = isOnlineHere(workspaceId);
  const unsubHealth = useSandboxHealthStore.subscribe(() => {
    const nowOnline = isOnlineHere(workspaceId);
    if (stopped || nowOnline === lastOnline) return;
    lastOnline = nowOnline;
    inner?.abort();
  });
  const end = (): void => {
    if (stopped) return;
    stopped = true;
    inner?.abort();
    unsubHealth();
    signal.removeEventListener("abort", onAbort);
  };
  function onAbort(): void { end(); }
  const run = async (): Promise<void> => {
    while (!stopped) {
      inner = new AbortController();
      await current().watch(path, onEvent, inner.signal);
    }
  };
  if (signal.aborted) {
    end();
    return Promise.resolve();
  }
  signal.addEventListener("abort", onAbort, { once: true });
  return run().finally(end);
}

/** The backend this workspace's calls go to now, plus the close that ends it. The provider
 *  object is stable across flips, so only this closure's two locals change. */
interface Backends {
  current(): FsProvider;
  delegate<T>(fn: (backend: FsProvider) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

function createBackends(workspaceId: string): Backends {
  let backend: FsProvider | null = null;
  let online: boolean | null = null;
  const current = (): FsProvider => {
    const now = isOnlineHere(workspaceId);
    if (backend === null || now !== online) {
      backend = now
        // The fsync stream's events are the explorer's live updates: without this feed the
        // sandbox watch never fired, and files a shell made showed only after Refresh
        // (2026-10-14, a clone of ft_printf_42 invisible until the tab reloaded).
        ? createSandboxProvider(WORKSPACE_SCHEME, bridgeFsTransport(workspaceId), {
          subscribe: (listener) => subscribeFsEvents(workspaceId, listener),
        })
        : createPageProvider(WORKSPACE_SCHEME, IS_LOCAL_FILES_EDITION ? pageFileFacade(workspaceId) : sectionedPageFileFacade(workspaceId));
      online = now;
    }
    return backend;
  };
  // Ponytail: a flip mid-operation (an operation that started on one backend finishes
  // there) — the backend reference is captured at call start, so a read that began on
  // the sandbox completes on the sandbox even if the sandbox dies before it resolves.
  return {
    current,
    delegate: <T,>(fn: (backend: FsProvider) => Promise<T>): Promise<T> => fn(current()),
    close: async (): Promise<void> => {
      if (backend === null) return;
      await backend.close();
      backend = null;
      online = null;
    },
  };
}

/** Stable provider that delegates each call to the current backend (sandbox or page-file). */
function createSwitchingProvider(workspaceId: string): FsProvider {
  const backends = createBackends(workspaceId);
  return {
    get scheme() {
      return WORKSPACE_SCHEME;
    },
    capabilities() {
      return backends.current().capabilities();
    },
    stat: (path, signal) => backends.delegate((b) => b.stat(path, signal)),
    list: (path, signal) => backends.delegate((b) => b.list(path, signal)),
    read: (path, opts) => backends.delegate((b) => b.read(path, opts)),
    write: (path, data, opts) => backends.delegate((b) => b.write(path, data, opts)),
    mkdir: (path, signal) => backends.delegate((b) => b.mkdir(path, signal)),
    delete: (path, opts) => backends.delegate((b) => b.delete(path, opts)),
    rename: (from, to, opts) => backends.delegate((b) => b.rename(from, to, opts)),
    watch: (path, onEvent, signal) => switchingWatch({ workspaceId, current: backends.current, path, onEvent, signal }),
    close: () => backends.close(),
  };
}

/**
 * Mount table for one workspace. Mounts ONE stable provider object at
 * `workspace://<ws>` that delegates each call to the current backend: the sandbox
 * provider while the sandbox is online for this workspace, else the page-file
 * provider over `pageFileFacade(ws)`.
 */
export function getWorkspaceMounts(workspaceId: string): MountTable {
  const table = createMountTable();
  const provider = createSwitchingProvider(workspaceId);
  table.mount(WORKSPACE_SCHEME, workspaceId, provider);
  return table;
}

/** Called when `workspace://<ws>` backend flips (sandbox online ↔ degraded). Returns unsubscribe. */
export function subscribeWorkspaceMounts(workspaceId: string, onChange: () => void): () => void {
  // Seeded now, not from the first event: that first event may BE the flip.
  let lastOnline = isOnlineHere(workspaceId);
  return useSandboxHealthStore.subscribe((snap) => {
    const online = isSandboxOnline(snap.state) && snap.workspaceId === workspaceId;
    if (online !== lastOnline) {
      lastOnline = online;
      onChange();
    }
  });
}
