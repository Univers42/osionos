/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   pageMediaUpload.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/07/12 12:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/07/12 12:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * Upload a file to the bridge's media storage (raw-bytes POST, same shape as chat
 * attachments). `uploadMedia` returns what the bridge stored, sha256 included, so a
 * caller can check the bytes landed (the local-asset migration does); `uploadPageMedia`
 * returns the ABSOLUTE capability URL a page embeds. Both throw when offline, without a
 * session, or on any bridge failure; callers fall back to inlining small files.
 */

import { API_BASE, getActivePageJwt } from '@/shared/api/client';

/** Where an upload was made; the Library shows it (bridge MEDIA_ORIGINS). */
export type MediaUploadOrigin = 'library' | 'page' | 'cover';

export interface UploadedMedia {
  /** The bridge-relative path (`/api/media/uploads/{owner}/{sha}.{ext}`). */
  url: string;
  absoluteUrl: string;
  name: string;
  mimeType: string;
  size: number;
  /** The stored bytes' sha256, hex; empty when the bridge did not report one. */
  sha256: string;
  /** The bridge's answer status; a stored upload is 201. */
  status: number;
}

/** A refused upload; `retryAfterSec` is set on a 429. */
export class MediaUploadError extends Error {
  readonly status: number;
  readonly retryAfterSec: number | null;

  constructor(message: string, status: number, retryAfterSec: number | null = null) {
    super(message);
    this.name = 'MediaUploadError';
    this.status = status;
    this.retryAfterSec = retryAfterSec;
  }
}

function retryAfter(response: Response): number | null {
  const seconds = Number.parseInt(response.headers.get('retry-after') ?? '', 10);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : null;
}

export async function uploadMedia(body: Blob, options: { name: string; origin: MediaUploadOrigin }): Promise<UploadedMedia> {
  if (!API_BASE) throw new MediaUploadError('Bridge is not configured.', 0);
  const token = getActivePageJwt();
  if (!token) throw new MediaUploadError('No workspace session.', 0);

  const params = new URLSearchParams({ name: options.name, origin: options.origin });
  const response = await fetch(`${API_BASE}/api/media/uploads?${params}`, {
    method: 'POST',
    headers: { 'Content-Type': body.type || 'application/octet-stream', Authorization: `Bearer ${token}` },
    body,
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new MediaUploadError(`media upload → ${response.status} ${detail.slice(0, 120)}`.trim(), response.status, retryAfter(response));
  }
  const media = ((await response.json()) as { media?: Partial<UploadedMedia> }).media;
  if (typeof media?.url !== 'string' || !media.url.startsWith('/api/media/')) {
    throw new MediaUploadError('Malformed media upload response.', response.status);
  }
  return {
    url: media.url,
    absoluteUrl: `${API_BASE}${media.url}`,
    name: media.name ?? options.name,
    mimeType: media.mimeType ?? body.type,
    size: media.size ?? body.size,
    // Empty when the bridge did not say: a caller checking bytes then treats it as a mismatch.
    sha256: typeof media.sha256 === 'string' ? media.sha256 : '',
    status: response.status,
  };
}

export async function uploadPageMedia(file: File, origin: MediaUploadOrigin = 'page'): Promise<string> {
  return (await uploadMedia(file, { name: file.name, origin })).absoluteUrl;
}
