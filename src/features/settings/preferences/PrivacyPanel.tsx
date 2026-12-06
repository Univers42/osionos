// Settings > Privacy: cookies, view history, discoverability, recommendations,
// activity tracking and the account export, plus the reset of these preferences.

import React, { useState } from 'react';

import { Button, Modal, Toggle } from '@/shared/ui';
import { PanelStatus, Section, SettingRow } from '../ui/settingsKit';
import { runAsync } from '../model/settingsCalls';
import { AccountExportSection } from '../ui/AccountExportSection';
import { RecommendationPrivacy } from '../ui/RecommendationPrivacy';
import { ActivityTracking } from '../ui/ActivityTracking';
import { resetPreferencesWithUndo } from './resetPreferencesWithUndo';
import { usePreferences } from './usePreferences';

function cookieModeLabel(mode: string | undefined) {
  if (mode === 'all') return 'Allow all';
  if (mode === 'essential') return 'Essential only';
  return 'Customize';
}


export const PrivacyPanel: React.FC<{ activeUserId: string }> = ({ activeUserId }) => {
  const { userId, preferences, update, hydration } = usePreferences(activeUserId);
  const [modal, setModal] = useState<'cookies' | null>(null);
  const privacy = preferences?.privacy as { viewHistory?: boolean; profileDiscoverability?: boolean } | undefined;
  const cookies = preferences?.cookies as { mode?: string } | undefined;
  const cookieButtonLabel = cookieModeLabel(cookies?.mode);

  return (
    <PanelStatus status={hydration.status} error={hydration.error} onRetry={hydration.retry}>
      <Section title="Privacy">
        <SettingRow title="Cookie settings" description="See the Cookie Notice for more information" action={<Button onClick={() => setModal('cookies')}>{cookieButtonLabel}</Button>} />
        <SettingRow title="Show my view history" description="People with edit or full access can see when you’ve viewed a page." action={<Toggle checked={privacy?.viewHistory ?? true} onChange={(checked) => update({ privacy: { ...preferences?.privacy, viewHistory: checked } })} label="Show my view history" />} />
        <SettingRow title="Profile discoverability" description="Users who know your email will see your profile when inviting you." action={<Toggle checked={privacy?.profileDiscoverability ?? true} onChange={(checked) => update({ privacy: { ...preferences?.privacy, profileDiscoverability: checked } })} label="Profile discoverability" />} />
        <Button className="mt-3" onClick={() => runAsync(resetPreferencesWithUndo(userId))}>Reset to defaults</Button>
        <RecommendationPrivacy />
        <ActivityTracking />
        <AccountExportSection />
      </Section>

      {modal === 'cookies' && <CookieSettingsModal mode={cookies?.mode ?? 'customize'} onSave={(mode) => { update({ cookies: { ...preferences?.cookies, mode } }); setModal(null); }} onClose={() => setModal(null)} />}
    </PanelStatus>
  );
};

// Cookies stay a modal with an explicit Save, the one exception to instant apply: consent is a
// deliberate act on the whole choice, and the three toggles derive one mode, so applying each
// toggle as it moves would grant consent on a stray click before the person finished choosing.
const CookieSettingsModal: React.FC<{ mode: string; onSave: (mode: string) => void; onClose: () => void }> = ({ mode, onSave, onClose }) => {
  const [analytics, setAnalytics] = useState(mode === 'all' || mode === 'customize');
  const [personalization, setPersonalization] = useState(mode === 'all');
  let nextMode = 'essential';
  if (personalization) nextMode = 'all';
  else if (analytics) nextMode = 'customize';
  return (
    <Modal open onClose={onClose} title="Cookie settings" size="sm">
      <div className="space-y-3 p-6">
        <SettingRow title="Essential cookies" description="Required for login, security, and workspace routing." action={<Toggle checked disabled label="Essential cookies" onChange={() => undefined} />} />
        <SettingRow title="Analytics cookies" description="Help us understand performance and reliability." action={<Toggle checked={analytics} onChange={setAnalytics} label="Analytics cookies" />} />
        <SettingRow title="Personalization cookies" description="Remember richer preferences across devices." action={<Toggle checked={personalization} onChange={setPersonalization} label="Personalization cookies" />} />
        <div className="flex justify-end gap-2"><Button onClick={onClose}>Cancel</Button><Button tone="primary" onClick={() => onSave(nextMode)}>Save</Button></div>
      </div>
    </Modal>
  );
};
