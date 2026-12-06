/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   migrateLocalAssets.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/06 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

/**
 * Moves the signed-in user's locally kept uploads (data URLs in localStorage) to the
 * bridge, one at a time (track H2, HC9-HC12). A local copy is removed only after the
 * bridge answered 201 with the sha256 of exactly the bytes sent, so a failed or partial
 * run loses nothing and the next run resumes where it stopped. The bridge stores by
 * content hash, so re-sending an asset is idempotent.
 *
 * Never touched: the 'anonymous' account (no owner to upload to), and any asset that is
 * not a local upload (unsplash / url / preloaded keep their origin). Page bodies and
 * covers that embed a data URL are not rewritten (HC12): they keep rendering it.
 */

import type { AccountAsset } from '@/shared/config/assetLibraryStore';
import { MediaUploadError, type MediaUploadOrigin, type UploadedMedia } from './pageMediaUpload';

export interface MigrationDeps {
  assets: () => AccountAsset[];
  remove: (assetId: string) => void;
  upload: (body: Blob, options: { name: string; origin: MediaUploadOrigin }) => Promise<UploadedMedia>;
  sleep: (ms: number) => Promise<void>;
}

export interface MigrationResult {
  moved: number;
  kept: number;
  /** Why the run ended early; the remaining assets stay local for the next run. */
  stopped: 'rate-limited' | 'offline' | null;
}

// Caveat: three throttled tries per asset, at most a minute each; a bridge that throttles
// longer ends the run (`rate-limited`) and the next Library open resumes it.
const MAX_TRIES = 3;
const MAX_WAIT_MS = 60_000;
const DATA_URL = /^data:([^;,]*)(;base64)?,(.*)$/s;

function blobOf(source: string, fallbackType: string | undefined): Blob | null {
  const match = DATA_URL.exec(source);
  if (!match) return null;
  const type = match[1] || fallbackType || 'application/octet-stream';
  if (!match[2]) return new Blob([decodeURIComponent(match[3])], { type });
  const binary = atob(match[3]);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type });
}

async function sha256Hex(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

const isMovable = (asset: AccountAsset) => asset.origin === 'upload' && asset.source.startsWith('data:');

type Outcome = 'moved' | 'kept' | 'rate-limited' | 'offline';

async function moveOne(asset: AccountAsset, deps: MigrationDeps): Promise<Outcome> {
  const blob = blobOf(asset.source, asset.mimeType);
  if (!blob) return 'kept';
  const expected = await sha256Hex(blob);
  const origin: MediaUploadOrigin = asset.kind === 'cover' ? 'cover' : 'library';
  for (let attempt = 1; attempt <= MAX_TRIES; attempt += 1) {
    try {
      const stored = await deps.upload(blob, { name: asset.name, origin });
      if (stored.status !== 201 || stored.sha256 !== expected) return 'kept';
      deps.remove(asset.id);
      return 'moved';
    } catch (error) {
      if (!(error instanceof MediaUploadError)) return 'offline';
      if (error.status === 0) return 'offline';
      if (error.status !== 429) return 'kept';
      if (attempt < MAX_TRIES) await deps.sleep(Math.min((error.retryAfterSec ?? 1) * 1000, MAX_WAIT_MS));
    }
  }
  return 'rate-limited';
}

async function run(deps: MigrationDeps): Promise<MigrationResult> {
  const result: MigrationResult = { moved: 0, kept: 0, stopped: null };
  for (const asset of deps.assets().filter(isMovable)) {
    const outcome = await moveOne(asset, deps);
    if (outcome === 'moved' || outcome === 'kept') {
      result[outcome] += 1;
      continue;
    }
    result.stopped = outcome;
    break;
  }
  return result;
}

const running = new Map<string, Promise<MigrationResult>>();

/** Sequential; a second call for the same user while one runs shares that run. */
export function migrateLocalAssets(userId: string, deps: MigrationDeps): Promise<MigrationResult> {
  if (!userId || userId === 'anonymous') return Promise.resolve({ moved: 0, kept: 0, stopped: null });
  const current = running.get(userId);
  if (current) return current;
  const next = run(deps).finally(() => running.delete(userId));
  running.set(userId, next);
  return next;
}
