/**
 * Reset to defaults without a confirm: the reset applies at once and Undo writes the whole
 * saved record back in one update (HC59: never a partial write). Undo waits for the reset's
 * own write, so the restore cannot land before it and be overwritten.
 */

import { offerUndo } from '@/shared/lib/undo/undoToast';
import type { UserPreferences } from '@/store/settings/types';
import { useUserPreferencesStore } from '@/store/settings/useUserPreferencesStore';

const RECORD_FIELDS = new Set(['userId', 'createdAt', 'updatedAt']);

export async function resetPreferencesWithUndo(userId: string): Promise<void> {
  const store = useUserPreferencesStore.getState();
  const saved = store.data;
  const done = store.reset(userId);
  if (saved) {
    const settings = Object.fromEntries(Object.entries(saved).filter(([key]) => !RECORD_FIELDS.has(key))) as Partial<UserPreferences>;
    offerUndo('Preferences reset', () => void done.then(() => useUserPreferencesStore.getState().update(settings)));
  }
  await done;
}
