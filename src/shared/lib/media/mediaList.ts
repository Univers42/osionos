/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   mediaList.ts                                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * The client of GET /api/media (scripts/bridge-media-index.mjs): one page of the
 * signed-in user's uploads, newest first. The owner is the session's; nothing here
 * names one. `fetchAllMedia` walks every page, for the views that list everything.
 */

import { API_BASE, getActivePageJwt } from '@/shared/api/client';
import { mediaKindOfMime, type MediaKind } from './mediaKinds';

export type MediaOrigin = 'library' | 'page' | 'cover' | 'unindexed';

export interface MediaItem {
  /** Bridge-relative, unsigned: the stable identity of the file. */
  url: string;
  /** Absolute and signed when the bridge signs; what a viewer loads. */
  href: string;
  name: string;
  mimeType: string;
  kind: MediaKind;
  size: number;
  createdAt: string | null;
  origin: MediaOrigin;
}

export interface MediaPage { items: MediaItem[]; nextCursor: string | null }

const ORIGINS = new Set<MediaOrigin>(['library', 'page', 'cover', 'unindexed']);

/** One list entry, or null when it is not a bridge media path; `base` is the bridge origin. */
export function parseMediaItem(raw: Record<string, unknown>, base: string): MediaItem | null {
  if (typeof raw.url !== 'string' || !raw.url.startsWith('/api/media/uploads/')) return null;
  const path = typeof raw.signedUrl === 'string' && raw.signedUrl.startsWith(`${raw.url}?`) ? raw.signedUrl : raw.url;
  const mimeType = typeof raw.mimeType === 'string' ? raw.mimeType : 'application/octet-stream';
  return {
    url: raw.url,
    href: `${base}${path}`,
    name: typeof raw.name === 'string' && raw.name ? raw.name : raw.url.split('/').pop() ?? 'file',
    mimeType,
    kind: mediaKindOfMime(mimeType),
    size: typeof raw.size === 'number' ? raw.size : 0,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : null,
    origin: ORIGINS.has(raw.origin as MediaOrigin) ? (raw.origin as MediaOrigin) : 'unindexed',
  };
}

/** One page; throws when there is no bridge or session, or the bridge refuses. */
export async function fetchMediaPage(cursor: string | null = null, limit = 100, fetchImpl: typeof fetch = fetch): Promise<MediaPage> {
  if (!API_BASE) throw new Error('Bridge is not configured.');
  const token = getActivePageJwt();
  if (!token) throw new Error('No workspace session.');
  const params = new URLSearchParams({ limit: String(limit), ...(cursor ? { cursor } : {}) });
  const response = await fetchImpl(`${API_BASE}/api/media?${params}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error(`media list → ${response.status}`);
  const body = (await response.json()) as { items?: unknown[]; nextCursor?: unknown };
  const items = (body.items ?? []).flatMap((raw) => {
    const item = raw && typeof raw === 'object' ? parseMediaItem(raw as Record<string, unknown>, API_BASE) : null;
    return item ? [item] : [];
  });
  return { items, nextCursor: typeof body.nextCursor === 'string' ? body.nextCursor : null };
}

// Caveat: bounded at 20 pages (2,000 files) so one owner cannot pin a tab on the list;
// past that the rest is not listed until a later page is asked for.
const MAX_PAGES = 20;

export async function fetchAllMedia(fetchImpl: typeof fetch = fetch): Promise<MediaItem[]> {
  const items: MediaItem[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const next: MediaPage = await fetchMediaPage(cursor, 100, fetchImpl);
    items.push(...next.items);
    cursor = next.nextCursor;
    if (!cursor) break;
  }
  return items;
}
