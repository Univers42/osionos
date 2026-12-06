/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   useLibraryMedia.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * The Settings Library's bridge half: the first page of the user's media, "load more",
 * and on open the one-time move of this device's local uploads to the bridge (HC9-HC11).
 * Signed out or without a bridge it lists nothing and the panel shows local assets only.
 */

import React from 'react';

import { API_BASE } from '@/shared/api/client';
import { useAssetLibraryStore } from '@/shared/config/assetLibraryStore';
import { fetchMediaPage, type MediaItem } from '@/shared/lib/media/mediaList';
import { migrateLocalAssets, type MigrationDeps } from '@/shared/lib/media/migrateLocalAssets';
import { uploadMedia } from '@/shared/lib/media/pageMediaUpload';

export type LibraryMediaStatus = 'local' | 'loading' | 'ready' | 'error';

function liveMigrationDeps(userId: string): MigrationDeps {
  const store = useAssetLibraryStore.getState;
  return {
    assets: () => store().assetsForUser(userId),
    remove: (assetId) => store().removeAsset(userId, assetId),
    upload: uploadMedia,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  };
}

export function useLibraryMedia(userId: string) {
  const usesBridge = Boolean(API_BASE) && userId !== 'anonymous';
  const [items, setItems] = React.useState<MediaItem[]>([]);
  const [cursor, setCursor] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<LibraryMediaStatus>(usesBridge ? 'loading' : 'local');
  const alive = React.useRef(true);

  const load = React.useCallback(async (from: string | null) => {
    if (!usesBridge) return;
    try {
      const page = await fetchMediaPage(from);
      if (!alive.current) return;
      setItems((current) => (from ? [...current, ...page.items] : page.items));
      setCursor(page.nextCursor);
      setStatus('ready');
    } catch {
      if (alive.current) setStatus('error');
    }
  }, [usesBridge]);

  React.useEffect(() => {
    alive.current = true;
    if (!usesBridge) return () => { alive.current = false; };
    void load(null);
    void migrateLocalAssets(userId, liveMigrationDeps(userId)).then((result) => {
      if (result.moved > 0) void load(null);
    });
    return () => { alive.current = false; };
  }, [load, usesBridge, userId]);

  return {
    items,
    status,
    hasMore: cursor !== null,
    loadMore: () => load(cursor),
    reload: () => load(null),
  };
}
