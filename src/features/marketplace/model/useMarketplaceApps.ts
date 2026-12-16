/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useMarketplaceApps.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/06/25 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/06/25 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useCallback, useEffect, useState } from "react";

import { api, getActivePageJwt, getActivePageUserId } from "@/shared/api/client";
import { warningFrom, type ModerationWarning } from "@/shared/moderation/moderationWarning";
import type { PageEntry, PagePropertyEntry } from "@/entities/page";

import { tellAppRemoved } from "./appRemoved";
import { createOwnedApps } from "./ownedApps";
import { registerMarketplaceTemplates } from "./registerMarketplace";
import type { CustomAppBody } from "./customApp";

// Register the marketplace templates the moment the feature is loaded (idempotent).
registerMarketplaceTemplates();

const listApps = () => api.get<PageEntry[]>("/api/marketplace/apps", getActivePageJwt() ?? undefined).then((rows) => (Array.isArray(rows) ? rows : []));

/** The owner's own apps for the launcher: read without a wait once they were listed. */
export const ownedApps = createOwnedApps({ list: listApps, owner: getActivePageUserId });

interface AppDetail {
  app: PageEntry | null;
  children: PageEntry[];
}

/** Fetch the global, cross-workspace app catalogue (graceful until the bridge endpoint + seed land). */
export function useMarketplaceApps(): { apps: PageEntry[]; loading: boolean; error: string | null; reload: () => void } {
  const [apps, setApps] = useState<PageEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: reset loading before (re)fetching the catalogue on reload (tick change) (osionos#341)
    setLoading(true);
    listApps()
      .then((rows) => {
        ownedApps.remember(rows);
        if (!alive) return;
        setApps(rows);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!alive) return;
        setApps([]);
        setError(e instanceof Error ? e.message : "Failed to load marketplace");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { apps, loading, error, reload };
}

/** Create a new draft app owned by the caller; returns the new record. */
export async function createApp(title: string): Promise<PageEntry | null> {
  return api.post<PageEntry>("/api/marketplace/apps", { title }, getActivePageJwt() ?? undefined).catch(() => null);
}

/**
 * Create a private custom Link app (groot ADR 0087 U1). The bridge re-validates the address
 * and answers 400 with a readable message, which the sheet shows as it is.
 */
export async function createCustomApp(body: CustomAppBody): Promise<{ ok: true; app: PageEntry } | { ok: false; message: string }> {
  try {
    return { ok: true, app: await api.post<PageEntry>("/api/marketplace/apps", body, getActivePageJwt() ?? undefined) };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "The app could not be added." };
  }
}

interface AppPatch { title?: string; icon?: string; properties?: PagePropertyEntry[] }

/** Owner-only update of an app's title / icon / properties. A refusal carries the bridge's own
 *  words (an address or a widget it will not store), which the editor shows as they are. */
export async function saveApp(id: string, patch: AppPatch): Promise<{ ok: true; app: PageEntry } | { ok: false; message: string }> {
  try {
    return { ok: true, app: await api.patch<PageEntry>(`/api/marketplace/apps/${id}`, patch, getActivePageJwt() ?? undefined) };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "The app could not be saved." };
  }
}

/** `saveApp` for a caller that only needs to know whether it worked. */
export async function updateApp(id: string, patch: AppPatch): Promise<PageEntry | null> {
  const saved = await saveApp(id, patch);
  return saved.ok ? saved.app : null;
}

/**
 * The typed answer of a marketplace publish: published, warned about, or failed.
 * A warning is not an error: L0 asked the author first, and the app is still
 * private until the author answers.
 */
export type MarketplacePublishResult =
  | { ok: true; app: PageEntry }
  | { ok: false; warning: ModerationWarning }
  | { ok: false; message: string };

/**
 * Publish a draft app to the public marketplace (owner-only; read-only-locks it).
 *
 * `acknowledgeWarning` is the author saying "publish it anyway": without it the
 * bridge answers 409 and the app stays private.
 */
export async function publishApp(
  id: string,
  { acknowledgeWarning }: { acknowledgeWarning?: boolean } = {},
): Promise<MarketplacePublishResult> {
  try {
    const app = await api.post<PageEntry>(
      "/api/marketplace/publish",
      acknowledgeWarning ? { pageId: id, acknowledgeWarning: true } : { pageId: id },
      getActivePageJwt() ?? undefined,
    );
    return { ok: true, app };
  } catch (error) {
    const warning = warningFrom(error);
    if (warning) return { ok: false, warning };
    return { ok: false, message: error instanceof Error ? error.message : "The app could not be published." };
  }
}

/** Remove the caller's own custom app and its sub-pages; false when the bridge refused or failed. */
export async function removeApp(id: string): Promise<boolean> {
  try {
    await api.delete(`/api/marketplace/apps/${encodeURIComponent(id)}`, getActivePageJwt() ?? undefined);
  } catch {
    return false;
  }
  tellAppRemoved(id);
  return true;
}

/** Fetch one app record + its child sub-pages (Details/Features/Changelog/…). */
export function useMarketplaceApp(appId: string | null): { app: PageEntry | null; children: PageEntry[]; loading: boolean } {
  const [data, setData] = useState<AppDetail>({ app: null, children: [] });
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!appId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: clear stale app detail when the selection is cleared (osionos#341)
      setData({ app: null, children: [] });
      return;
    }
    let alive = true;
    setLoading(true);
    api
      .get<AppDetail>(`/api/marketplace/apps/${appId}`, getActivePageJwt() ?? undefined)
      .then((res) => {
        if (alive) setData({ app: res?.app ?? null, children: Array.isArray(res?.children) ? res.children : [] });
      })
      .catch(() => {
        if (alive) setData({ app: null, children: [] });
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [appId]);
  return { ...data, loading };
}
