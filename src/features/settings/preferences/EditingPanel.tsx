// Settings > Editing: how typing, links and the editor behave, language and time,
// and what the desktop app opens on start.

import React, { useMemo } from 'react';

import { Button, Dropdown, Toggle } from '@/shared/ui';
import { BRAND } from "@/shared/config/brand";
import { useUIStore } from "@/shared/config/uiStore";
import { PanelStatus, Section, SettingRow } from '../ui/settingsKit';
import { AccessibilitySettings } from './AccessibilitySettings';
import { ProgramsInsideSetting } from './ProgramsInsideSetting';
import { DATE_FORMAT_OPTIONS, NUMBER_FORMAT_OPTIONS, OPEN_ON_START_OPTIONS, WEEK_START_OPTIONS, setAutoTimezone, setTimezone } from './options';
import { usePreferences } from './usePreferences';

const FALLBACK_TIMEZONES = ['UTC', 'Europe/Madrid', 'Europe/Paris', 'Europe/London', 'America/New_York', 'America/Los_Angeles', 'Asia/Tokyo'];

function timezoneOptions(): string[] {
  const supportedValuesOf = Intl.supportedValuesOf as ((key: 'timeZone') => string[]) | undefined;
  return supportedValuesOf ? supportedValuesOf('timeZone') : FALLBACK_TIMEZONES;
}

// Device-local (uiStore), not an account preference: whether a link opens in a pane is about this
// screen's layout, and the click handler reads it synchronously (ADR 0111).
const WebLinksSetting: React.FC = () => {
  const on = useUIStore((state) => state.webLinksBeside);
  const setOn = useUIStore((state) => state.setWebLinksBeside);
  const title = 'Open web links in a web tab beside the page';
  return <SettingRow title={title} description="A plain click on an http or https link opens it next to the page. Ctrl, Cmd or middle-click still opens a browser tab." action={<Toggle checked={on} onChange={setOn} label={title} />} />;
};

// Device-local like the web-links switch: a file tab reads it when it opens (WB73, off by default).
const TsProblemsSetting: React.FC = () => {
  const on = useUIStore((state) => state.tsProblems);
  const setOn = useUIStore((state) => state.setTsProblems);
  const title = 'Check TypeScript and JavaScript files';
  return <SettingRow title={title} description="File tabs opened afterwards report TypeScript and JavaScript problems. Each such tab uses more memory." action={<Toggle checked={on} onChange={setOn} label={title} />} />;
};

export const EditingPanel: React.FC<{ activeUserId: string }> = ({ activeUserId }) => {
  const { preferences, update, hydration } = usePreferences(activeUserId);
  const desktop = preferences?.desktop as { openOnStart?: string } | undefined;
  const timezones = useMemo(() => timezoneOptions().map((timezone) => ({ value: timezone, label: timezone.replaceAll('_', ' ') })), []);

  return (
    <PanelStatus status={hydration.status} error={hydration.error} onRetry={hydration.retry}>
      <Section title="Input options">
        <SettingRow title="Use Enter to add a new line" description="Applies to chat, comments, and other input fields. Press Cmd/Ctrl + Enter to send." action={<Toggle checked={Boolean(preferences?.enterAddsNewline)} onChange={(checked) => update({ enterAddsNewline: checked })} label="Use Enter to add a new line" />} />
      </Section>
      <Section title="Links">
        <WebLinksSetting />
      </Section>
      <AccessibilitySettings />
      <Section title="Language & time">
        <SettingRow title="Language" description="English only for now" action={<Button disabled>English (US)</Button>} />
        <SettingRow title="Number format" description="Choose how numbers and currencies are formatted." action={<Dropdown label="Number format" value={preferences?.numberFormat ?? 'default'} options={NUMBER_FORMAT_OPTIONS.map((option) => ({ value: option.value, label: option.label }))} onChange={(value) => update({ numberFormat: value })} align="end" width="auto" />} />
        <SettingRow title="Always show text direction controls" description="Show left-to-right and right-to-left controls in the editor." action={<Toggle checked={Boolean(preferences?.privacy?.textDirectionControls)} onChange={(checked) => update({ privacy: { ...preferences?.privacy, textDirectionControls: checked } })} label="Always show text direction controls" />} />
        <SettingRow title="Start week" description={`This will affect the way your calendars appear in ${BRAND.name}`} action={<Dropdown label="Start week" value={preferences?.weekStart ?? 'monday'} options={WEEK_START_OPTIONS.map((option) => ({ value: option.value, label: option.label }))} onChange={(value) => update({ weekStart: value as 'sunday' | 'monday' })} align="end" width="auto" />} />
        <SettingRow title="Date format" description="Set the default format for new @date mentions" action={<Dropdown label="Date format" value={preferences?.dateFormat ?? 'relative'} options={DATE_FORMAT_OPTIONS.map((option) => ({ value: option.value, label: option.label }))} onChange={(value) => update({ dateFormat: value })} align="end" width="auto" />} />
        <SettingRow title="Set time zone automatically using your location" description="Reminders, notifications, and emails will use your time zone" action={<Toggle checked={Boolean(preferences?.autoTimezone)} onChange={(checked) => setAutoTimezone(checked, preferences, update)} label="Set time zone automatically using your location" />} />
        <SettingRow title="Time zone" description="Choose your time zone" action={<Dropdown label="Time zone" value={preferences?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone} options={timezones} onChange={(value) => setTimezone(value, update)} align="end" width="auto" />} />
      </Section>
      <Section title="Desktop app">
        <TsProblemsSetting />
        <ProgramsInsideSetting />
        <SettingRow title="Open on start" description={`Choose what page opens when you start ${BRAND.name} and when you switch workspaces`} action={<Dropdown label="Open on start" value={desktop?.openOnStart ?? 'last-visited-page'} options={OPEN_ON_START_OPTIONS.map((option) => ({ value: option.value, label: option.label }))} onChange={(value) => update({ desktop: { ...preferences?.desktop, openOnStart: value } })} align="end" width="auto" />} />
      </Section>
    </PanelStatus>
  );
};
