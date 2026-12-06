/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   libraryEntries.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * The rows every Library view shows (Settings > Library, the sidebar Media tab): the
 * bridge's list plus the assets still kept on this device, in one shape, newest first.
 * A local row carries its asset so the view can offer removal; a bridge row has none.
 */

import type { AnchorHTMLAttributes } from 'react';

import type { AccountAsset } from '@/shared/config/assetLibraryStore';
import { MEDIA_KINDS, mediaKindOfAsset, mediaOpening, type MediaKind } from './mediaKinds';
import type { MediaItem } from './mediaList';

export interface LibraryEntry {
  id: string;
  name: string;
  mimeType: string;
  kind: MediaKind;
  size: number | undefined;
  href: string;
  createdAt: string;
  local: AccountAsset | null;
}

export type LibraryCounts = Record<'all' | MediaKind, number>;

function fromServer(item: MediaItem): LibraryEntry {
  return { id: item.url, name: item.name, mimeType: item.mimeType, kind: item.kind, size: item.size, href: item.href, createdAt: item.createdAt ?? '', local: null };
}

function fromLocal(asset: AccountAsset): LibraryEntry {
  return { id: asset.id, name: asset.name, mimeType: asset.mimeType ?? '', kind: mediaKindOfAsset(asset.kind), size: asset.size, href: asset.source, createdAt: asset.createdAt, local: asset };
}

export function libraryEntries(server: readonly MediaItem[], local: readonly AccountAsset[]): LibraryEntry[] {
  return [...server.map(fromServer), ...local.map(fromLocal)].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export function libraryCounts(entries: readonly LibraryEntry[]): LibraryCounts {
  const counts = Object.fromEntries([['all', entries.length], ...MEDIA_KINDS.map((spec) => [spec.kind, 0])]) as LibraryCounts;
  for (const entry of entries) counts[entry.kind] += 1;
  return counts;
}

/** Anchor props: a PDF or media file opens in a new tab, anything else downloads (HC7). */
export function mediaLinkProps(entry: Pick<LibraryEntry, 'href' | 'name' | 'mimeType'>): AnchorHTMLAttributes<HTMLAnchorElement> {
  if (mediaOpening(entry.mimeType) === 'download') return { href: entry.href, download: entry.name };
  return { href: entry.href, target: '_blank', rel: 'noopener noreferrer' };
}
