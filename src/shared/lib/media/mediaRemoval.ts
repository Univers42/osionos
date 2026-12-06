/**
 * Removing an upload from the user's library: DELETE /api/media/:key (scripts/bridge-media-delete.mjs)
 * behind an Undo toast. The row is hidden at once and the bridge is only asked once the toast
 * has run out, so Undo costs nothing and never has to bring a file back.
 *
 * Caveat: closing the tab inside the undo window cancels the delete, so the file stays (the safe
 * direction). The bridge answers 409 for a page cover; the message is shown and the row returns.
 */

import { API_BASE, getActivePageJwt } from '@/shared/api/client';
import { useToastStore } from '@osionos/ui/primitives/useToastStore';

export const UNDO_WINDOW_MS = 6000;

/** Deletes the caller's upload at bridge-relative `url`; throws the bridge's message when refused. */
export async function deleteMedia(url: string, fetchImpl: typeof fetch = fetch): Promise<void> {
  const token = getActivePageJwt();
  if (!API_BASE || !token) throw new Error('Sign in to remove files kept online.');
  const response = await fetchImpl(`${API_BASE}/api/media/${url.split('/').pop()}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
  if (response.ok) return;
  const body = (await response.json().catch(() => null)) as { message?: unknown } | null;
  throw new Error(typeof body?.message === 'string' ? body.message : `Could not remove the file (${response.status}).`);
}

export interface RemovalHooks {
  /** Hide the row now. */
  hide: () => void;
  /** Bring the row back: undone, or the bridge refused. */
  restore: () => void;
}

/** Hides now, deletes after the undo window; returns the cancel used by Undo. */
export function removeMediaWithUndo(item: { url: string; name: string }, hooks: RemovalHooks, remove: (url: string) => Promise<void> = deleteMedia): () => void {
  const toasts = useToastStore.getState();
  hooks.hide();
  const timer = setTimeout(() => {
    remove(item.url).catch((error: unknown) => {
      hooks.restore();
      toasts.push({ kind: 'error', title: `Could not remove ${item.name}`, description: error instanceof Error ? error.message : undefined });
    });
  }, UNDO_WINDOW_MS);
  const undo = (): void => {
    clearTimeout(timer);
    hooks.restore();
  };
  toasts.push({ kind: 'info', title: `Removed ${item.name}`, durationMs: UNDO_WINDOW_MS, action: { label: 'Undo', onClick: undo } });
  return undo;
}
