import React from 'react';

import { ColorSettings, LayoutSettings, useAppearance } from '@/features/theme/AppearanceControls';
import { useThemeSelection } from '@/features/theme/model/useThemeSelection';
import { StyleControls } from '@/features/theme/StyleControls';
import { AppearanceSummary } from '@/features/theme/ui/AppearanceSummary';
import { ThemeTokenReference } from '@/features/theme/ui/ThemeTokenReference';
import { ThemeSettings } from '@/features/theme/WorkspaceThemePanel';
import { BackgroundSettings } from '@/features/backgrounds/ui/BackgroundSettings';
import { Section } from '../ui/settingsKit';
import { openSettings } from '../model/settingsNav';
import { findAnchorTarget } from '../model/settingsRedirects';
import { AboutCredits } from './AboutCredits';
import { AppearanceBackup } from './AppearanceBackup';
import { FileIconSettings } from './FileIconSettings';

/** A "Your changes" chip whose row lives in Motion or Editing opens that section at the row. */
function openRowElsewhere(anchors: readonly string[]): void {
  const target = findAnchorTarget(anchors);
  if (target) openSettings(target.section, target.anchor);
}

/**
 * Settings > Appearance, top to bottom: Theme, Style, Color, Layout and text, File icons,
 * Background, Theme tokens, Your appearance (export, import, reset), then About (third-party credits).
 * One theme selection is shared so the reset sees what the theme rows show.
 */
export const AppearancePanel: React.FC = () => {
  const theme = useThemeSelection();
  const [appearance, change] = useAppearance();
  return (
    <>
      <AppearanceSummary appearance={appearance} onElsewhere={openRowElsewhere} />
      <Section title="Theme" anchor="appearance" description="The colors and fonts the whole app uses. Pick a shipped theme or load your own JSON.">
        <ThemeSettings theme={theme} />
      </Section>
      <Section title="Style" anchor="style" description="How surfaces, shadows and borders look.">
        <StyleControls appearance={appearance} onChange={change} />
      </Section>
      <Section title="Color" anchor="color" description="Accent color and the look of the text cursor.">
        <ColorSettings appearance={appearance} paletteId={theme.palette} onChange={change} />
      </Section>
      <Section title="Layout and text" anchor="layout" description="Spacing, corner shape and text size.">
        <LayoutSettings appearance={appearance} onChange={change} />
      </Section>
      <FileIconSettings appearance={appearance} onChange={change} />
      <BackgroundSettings />
      <Section title="Theme tokens" anchor="theme-tokens" description="Every key a theme JSON accepts, with the value it has right now.">
        <ThemeTokenReference />
      </Section>
      <AppearanceBackup theme={theme} />
      <AboutCredits />
    </>
  );
};
