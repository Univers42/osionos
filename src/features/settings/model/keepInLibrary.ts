/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   keepInLibrary.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * Keeps a file the user added to their Library: signed in, it goes to the bridge (named,
 * origin `library`); offline or signed out, it stays on this device as a data URL, which
 * the next signed-in Library open migrates (migrateLocalAssets).
 */

import { useAssetLibraryStore } from '@/shared/config/assetLibraryStore';
import { uploadMedia } from '@/shared/lib/media/pageMediaUpload';
import { assetKindFromFile, readFileAsDataUrl } from './settingsFiles';

export type KeptWhere = 'bridge' | 'device';

export async function keepInLibrary(userId: string, file: File): Promise<KeptWhere> {
  if (userId && userId !== 'anonymous') {
    const stored = await uploadMedia(file, { name: file.name, origin: 'library' }).then(() => true, () => false);
    if (stored) return 'bridge';
  }
  // No bridge, no session or a refused upload: the device copy is the fallback, never a loss.
  useAssetLibraryStore.getState().addAsset(userId || 'anonymous', {
    kind: assetKindFromFile(file),
    name: file.name,
    source: await readFileAsDataUrl(file),
    origin: 'upload',
    mimeType: file.type,
    size: file.size,
  });
  return 'device';
}
