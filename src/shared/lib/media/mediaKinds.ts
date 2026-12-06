/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   mediaKinds.ts                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * The one table of media kinds (track H2). The Settings Library tabs, the sidebar
 * Library's Media rows and the media viewer all read it, so a kind is added here once.
 * The mapping from a MIME type matches the bridge's `typeFromMime`
 * (scripts/bridge-storage-core.mjs): a kind is the MIME's top-level type, else a file.
 */

import type { AccountAssetKind } from '@/shared/config/assetLibraryStore';

export type MediaKind = 'image' | 'video' | 'audio' | 'file';

export interface MediaKindSpec {
  kind: MediaKind;
  /** The tab label in Settings → Library. */
  label: string;
  /** The row icon in the sidebar Library. */
  icon: string;
  /** The local asset kinds this kind covers (a cover is an image). */
  assetKinds: readonly AccountAssetKind[];
}

export const MEDIA_KINDS: readonly MediaKindSpec[] = [
  { kind: 'image', label: 'Images', icon: '🖼️', assetKinds: ['image', 'cover', 'emoji'] },
  { kind: 'video', label: 'Video', icon: '🎬', assetKinds: ['video'] },
  { kind: 'audio', label: 'Audio', icon: '🎵', assetKinds: ['audio'] },
  { kind: 'file', label: 'Files', icon: '📄', assetKinds: ['file'] },
];

const baseMime = (mimeType: string | undefined) => (mimeType ?? '').split(';')[0].trim().toLowerCase();

export function mediaKindOfMime(mimeType: string | undefined): MediaKind {
  const top = baseMime(mimeType).split('/')[0];
  return MEDIA_KINDS.find((spec) => spec.kind === top && top !== 'file')?.kind ?? 'file';
}

export function mediaKindOfAsset(kind: AccountAssetKind): MediaKind {
  return MEDIA_KINDS.find((spec) => spec.assetKinds.includes(kind))?.kind ?? 'file';
}

export function mediaKindSpec(kind: MediaKind): MediaKindSpec {
  return MEDIA_KINDS.find((spec) => spec.kind === kind) ?? MEDIA_KINDS[MEDIA_KINDS.length - 1];
}

/** How the viewer shows a file. A PDF is never framed: the bridge serves it as an
 *  attachment under a sandboxing CSP (HC7), so it opens in a new tab; every other
 *  file that is not image, video or audio downloads. */
export type MediaOpening = 'image' | 'video' | 'audio' | 'new-tab' | 'download';

export function mediaOpening(mimeType: string | undefined): MediaOpening {
  if (baseMime(mimeType) === 'application/pdf') return 'new-tab';
  const kind = mediaKindOfMime(mimeType);
  return kind === 'file' ? 'download' : kind;
}
