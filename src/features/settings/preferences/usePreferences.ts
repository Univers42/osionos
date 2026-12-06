// The per-user preferences store as the Editing and Privacy panels read it: hydrated
// once per user, with the hydration status their PanelStatus shows.

import { useUserPreferencesStore } from '@/store/settings';
import { useSettingsHydration } from '../model/settingsHydration';

export function usePreferences(activeUserId: string) {
  const userId = activeUserId || 'anonymous';
  const preferences = useUserPreferencesStore((state) => state.data);
  const hydrate = useUserPreferencesStore((state) => state.hydrate);
  const update = useUserPreferencesStore((state) => state.update);
  const reset = useUserPreferencesStore((state) => state.reset);
  const hydration = useSettingsHydration(async () => {
    await hydrate(userId);
    const failure = useUserPreferencesStore.getState().error;
    if (failure) throw new Error(failure);
  }, [hydrate, userId]);
  return { userId, preferences, update, reset, hydration };
}
