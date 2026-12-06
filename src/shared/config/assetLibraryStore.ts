/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   assetLibraryStore.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/05/18 21:19:17 by dlesieur          #+#    #+#             */
/*   Updated: 2026/05/18 21:19:17 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { noticingJsonStorage } from '@/shared/lib/storage-full/noticingWrite';
import { setItemEvictingPageCaches } from '@/store/pageStore.helpers';
import { useToastStore } from '@osionos/ui/primitives/useToastStore';

// Local assets are data URLs in localStorage; past this many the quota is the next wall.
// A signed-in upload goes to the bridge instead (track H2), so this caps offline adds only.
export const MAX_LOCAL_ASSETS = 80;

export type AccountAssetKind = 'cover' | 'image' | 'video' | 'audio' | 'file' | 'emoji';
export type AccountAssetOrigin = 'preloaded' | 'url' | 'unsplash' | 'upload';

export interface AccountAsset {
  id: string;
  userId: string;
  kind: AccountAssetKind;
  name: string;
  source: string;
  origin: AccountAssetOrigin;
  mimeType?: string;
  size?: number;
  createdAt: string;
}

interface AssetLibraryStore {
  assetsByUser: Record<string, AccountAsset[]>;
  addAsset: (
    userId: string,
    asset: Omit<AccountAsset, 'id' | 'userId' | 'createdAt'>,
  ) => AccountAsset;
  removeAsset: (userId: string, assetId: string) => void;
  assetsForUser: (userId: string, kinds?: AccountAssetKind[]) => AccountAsset[];
}

export const useAssetLibraryStore = create<AssetLibraryStore>()(
  persist(
    (set, get) => ({
      assetsByUser: {},
      addAsset: (userId, asset) => {
        const nextAsset: AccountAsset = {
          ...asset,
          id: `asset-${crypto.randomUUID()}`,
          userId,
          createdAt: new Date().toISOString(),
        };

        const currentAssets = get().assetsByUser[userId] ?? [];
        const withoutDuplicate = currentAssets.filter((item) => item.source !== nextAsset.source);
        // HC13: the 81st is refused out loud; the oldest is never dropped behind the user's back.
        if (withoutDuplicate.length >= MAX_LOCAL_ASSETS) {
          useToastStore.getState().push({
            kind: 'error',
            title: 'Library is full on this device',
            description: `${MAX_LOCAL_ASSETS} local files is the limit. Sign in to keep files in your Library, or remove one first.`,
          });
          return nextAsset;
        }
        set((state) => ({
          assetsByUser: { ...state.assetsByUser, [userId]: [nextAsset, ...withoutDuplicate] },
        }));
        return nextAsset;
      },
      removeAsset: (userId, assetId) => {
        set((state) => ({
          assetsByUser: {
            ...state.assetsByUser,
            [userId]: (state.assetsByUser[userId] ?? []).filter(
              (asset) => asset.id !== assetId,
            ),
          },
        }));
      },
      assetsForUser: (userId, kinds) => {
        const assets = get().assetsByUser[userId] ?? [];
        if (!kinds?.length) return assets;
        return assets.filter((asset) => kinds.includes(asset.kind));
      },
    }),
    // Caveat: a refused write evicts every workspace page cache (refetched on open) and may still
    // be refused; the state then lives in memory this session and the refusal is shown once.
    { name: 'osionos:account-asset-library', storage: noticingJsonStorage('Asset library', setItemEvictingPageCaches) },
  ),
);